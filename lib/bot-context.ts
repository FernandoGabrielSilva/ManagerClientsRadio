import { prisma } from "@/lib/db";

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function formatDate(value: Date | null | undefined) {
  if (!value) return "—";
  return value.toISOString().slice(0, 10).split("-").reverse().join("/");
}

function formatCurrency(value: number | null | undefined) {
  if (value == null) return "—";
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function videoLabel(client: { videoFrequency: string; videoWeekday: number; videoMonthDay: number | null }) {
  if (client.videoFrequency === "monthly") {
    return client.videoMonthDay ? `mensal (dia ${client.videoMonthDay})` : "mensal";
  }
  const days = WEEKDAYS.filter((_, index) => (client.videoWeekday & (1 << index)) !== 0);
  return days.length > 0 ? `semanal (${days.join(", ")})` : "semanal";
}

/**
 * Monta um resumo somente leitura da carteira do usuário para servir de
 * contexto ao assistente. Mantém o texto curto para não estourar o prompt.
 */
export async function buildWorkspaceContext(userId: string, role: string) {
  const isAdmin = role === "admin";
  const clientWhere = isAdmin
    ? { deletedAt: null, archivedAt: null }
    : { deletedAt: null, archivedAt: null, OR: [{ userId }, { vendorId: userId }] };
  const contractWhere = isAdmin
    ? { deletedAt: null, archivedAt: null }
    : {
        deletedAt: null,
        archivedAt: null,
        OR: [{ vendorId: userId }, { client: { OR: [{ userId }, { vendorId: userId }] } }],
      };

  const reminderWhere = { userId, completed: false, deletedAt: null, archivedAt: null };

  const [clients, clientCount, reminders, reminderCount, contracts, contractCount] = await Promise.all([
    prisma.client.findMany({
      where: clientWhere,
      orderBy: { name: "asc" },
      take: 60,
      select: {
        name: true,
        contactName: true,
        phone: true,
        offeredMediaType: true,
        commercialStatus: true,
        videoFrequency: true,
        videoWeekday: true,
        videoMonthDay: true,
        lastContactAt: true,
        nextContactAt: true,
        nextAction: true,
        nextActionDate: true,
      },
    }),
    prisma.client.count({ where: clientWhere }),
    prisma.reminder.findMany({
      where: reminderWhere,
      orderBy: { dueDate: "asc" },
      take: 40,
      select: { title: true, type: true, dueDate: true, client: { select: { name: true } } },
    }),
    prisma.reminder.count({ where: reminderWhere }),
    prisma.contract.findMany({
      where: contractWhere,
      orderBy: { endDate: "asc" },
      take: 40,
      select: {
        number: true,
        endDate: true,
        status: true,
        totalValue: true,
        client: { select: { name: true } },
      },
    }),
    prisma.contract.count({ where: contractWhere }),
  ]);

  const lines: string[] = [
    `Hoje é ${formatDate(new Date())}.`,
    `Carteira: ${clientCount} clientes ativos; ${contractCount} contratos ativos ou a vencer; ${reminderCount} lembretes pendentes.`,
  ];

  lines.push("", "CLIENTES:");
  if (clients.length === 0) lines.push("- Nenhum cliente ativo.");
  if (clientCount > clients.length) {
    lines.push(`- (mostrando ${clients.length} de ${clientCount} clientes, em ordem alfabética)`);
  }
  for (const c of clients) {
    const parts = [
      c.name,
      c.contactName ? `contato: ${c.contactName}` : null,
      c.phone ? `telefone: ${c.phone}` : null,
      c.commercialStatus ? `situação: ${c.commercialStatus}` : null,
      c.offeredMediaType ? `mídia: ${c.offeredMediaType}` : null,
      `vídeo ${videoLabel(c)}`,
      `último contato: ${formatDate(c.lastContactAt)}`,
      `${c.nextAction ? `próxima ação: ${c.nextAction}` : "próxima ação: —"} (${formatDate(c.nextActionDate)})`,
    ].filter(Boolean);
    lines.push(`- ${parts.join(" | ")}`);
  }

  lines.push("", "CONTRATOS (fim mais próximo):");
  if (contracts.length === 0) lines.push("- Nenhum contrato ativo.");
  for (const contract of contracts) {
    lines.push(
      `- ${contract.number ?? "sem número"} | ${contract.client.name} | término ${formatDate(contract.endDate)} | ${contract.status} | ${formatCurrency(contract.totalValue)}`,
    );
  }

  lines.push("", "LEMBRETES PENDENTES:");
  if (reminders.length === 0) lines.push("- Nenhum lembrete pendente.");
  if (reminderCount > reminders.length) {
    lines.push(`- (mostrando ${reminders.length} de ${reminderCount} lembretes pendentes, por data)`);
  }
  for (const reminder of reminders) {
    lines.push(
      `- ${formatDate(reminder.dueDate)} | ${reminder.type} | ${reminder.title}${reminder.client ? ` | ${reminder.client.name}` : ""}`,
    );
  }

  return lines.join("\n");
}
