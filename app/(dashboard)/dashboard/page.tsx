import type { Metadata } from "next";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { daysSinceContact } from "@/lib/date-utils";
import {
  CLIENT_EVENT_PREFIXES,
  isManagedClientEventTitle,
} from "@/lib/client-events";
import {
  ensureClientContactEventsForUser,
  listEventsAction,
} from "@/app/actions/events";
import Link from "next/link";
import {
  Video,
  Phone,
  FileText,
  Users,
  AlertTriangle,
  CalendarDays,
} from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { DashboardReminders } from "@/components/dashboard/dashboard-reminders";
import { DashboardMiddle } from "@/components/dashboard/dashboard-middle";
import { ContractDaysFilter } from "@/components/dashboard/contract-days-filter";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Client, Contract } from "@/generated/prisma/client";

type ContractWithClient = Contract & { client: Client };

const PAYMENT_DAYS_OPTIONS = [5, 10, 15, 30, 60, 90] as const;
const DEFAULT_PAYMENT_DAYS = 30;

export const metadata: Metadata = {
  title: "Dashboard | Raysse Manager",
  description: "Visão geral de clientes, contratos, lembretes e agenda.",
};

function formatPiNumber(number: string | null): string {
  if (!number) return "PI —";
  return `PI ${number.replace(/^PI\s*/i, "")}`;
}

function paymentDaysLabel(dueDate: Date, todayUtc: Date): { text: string; className: string } {
  const days = Math.round(
    (new Date(dueDate).getTime() - todayUtc.getTime()) / 86400000,
  );
  if (days < 0) {
    const late = Math.abs(days);
    return {
      text: `Atrasado há ${late} ${late === 1 ? "dia" : "dias"}`,
      className: "text-destructive",
    };
  }
  if (days === 0) {
    return { text: "Vence hoje", className: "text-amber-600" };
  }
  return {
    text: `Faltam ${days} ${days === 1 ? "dia" : "dias"}`,
    className: days <= 5 ? "text-amber-600" : "text-muted-foreground",
  };
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string | string[] }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const userId = session.user.id as string;
  const role = (session.user as { role?: string }).role;
  const query = await searchParams;
  const rawDays = Array.isArray(query.dias) ? query.dias[0] : query.dias;
  const parsedDays = Number.parseInt(rawDays ?? "", 10);
  const paymentDays = PAYMENT_DAYS_OPTIONS.some((option) => option === parsedDays)
    ? parsedDays
    : DEFAULT_PAYMENT_DAYS;
  const where =
    role === "admin" ? { deletedAt: null, archivedAt: null } : { OR: [{ userId }, { vendorId: userId }], deletedAt: null, archivedAt: null };
  const clients: Client[] = await prisma.client.findMany({
    where,
    orderBy: { name: "asc" },
  });
  const contracts: ContractWithClient[] = await prisma.contract.findMany({
    where:
      role === "admin"
        ? { deletedAt: null, archivedAt: null }
        : { vendorId: userId, deletedAt: null, archivedAt: null },
    include: { client: true },
    orderBy: [{ endDate: "asc" }, { id: "asc" }],
  });
  const reminders = await prisma.reminder.findMany({
    where: {
      ...(role === "admin" ? {} : { userId }),
      deletedAt: null,
      type: { not: "payment" as const },
    },
    orderBy: { dueDate: "asc" },
    take: 8,
  });

  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
  );
  const latestSourceUpdate = Math.max(
    ...clients.map((c: Client) => c.updatedAt.getTime()),
    ...contracts.map((c: ContractWithClient) => c.updatedAt.getTime()),
    0,
  );
  const latestManagedEvent = await prisma.event.findFirst({
    where: {
      userId,
      OR: CLIENT_EVENT_PREFIXES.map((prefix) => ({
        title: { startsWith: prefix },
      })),
    },
    orderBy: { updatedAt: "desc" },
    select: { updatedAt: true },
  });
  if (
    !latestManagedEvent ||
    latestManagedEvent.updatedAt.getTime() < latestSourceUpdate ||
    latestManagedEvent.updatedAt.getTime() < todayUtc.getTime()
  ) {
    await ensureClientContactEventsForUser(userId, role, {
      revalidate: false,
    });
  }

  const todayEvents = await listEventsAction(
    todayUtc.toISOString(),
    new Date(todayUtc.getTime() + 86400000 - 1).toISOString(),
  );
  const pendingActionEvents = todayEvents.filter(
    (event) => !event.clientId || isManagedClientEventTitle(event.title),
  );
  const pendingPaymentsWhere = {
    ...(role === "admin" ? {} : { userId }),
    paidAt: null,
    dueDate: { lte: new Date(todayUtc.getTime() + paymentDays * 86400000) },
    contract: { deletedAt: null, archivedAt: null },
  };

  const [pendingPayments, pendingPaymentsCount] = await Promise.all([
    prisma.contractPayment.findMany({
      where: pendingPaymentsWhere,
      include: { contract: { include: { client: true } } },
      orderBy: [{ dueDate: "asc" }],
      take: 20,
    }),
    prisma.contractPayment.count({ where: pendingPaymentsWhere }),
  ]);
  const activeCount = clients.filter(
    (c: Client) => c.contractStatus === "active",
  ).length;
  const visitsTodayCount = pendingActionEvents.filter((event) =>
    event.title.startsWith("Próxima ação:"),
  ).length;
  const videoTodayCount = pendingActionEvents.filter(
    (event) => event.type === "video",
  ).length;
  const contactOverdueCount = pendingActionEvents.filter((event) =>
    event.title.startsWith("Contatar:"),
  ).length;
  const syncKey = [
    ...clients.map((c: Client) =>
      [
        c.id,
        c.name,
        c.lastContactAt?.getTime(),
        c.nextContactAt?.getTime(),
        c.contactFrequencyDays,
        c.nextAction,
        c.nextActionDate?.getTime(),
        c.videoFrequency,
        c.videoWeekday,
        c.videoMonthDay,
        c.lastVideoSentAt?.getTime(),
        c.needsAdChange,
      ].join(":"),
    ),
    ...contracts.map((c: ContractWithClient) =>
      [c.id, c.number, new Date(c.endDate).getTime()].join(":"),
    ),
  ].join("|");

  const stats = [
    {
      label: "Visitas hoje",
      value: visitsTodayCount,
      icon: Phone,
      tone: "text-primary",
    },
    {
      label: "Vídeo hoje",
      value: videoTodayCount,
      icon: Video,
      tone: "text-primary",
    },
    {
      label: "Contato atrasado",
      value: contactOverdueCount,
      icon: Phone,
      tone: "text-destructive",
    },
    {
      label: "Pagamentos pendentes",
      value: pendingPaymentsCount,
      icon: FileText,
      tone: "text-amber-500",
    },
    {
      label: "Clientes ativos",
      value: activeCount,
      icon: Users,
      tone: "text-emerald-500",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Acompanhe as ações pendentes e o desempenho da carteira."
        actions={
          <span className="text-sm text-muted-foreground">
            {clients.length} clientes na base
          </span>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 motion-stagger">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="overflow-hidden">
              <CardContent className="p-5 flex items-center gap-4">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-muted ${s.tone}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-muted-foreground truncate">
                    {s.label}
                  </div>
                  <div className="text-2xl font-bold tabular-nums leading-tight">
                    {s.value}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <DashboardMiddle
        syncKey={syncKey}
        pendingActions={
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground/80">Ações pendentes</h2>
            <Card className="h-[360px]">
              <CardContent
                role="region"
                aria-label="Ações pendentes"
                tabIndex={0}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {pendingActionEvents.length === 0 ? (
                  <div className="p-8 text-sm text-muted-foreground text-center">Nenhuma ação pendente.</div>
                ) : (
                  <div className="divide-y">
                    {pendingActionEvents.map((event) => {
                      const client = event.client;
                      const overdue = event.title.startsWith("Contatar:");
                      const adChangeAction = event.title.startsWith("Sugerir mudança de anúncio:");
                      const payment = event.type === "payment" || event.title.startsWith("Pagamento -");
                      const video = event.type === "video";
                      const Icon = overdue
                        ? Phone
                        : adChangeAction
                          ? AlertTriangle
                          : payment
                            ? FileText
                            : video
                              ? Video
                              : CalendarDays;
                      const iconTone = overdue
                        ? "text-destructive"
                        : adChangeAction
                          ? "text-amber-500"
                          : payment
                            ? "text-emerald-600"
                            : "text-primary";
                      const days = overdue
                        ? daysSinceContact(client?.lastContactAt ?? null)
                        : null;
                      const badge = overdue
                        ? days !== null
                          ? `há ${days} dias`
                          : "atrasado"
                        : adChangeAction
                          ? "pendente"
                          : payment
                            ? "pagamento"
                          : "Hoje";
                      let label = event.title;
                      if (overdue) label = `Contatar ${client?.name ?? "Cliente"}`;
                      else if (adChangeAction) label = `Sugerir mudança de anúncio ${client?.name ?? "Cliente"}`;
                      else if (payment) label = event.title.replace(/^Pagamento -\s*/, "Pagamento: ");
                      else if (video) label = `Enviar vídeo para ${client?.name ?? "Cliente"}`;
                      else if (event.title.startsWith("Último contato:")) label = `Último contato com ${client?.name ?? "Cliente"}`;
                      else if (event.title.startsWith("Próximo contato:")) label = `Próximo contato com ${client?.name ?? "Cliente"}`;
                      else if (event.title.startsWith("Próxima ação:")) label = `Próxima ação: ${client?.nextAction ?? "Visita"} · ${client?.name ?? "Cliente"}`;
                      const contractId = (event as { contractId?: string | null }).contractId;
                      const href = payment && contractId
                        ? `/contracts/${contractId}`
                        : event.clientId
                          ? `/clients/${event.clientId}`
                          : event.type === "custom" ||
                              event.title.startsWith("Agenda:") ||
                              event.title.startsWith("Próxima ação:")
                            ? "/dashboard#calendario"
                            : "/reminders";

                      return (
                        <Link
                          key={event.id}
                          href={href}
                          className="flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/50"
                        >
                          <Icon className={`h-4 w-4 shrink-0 ${iconTone}`} />
                          <span className="min-w-0 flex-1 truncate">{label}</span>
                          <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                            {badge}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground/80">Lembretes</h2>
          <Card className="h-[360px]">
            <CardContent
              role="region"
              aria-label="Lembretes recentes"
              tabIndex={0}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <DashboardReminders reminders={reminders} />
            </CardContent>
          </Card>
        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-foreground/80">Contratos</h2>
            <div className="flex flex-wrap items-center justify-end gap-3">
              <span className="text-xs text-muted-foreground">
                {pendingPaymentsCount} pendente(s)
              </span>
              <ContractDaysFilter
                days={paymentDays}
                options={PAYMENT_DAYS_OPTIONS}
                label="Próximos"
              />
            </div>
          </div>
          <Card className="h-[360px]">
            <CardContent
              role="region"
              aria-label="Vencimentos mensais dos contratos"
              tabIndex={0}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {pendingPayments.length === 0 ? (
                <div className="p-8 text-sm text-muted-foreground text-center">
                  Nenhum pagamento pendente nos próximos {paymentDays} dias.
                </div>
              ) : (
                <div className="divide-y">
                  {pendingPayments.map((p) => {
                    const due = paymentDaysLabel(p.dueDate, todayUtc);
                    return (
                      <Link
                        key={p.id}
                        href={`/contracts/${p.contractId}`}
                        className="flex items-center justify-between gap-3 px-5 py-3 text-sm transition-colors hover:bg-muted/50"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {p.contract.client.name}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {formatPiNumber(p.contract.number)} ·{" "}
                            {new Date(p.dueDate).toLocaleDateString("pt-BR", {
                              timeZone: "UTC",
                            })}
                          </span>
                        </span>
                        <Badge
                          variant="outline"
                          className={`shrink-0 whitespace-nowrap ${due.className}`}
                        >
                          {due.text}
                        </Badge>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
