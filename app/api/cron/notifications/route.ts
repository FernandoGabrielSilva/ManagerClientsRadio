import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isContactOverdue, isContractExpiringSoon, isMonthlyVideoDueToday, isVideoDueToday } from "@/lib/date-utils";
import { startOfDay } from "date-fns";

const MAX_USERS = 500;
const MAX_CLIENTS_PER_USER = 2000;
const MAX_CONTRACTS = 3000;
const MAX_NOTIFICATIONS_CREATED = 2000;
const MAX_RUNTIME_MS = 50_000;

export async function GET(req: Request) {
  const secret = req.headers.get("authorization")?.replace("Bearer ", "");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || secret !== cronSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  const timedOut = () => Date.now() - startedAt > MAX_RUNTIME_MS;
  const users = await prisma.user.findMany({ take: MAX_USERS, orderBy: { createdAt: "asc" } });
  let created = 0;
  let truncated = false;
  const today = startOfDay(new Date());

  for (const user of users) {
    if (timedOut() || created >= MAX_NOTIFICATIONS_CREATED) { truncated = true; break; }
    if (!user.notificationsEnabled) continue;
    const clients = await prisma.client.findMany({ where: { userId: user.id }, take: MAX_CLIENTS_PER_USER, orderBy: { createdAt: "asc" } });
    for (const c of clients) {
      if (timedOut() || created >= MAX_NOTIFICATIONS_CREATED) { truncated = true; break; }
      const monthlyVideo = c.videoFrequency === "monthly";
      const videoDue = monthlyVideo
        ? isMonthlyVideoDueToday(c.lastVideoSentAt, new Date(), c.videoMonthDay)
        : isVideoDueToday(c.videoWeekday);
      if (videoDue) {
        const exists = await prisma.notification.findFirst({
          where: { userId: user.id, clientId: c.id, title: { contains: "Enviar vídeo" }, createdAt: { gte: today } },
        });
        if (!exists) {
          await prisma.notification.create({
            data: {
              userId: user.id,
              clientId: c.id,
              type: "info",
              title: `Enviar vídeo para ${c.name}`,
              message: `Hoje é dia de enviar o vídeo ${monthlyVideo ? "mensal" : "semanal"} para ${c.name}.`,
              link: `/clients/${c.id}`,
            },
          });
          created++;
        }
      }
      // contato atrasado
      if (isContactOverdue(c.lastContactAt, c.contactFrequencyDays)) {
        const exists = await prisma.notification.findFirst({
          where: { userId: user.id, clientId: c.id, title: { contains: "Contatar" }, createdAt: { gte: today } },
        });
        if (!exists) {
          const days = c.lastContactAt ? Math.floor((Date.now() - new Date(c.lastContactAt).getTime()) / 86400000) : null;
          await prisma.notification.create({
            data: {
              userId: user.id,
              clientId: c.id,
              type: "warning",
              title: `Contatar ${c.name}`,
              message: `Último contato há ${days ?? "—"} dias. Entre em contato.`,
              link: `/clients/${c.id}`,
            },
          });
          created++;
        }
      }
      // sugestão de mudança de anúncio
      if (c.needsAdChange) {
        const exists = await prisma.notification.findFirst({
          where: { userId: user.id, clientId: c.id, title: { contains: "Sugerir mudança" }, createdAt: { gte: today } },
        });
        if (!exists) {
          await prisma.notification.create({
            data: {
              userId: user.id,
              clientId: c.id,
              type: "info",
              title: `Sugerir mudança de anúncio para ${c.name}`,
              message: "Lembre-se de sugerir uma alteração no criativo/anúncio.",
              link: `/clients/${c.id}`,
            },
          });
          created++;
        }
      }
      // contrato a vencer
      if (isContractExpiringSoon(c.contractEnd, 30)) {
        const exists = await prisma.notification.findFirst({
          where: { userId: user.id, clientId: c.id, title: { contains: "Contrato" }, createdAt: { gte: today } },
        });
        if (!exists) {
          await prisma.notification.create({
            data: {
              userId: user.id,
              clientId: c.id,
              type: "warning",
              title: `Contrato de ${c.name} vence em breve`,
              message: `Vencimento em ${c.contractEnd?.toISOString().slice(0, 10)}.`,
              link: `/clients/${c.id}`,
            },
          });
          created++;
        }
      }
    }
  }

  // contract expiry alerts (30/15/5 days)
  if (!truncated && !timedOut() && created < MAX_NOTIFICATIONS_CREATED) {
    const contracts = await prisma.contract.findMany({ include: { client: true }, take: MAX_CONTRACTS, orderBy: { endDate: "asc" } });
    for (const ct of contracts) {
      if (timedOut() || created >= MAX_NOTIFICATIONS_CREATED) { truncated = true; break; }
      const days = Math.floor((new Date(ct.endDate).getTime() - Date.now()) / 86400000);
      if (![30, 15, 5].includes(days)) continue;
      const userId = ct.vendorId ?? ct.client?.userId;
      if (!userId) continue;
      const exists = await prisma.notification.findFirst({
        where: { userId, clientId: ct.clientId, title: { contains: "Contrato" }, createdAt: { gte: today } },
      });
      if (exists) continue;
      await prisma.notification.create({
        data: {
          userId,
          clientId: ct.clientId,
          type: "warning",
          title: `Contrato de ${ct.client?.name} vence em ${days} dias`,
          message: `Renove o contrato. Vencimento em ${ct.endDate.toISOString().slice(0, 10)}.`,
          link: `/contracts/${ct.id}`,
        },
      });
      created++;
    }
  }

  // contract payment alerts (due today / overdue)
  if (!truncated && !timedOut() && created < MAX_NOTIFICATIONS_CREATED) {
    const payments = await prisma.contractPayment.findMany({
      where: { paidAt: null, dueDate: { lte: new Date(today.getTime() + 86400000 - 1) }, contract: { deletedAt: null, archivedAt: null } },
      include: { contract: { include: { client: true } } },
      take: MAX_CONTRACTS,
      orderBy: { dueDate: "asc" },
    });
    for (const p of payments) {
      if (timedOut() || created >= MAX_NOTIFICATIONS_CREATED) { truncated = true; break; }
      const due = new Date(p.dueDate);
      const dueLabel = due.toISOString().slice(0, 10);
      const exists = await prisma.notification.findFirst({
        where: { userId: p.userId, title: { contains: "Pagamento" }, message: { contains: dueLabel }, createdAt: { gte: today } },
      });
      if (exists) continue;
      await prisma.notification.create({
        data: {
          userId: p.userId,
          clientId: p.contract.clientId,
          type: "warning",
          title: `Pagamento do contrato ${p.contract.client?.name ?? ""}`,
          message: `Pagamento ${due < today ? "atrasado" : "vence hoje"} (${dueLabel}).`,
          link: `/contracts/${p.contractId}`,
        },
      });
      created++;
    }
  }

  // purge trash older than retention window
  if (!timedOut()) {
    const rawTrashDays = Number(process.env.TRASH_RETENTION_DAYS || 30);
    const trashDays = Number.isFinite(rawTrashDays) ? Math.min(3650, Math.max(1, Math.floor(rawTrashDays))) : 30;
    const cutoff = new Date(Date.now() - trashDays * 86400000);
    await prisma.client.deleteMany({ where: { deletedAt: { not: null, lt: cutoff } } });
    await prisma.contract.deleteMany({ where: { deletedAt: { not: null, lt: cutoff } } });
  }

  return NextResponse.json({ ok: true, created, truncated });
}
