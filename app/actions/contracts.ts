"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { Prisma, type Contract } from "@/generated/prisma/client";
import { contractSchema } from "@/lib/validators";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { buildContractPaymentDueDates } from "@/lib/contract-payments";
import { createCalendarEvent, deleteCalendarEvent } from "@/lib/google-calendar";


async function syncContractPayments(contract: { id: string; clientId: string; vendorId: string | null; startDate: Date; endDate: Date; paymentDay: number | null; paymentAmount: number | null; value: number | null }, ownerUserId: string) {
  const amount = contract.value ?? contract.paymentAmount ?? null;
  const dueDates = buildContractPaymentDueDates({
    startDate: contract.startDate,
    endDate: contract.endDate,
    paymentDay: contract.paymentDay,
    paymentAmount: contract.paymentAmount,
  });

  const existing = await prisma.contractPayment.findMany({
    where: { contractId: contract.id },
    select: { id: true, dueDate: true, paidAt: true },
  });
  const existingByKey = new Map(existing.map((p) => [new Date(p.dueDate).toISOString().slice(0, 10), p]));

  for (const dueDate of dueDates) {
    const key = dueDate.toISOString().slice(0, 10);
    const found = existingByKey.get(key);
    if (!found) {
      await prisma.contractPayment.create({
        data: {
          contractId: contract.id,
          userId: ownerUserId,
          dueDate,
          amount,
        },
      });
    } else if (amount != null) {
      await prisma.contractPayment.update({ where: { id: found.id }, data: { amount } });
    }
    existingByKey.delete(key);
  }

  // remove unpaid future/obsolete generated payments that are no longer in schedule
  for (const leftover of existingByKey.values()) {
    if (!leftover.paidAt) {
      await prisma.contractPayment.delete({ where: { id: leftover.id } }).catch(() => null);
    }
  }

  await syncContractPaymentEvents(contract.id, ownerUserId);
}

function dayKey(date: Date | string): string {
  return new Date(date).toISOString().slice(0, 10);
}

async function syncContractPaymentEvents(contractId: string, userId: string) {
  const contract = await prisma.contract.findUnique({
    where: { id: contractId },
    include: { client: { select: { name: true } }, payments: { orderBy: { dueDate: "asc" } } },
  });
  if (!contract) return;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      googleCalendarConnected: true,
      autoCreateEvents: true,
      googleAccessToken: true,
      googleRefreshToken: true,
      googleCalendarId: true,
    },
  });
  const calendarId = user?.googleCalendarId || "primary";
  const canPush = Boolean(user?.googleCalendarConnected && user.autoCreateEvents && user.googleAccessToken);

  async function pushToGoogle(event: { id: string; title: string; description: string | null; start: Date; allDay: boolean }) {
    if (!canPush || !user?.googleAccessToken) return;
    try {
      const googleEventId = await createCalendarEvent(user.googleAccessToken, user.googleRefreshToken, calendarId, {
        title: event.title,
        description: event.description ?? undefined,
        start: event.start,
        allDay: event.allDay,
      });
      if (googleEventId) {
        await prisma.event.update({ where: { id: event.id }, data: { googleEventId } });
      }
    } catch (error) {
      console.error("google payment push error", error);
    }
  }

  async function removeFromGoogle(googleEventId: string | null) {
    if (!googleEventId || !user?.googleCalendarConnected || !user.googleAccessToken) return;
    try {
      await deleteCalendarEvent(user.googleAccessToken, user.googleRefreshToken, calendarId, googleEventId);
    } catch (error) {
      console.error("google payment delete error", error);
    }
  }

  const contractLabel = contract.number ? `Contrato ${contract.number}` : "Contrato sem número";
  const title = `Pagamento - ${contract.client.name} (${contractLabel})`;
  const scheduleKeys = new Set(contract.payments.map((p) => dayKey(p.dueDate)));

  // Pagamentos não geram mais lembretes; remove os antigos gerados automaticamente.
  await prisma.reminder.deleteMany({
    where: { userId, clientId: contract.clientId, type: "payment" },
  });

  const existingEvents = await prisma.event.findMany({
    where: { userId, clientId: contract.clientId, type: "payment", title: { contains: contractLabel } },
    orderBy: { start: "asc" },
  });
  const eventByKey = new Map(existingEvents.map((event) => [dayKey(event.start), event]));

  for (const payment of contract.payments) {
    const key = dayKey(payment.dueDate);
    const existingEvent = eventByKey.get(key);
    eventByKey.delete(key);

    if (payment.paidAt) {
      if (existingEvent) {
        await removeFromGoogle(existingEvent.googleEventId);
        await prisma.event.delete({ where: { id: existingEvent.id } }).catch(() => null);
      }
      continue;
    }

    const amountLabel = payment.amount != null
      ? ` - R$ ${Number(payment.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : "";
    const description = `Vencimento do pagamento${amountLabel}.`;

    if (existingEvent) {
      const changed =
        existingEvent.title !== title ||
        existingEvent.description !== description ||
        existingEvent.start.getTime() !== payment.dueDate.getTime();
      if (changed) {
        await removeFromGoogle(existingEvent.googleEventId);
        const updated = await prisma.event.update({
          where: { id: existingEvent.id },
          data: { title, description, start: payment.dueDate, allDay: true, googleEventId: null },
        });
        await pushToGoogle(updated);
      }
    } else {
      const created = await prisma.event.create({
        data: {
          userId,
          clientId: contract.clientId,
          title,
          description,
          start: payment.dueDate,
          allDay: true,
          type: "payment",
        },
      });
      await pushToGoogle(created);
    }
  }

  // Remove eventos de parcelas que saíram do cronograma.
  for (const leftover of eventByKey.values()) {
    if (!scheduleKeys.has(dayKey(leftover.start))) {
      await removeFromGoogle(leftover.googleEventId);
      await prisma.event.delete({ where: { id: leftover.id } }).catch(() => null);
    }
  }
}

export async function createContractAction(data: z.infer<typeof contractSchema>) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Não autenticado");
  const userId = session.user.id as string;
  const role = (session.user as { role?: string }).role;
  const parsed = contractSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const d = parsed.data;
  const clientWhere: Prisma.ClientWhereInput = { id: d.clientId, deletedAt: null, archivedAt: null };
  if (role !== "admin") clientWhere.OR = [{ userId }, { vendorId: userId }];
  const client = await prisma.client.findFirst({ where: clientWhere, select: { id: true } });
  if (!client) return { error: "Cliente não encontrado" };
  const startDate = new Date(d.startDate);
  const endDate = d.endDate
    ? new Date(d.endDate)
    : new Date(startDate.getFullYear(), startDate.getMonth() + (d.durationMonths ?? 1), startDate.getDate());
  const days = Math.floor((endDate.getTime() - Date.now()) / 86400000);
  const created = await prisma.contract.create({
    data: {
      number: d.number?.trim() || null,
      clientId: d.clientId,
      vendorId: role === "admin" ? (d.vendorId || userId) : userId,
      sellerName: d.sellerName?.trim() || null,
      program: d.program?.trim() || null,
      startDate,
      durationMonths: d.durationMonths ?? null,
      endDate,
      mediaType: d.mediaType?.trim() || "Spot 30s",
      insertions: d.insertions ?? d.insertionsPerMonth ?? null,
      insertionsPerDay: d.insertionsPerDay ?? null,
      insertionsPerMonth: d.insertionsPerMonth ?? null,
      timeSlots: d.timeSlots ?? null,
      value: d.value ?? null,
      totalValue: d.totalValue ?? null,
      paymentInfo: d.paymentInfo ?? null,
      paymentDay: d.paymentDay ?? null,
      paymentMonths: d.paymentIndeterminate ? null : (d.paymentMonths ?? null),
      paymentIndeterminate: d.paymentIndeterminate ?? false,
      paymentAmount: d.paymentAmount ?? null,
      paymentStartDate: d.paymentStartDate ? new Date(d.paymentStartDate) : startDate,
      status: days < 0 ? "expired" : days <= 30 ? "near_expiry" : "active",
      notes: d.notes ?? null,
    },
  });
  await syncContractPayments(created, created.vendorId ?? userId);
  revalidatePath("/contracts");
  revalidatePath(`/contracts/${created.id}`);
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return { success: true, id: created.id };
}

export async function updateContractAction(id: string, data: z.infer<typeof contractSchema>) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Não autenticado");
  const userId = session.user.id as string;
  const role = (session.user as { role?: string }).role;
  const parsed = contractSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const d = parsed.data;
  const where: Prisma.ContractWhereInput = { id };
  if (role !== "admin") where.vendorId = userId;
  const existing = await prisma.contract.findFirst({ where, select: { id: true } });
  if (!existing) return { error: "Contrato não encontrado" };
  const startDate = new Date(d.startDate);
  const endDate = d.endDate
    ? new Date(d.endDate)
    : new Date(startDate.getFullYear(), startDate.getMonth() + (d.durationMonths ?? 1), startDate.getDate());
  const days = Math.floor((endDate.getTime() - Date.now()) / 86400000);
  const updated = await prisma.contract.update({
    where: { id },
    data: {
      number: d.number?.trim() || null,
      clientId: d.clientId,
      sellerName: d.sellerName?.trim() || null,
      program: d.program?.trim() || null,
      startDate,
      durationMonths: d.durationMonths ?? null,
      endDate,
      mediaType: d.mediaType?.trim() || "Spot 30s",
      insertions: d.insertions ?? d.insertionsPerMonth ?? null,
      insertionsPerDay: d.insertionsPerDay ?? null,
      insertionsPerMonth: d.insertionsPerMonth ?? null,
      timeSlots: d.timeSlots ?? null,
      value: d.value ?? null,
      totalValue: d.totalValue ?? null,
      paymentInfo: d.paymentInfo ?? null,
      paymentDay: d.paymentDay ?? null,
      paymentMonths: d.paymentIndeterminate ? null : (d.paymentMonths ?? null),
      paymentIndeterminate: d.paymentIndeterminate ?? false,
      paymentAmount: d.paymentAmount ?? null,
      paymentStartDate: d.paymentStartDate ? new Date(d.paymentStartDate) : startDate,
      status: days < 0 ? "expired" : days <= 30 ? "near_expiry" : "active",
      notes: d.notes ?? null,
    },
  });
  await syncContractPayments(updated, updated.vendorId ?? userId);
  revalidatePath("/contracts");
  revalidatePath(`/contracts/${id}`);
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  return { success: true };
}

export async function updateContractPdfAction(id: string, pdfBase64: string, pdfName: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Não autenticado");
  const userId = session.user.id as string;
  const role = (session.user as { role?: string }).role;
  if (typeof id !== "string" || !id) return { error: "Contrato inválido" };
  if (typeof pdfBase64 !== "string" || typeof pdfName !== "string") return { error: "Arquivo inválido" };

  const MAX_PDF_BYTES = 10 * 1024 * 1024;
  const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/, "").trim();
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(cleanBase64)) return { error: "Arquivo PDF inválido" };
  const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (approxBytes > MAX_PDF_BYTES * 1.1) return { error: "PDF excede o limite de 10 MB" };

  const buf = Buffer.from(cleanBase64, "base64");
  if (buf.length === 0 || buf.length > MAX_PDF_BYTES) return { error: "PDF excede o limite de 10 MB" };
  if (buf.subarray(0, 5).toString("utf8") !== "%PDF-") return { error: "Arquivo não é um PDF válido" };

  const safeName = pdfName.replace(/[\r\n\t]/g, " ").slice(0, 255).trim() || "contrato.pdf";
  if (!safeName.toLowerCase().endsWith(".pdf")) return { error: "Extensão de arquivo inválida" };

  const where: Prisma.ContractWhereInput = { id };
  if (role !== "admin") where.vendorId = userId;
  const result = await prisma.contract.updateMany({
    where,
    data: { pdfData: buf, pdfName: safeName },
  });
  if (result.count === 0) return { error: "Contrato não encontrado" };
  revalidatePath("/contracts");
  revalidatePath(`/contracts/${id}`);
  return { success: true };
}

export async function deleteContractAction(id: string) {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const where: Prisma.ContractWhereInput = { id };
  if (role !== "admin") where.vendorId = userId;
  await prisma.contract.updateMany({ where, data: { deletedAt: new Date(), archivedAt: null } });
  revalidatePath("/contracts");
  return { success: true };
}

export async function archiveContractsAction(ids: string[]) {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const where: Prisma.ContractWhereInput = { id: { in: ids } };
  if (role !== "admin") where.vendorId = userId;
  await prisma.contract.updateMany({ where, data: { archivedAt: new Date(), deletedAt: null } });
  revalidatePath("/contracts");
  return { success: true };
}

export async function deleteContractsAction(ids: string[]) {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const where: Prisma.ContractWhereInput = { id: { in: ids } };
  if (role !== "admin") where.vendorId = userId;
  await prisma.contract.updateMany({ where, data: { deletedAt: new Date(), archivedAt: null } });
  revalidatePath("/contracts");
  return { success: true };
}

export async function restoreContractsAction(ids: string[]) {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const where: Prisma.ContractWhereInput = { id: { in: ids } };
  if (role !== "admin") where.vendorId = userId;
  const toRestore = await prisma.contract.findMany({ where: { ...where, deletedAt: { not: null } } });
  for (const c of toRestore) {
    const dup = await prisma.contract.findFirst({ where: { vendorId: userId, deletedAt: null, number: c.number, clientId: c.clientId } });
    if (dup) continue;
    await prisma.contract.update({ where: { id: c.id }, data: { archivedAt: null, deletedAt: null } });
  }
  revalidatePath("/contracts");
  return { success: true };
}

export async function permanentDeleteContractsAction(ids: string[]) {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const where: Prisma.ContractWhereInput = { id: { in: ids } };
  if (role !== "admin") where.vendorId = userId;
  await prisma.contract.deleteMany({ where });
  revalidatePath("/contracts");
  return { success: true };
}

export async function addContactHistoryAction(clientId: string, summary: string) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Não autenticado");
  const userId = session.user.id as string;
  const role = (session.user as { role?: string }).role;
  const clientWhere: Prisma.ClientWhereInput = { id: clientId };
  if (role !== "admin") clientWhere.OR = [{ userId }, { vendorId: userId }];
  const client = await prisma.client.findFirst({ where: clientWhere, select: { id: true } });
  if (!client) return { error: "Cliente não encontrado" };
  await prisma.contactHistory.create({
    data: { clientId, vendorId: userId, summary },
  });
  await prisma.client.update({ where: { id: clientId }, data: { lastContactAt: new Date() } });
  revalidatePath(`/clients/${clientId}`);
  return { success: true };
}

export async function getAllContractsForExportAction() {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const where = role === "admin" ? {} : { vendorId: userId };
  const contracts = await prisma.contract.findMany({ where, include: { client: true, vendor: true }, orderBy: { endDate: "asc" } });
  return contracts.map((c) => ({
    number: c.number,
    clientName: c.client?.name ?? "",
    sellerName: c.sellerName ?? c.vendor?.name ?? "",
    program: c.program,
    mediaType: c.mediaType,
    startDate: c.startDate?.toISOString() ?? null,
    durationMonths: c.durationMonths,
    endDate: c.endDate?.toISOString() ?? null,
    insertions: c.insertions,
    insertionsPerDay: c.insertionsPerDay,
    insertionsPerMonth: c.insertionsPerMonth,
    timeSlots: c.timeSlots,
    value: c.value,
    totalValue: c.totalValue,
    paymentInfo: c.paymentInfo,
    status: c.status,
    notes: c.notes,
  }));
}

function normImportText(v: unknown) { return String(v ?? "").trim().replace(/\s+/g, " ").toLowerCase(); }
function normImportDate(v: unknown) { const d = v instanceof Date ? v : new Date(String(v ?? "")); return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10); }
function normImportNum(v: unknown) { const n = Number(String(v ?? "").replace(/[^0-9,.-]/g, "").replace(",", ".")); return Number.isFinite(n) && String(v ?? "").trim() !== "" ? String(n) : ""; }
function toNullableText(v: unknown): string | null {
  return v == null ? null : typeof v === "string" ? v : String(v);
}
function toDateFromUnknown(v: unknown): Date {
  if (v instanceof Date) return new Date(v.getTime());
  if (typeof v === "string" || typeof v === "number") return new Date(v);
  if (typeof v === "boolean") return new Date(v ? 1 : 0);
  return new Date(String(v ?? ""));
}

function contractImportKey(r: Record<string, unknown>, clientId: string) {
  return [
    clientId,
    normImportText(r.number ?? r["Nº Contrato / PI"] ?? r.Número),
    normImportText(r.sellerName ?? r["Vendedor Responsável"] ?? r["Vendedor"]),
    normImportText(r.mediaType ?? r["Tipo de Mídia"] ?? "Spot 30s"),
    normImportDate(r.startDate ?? r["Data de Início"] ?? r["Data Início"]),
    normImportDate(r.endDate ?? r["Data de Término (Auto)"] ?? r["Data Término"]),
    normImportNum(r.insertions ?? r.insertionsPerMonth ?? r["Total Inserções / Mês"] ?? r.Inserções),
    normImportText(r.timeSlots ?? r["Horários de Veiculação"] ?? r.Horários),
    normImportNum(r.value ?? r["Valor Mensal (R$)"] ?? r.Valor),
    normImportText(r.notes ?? r["Observações de Veiculação"] ?? r.Observações),
  ].join("|");
}

function existingContractKey(c: Contract) {
  return [
    String(c.clientId),
    normImportText(c.number),
    normImportText(c.sellerName),
    normImportText(c.mediaType ?? "Spot 30s"),
    normImportDate(c.startDate),
    normImportDate(c.endDate),
    normImportNum(c.insertions),
    normImportText(c.timeSlots),
    normImportNum(c.value),
    normImportText(c.notes),
  ].join("|");
}

export async function importContractsAction(rows: Record<string, unknown>[]) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Não autenticado");
  const userId = session.user.id as string;
  const role = (session.user as { role?: string }).role;
  const safeRows = Array.isArray(rows) ? rows.slice(0, 500) : [];
  const existingWhere: Prisma.ContractWhereInput = role === "admin" ? { deletedAt: null } : { vendorId: userId, deletedAt: null };
  const existing = await prisma.contract.findMany({ where: existingWhere });
  const seen = new Set(existing.map(existingContractKey));
  let count = 0;
  let skipped = 0;
  for (const r of safeRows) {
    if (!r || typeof r !== "object") { skipped++; continue; }
    const clientName = String(r.client ?? r["Cliente / Anunciante"] ?? r.Cliente ?? "").trim();
    if (!clientName) { skipped++; continue; }
    const clientWhere: Prisma.ClientWhereInput = { name: clientName };
    if (role !== "admin") clientWhere.OR = [{ userId }, { vendorId: userId }];
    const client = await prisma.client.findFirst({ where: clientWhere, select: { id: true } });
    if (!client) { skipped++; continue; }
    const key = contractImportKey(r, client.id);
    if (seen.has(key)) { skipped++; continue; }
    const start = toDateFromUnknown(r.startDate ?? r["Data de Início"] ?? r["Data Início"] ?? new Date());
    const duration = Number(r.durationMonths ?? r["Duração (Meses)"] ?? 0) || null;
    const endRaw = r.endDate ?? r["Data de Término (Auto)"] ?? r["Data Término"];
    const end = endRaw ? toDateFromUnknown(endRaw) : new Date(start.getFullYear(), start.getMonth() + (duration ?? 1), start.getDate());
    const endDate = Number.isNaN(end.getTime()) ? start : end;
    const days = Math.floor((endDate.getTime() - Date.now()) / 86400000);
    await prisma.contract.create({
      data: {
        number: toNullableText(r.number ?? r["Nº Contrato / PI"] ?? r.Número ?? null),
        clientId: client.id,
        vendorId: userId,
        sellerName: toNullableText(r.sellerName ?? r["Vendedor Responsável"] ?? r["Vendedor"] ?? null),
        program: toNullableText(r.program ?? r["Programa / Faixa"] ?? null),
        startDate: Number.isNaN(start.getTime()) ? new Date() : start,
        durationMonths: duration,
        endDate,
        mediaType: String(r.mediaType ?? r["Tipo de Mídia"] ?? "Spot 30s"),
        insertions: r.insertions ? Number(r.insertions) : (r.insertionsPerMonth ? Number(r.insertionsPerMonth) : null),
        insertionsPerDay: r.insertionsPerDay ? Number(r.insertionsPerDay) : (r["Qtd. Inserções / Dia"] ? Number(r["Qtd. Inserções / Dia"]) : null),
        insertionsPerMonth: r.insertionsPerMonth ? Number(r.insertionsPerMonth) : (r["Total Inserções / Mês"] ? Number(r["Total Inserções / Mês"]) : null),
        timeSlots: toNullableText(r.timeSlots ?? r["Horários de Veiculação"] ?? r.Horários ?? null),
        value: r.value ? Number(r.value) : (r["Valor Mensal (R$)"] ? Number(r["Valor Mensal (R$)"]) : null),
        totalValue: r.totalValue ? Number(r.totalValue) : (r["Valor Total / Valor Bruto"] ? Number(r["Valor Total / Valor Bruto"]) : null),
        paymentInfo: toNullableText(r.paymentInfo ?? r["Pagamento / Vencimento"] ?? null),
        status: days < 0 ? "expired" : days <= 30 ? "near_expiry" : "active",
        notes: toNullableText(r.notes ?? r["Observações de Veiculação"] ?? null),
      },
    });
    seen.add(key);
    count++;
  }
  revalidatePath("/contracts");
  return { success: true, count, skipped, total: safeRows.length };
}

export async function toggleContractConcludedAction(id: string) {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const where = role === "admin" ? { id } : { id, vendorId: userId };
  const contract = await prisma.contract.findFirst({ where, select: { status: true, endDate: true } });
  if (!contract) return { error: "Contrato não encontrado" };
  const isConcluded = contract.status === "concluded";
  let nextStatus: "active" | "near_expiry" | "expired" | "concluded" = "concluded";
  if (isConcluded) {
    const days = Math.floor((new Date(contract.endDate).getTime() - Date.now()) / 86400000);
    nextStatus = days < 0 ? "expired" : days <= 30 ? "near_expiry" : "active";
  }
  await prisma.contract.update({ where: { id }, data: { status: nextStatus } });
  revalidatePath("/contracts");
  revalidatePath(`/contracts/${id}`);
  revalidatePath("/dashboard");
  return { success: true, status: nextStatus };
}

export async function toggleContractPaymentPaidAction(paymentId: string, paid: boolean, paidLate = false) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Não autenticado");
  const userId = session.user.id as string;
  const role = (session.user as { role?: string }).role;
  const payment = await prisma.contractPayment.findFirst({
    where: { id: paymentId, ...(role === "admin" ? {} : { userId }) },
    select: { id: true, contractId: true, userId: true },
  });
  if (!payment) return { error: "Pagamento não encontrado" };
  await prisma.contractPayment.update({
    where: { id: paymentId },
    data: { paidAt: paid ? new Date() : null, paidLate: paid ? paidLate : false },
  });
  await syncContractPaymentEvents(payment.contractId, payment.userId);
  revalidatePath("/contracts");
  revalidatePath(`/contracts/${payment.contractId}`);
  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath("/reminders");
  return { success: true };
}
