import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/date-utils";
import { ContractPdfUpload } from "@/components/contracts/contract-pdf-upload";
import { ContractEditDialog } from "@/components/contracts/contract-edit-dialog";
import { ContractPayments } from "@/components/contracts/contract-payments";
import { FileText as FileIcon } from "lucide-react";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { buildQueryString, parseListQuery } from "@/lib/list-query";
import { daysUntil, paymentDays, resolveContractStatus } from "@/lib/contract-status";

export default async function ContractDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const raw = await searchParams;
  const query = buildQueryString(parseListQuery(raw, { sort: "endDate|asc" }));
  const contractsHref = query ? `/contracts?${query}` : "/contracts";
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const where = role === "admin" ? { id } : { id, vendorId: userId };
  const contract = await prisma.contract.findFirst({ where, include: { client: true, vendor: true } });
  if (!contract) notFound();
  const clients = await prisma.client.findMany({ where: { deletedAt: null, archivedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const payments = await prisma.contractPayment.findMany({ where: { contractId: id }, orderBy: { dueDate: "asc" } });
  const c = contract as typeof contract & { status?: string; paymentDay?: number | null; paymentMonths?: number | null; paymentIndeterminate?: boolean; paymentAmount?: number | null };
  const days = paymentDays(payments) ?? daysUntil(new Date(contract.endDate));
  const status = resolveContractStatus({ status: c.status, endDate: contract.endDate, payments });
  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: "Contratos", href: contractsHref }, { label: `Contrato ${contract.number ?? contract.id.slice(0, 8)}` }]} />
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><FileIcon className="h-5 w-5" /></div>
        <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight truncate">Contrato {contract.number ?? contract.id.slice(0, 8)}</h1><p className="text-sm text-muted-foreground truncate">{contract.client?.name}</p></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 motion-stagger">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Cliente / Anunciante</CardTitle></CardHeader><CardContent>{contract.client?.name}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Responsável</CardTitle></CardHeader><CardContent>{contract.sellerName ?? contract.vendor?.name ?? "—"}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Status</CardTitle></CardHeader><CardContent><Badge>{status}</Badge></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Produto / Programa</CardTitle></CardHeader><CardContent>{contract.program ?? "—"}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Dias até o próximo pagamento</CardTitle></CardHeader><CardContent>{days}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Duração</CardTitle></CardHeader><CardContent>{contract.durationMonths ? `${contract.durationMonths} mês(es)` : "—"}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Início</CardTitle></CardHeader><CardContent>{formatDate(contract.startDate)}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Término</CardTitle></CardHeader><CardContent>{formatDate(contract.endDate)}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Tipo de Mídia</CardTitle></CardHeader><CardContent>{contract.mediaType}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Inserções / Dia</CardTitle></CardHeader><CardContent>{contract.insertionsPerDay ?? "—"}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Inserções / Mês</CardTitle></CardHeader><CardContent>{contract.insertionsPerMonth ?? contract.insertions ?? "—"}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Horários de Veiculação</CardTitle></CardHeader><CardContent>{contract.timeSlots ?? "—"}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Valor Mensal</CardTitle></CardHeader><CardContent>{contract.value != null ? `R$ ${contract.value.toLocaleString("pt-BR")}` : "—"}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Valor Total / Bruto</CardTitle></CardHeader><CardContent>{contract.totalValue != null ? `R$ ${contract.totalValue.toLocaleString("pt-BR")}` : "—"}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Pagamento / Vencimento</CardTitle></CardHeader><CardContent>{contract.paymentInfo ?? "—"}</CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm">Config. pagamento</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">{`Todo dia ${new Date(contract.startDate).getUTCDate()} · ${contract.value != null ? `R$ ${Number(contract.value).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "sem valor mensal"} · de ${formatDate(contract.startDate)} até ${formatDate(contract.endDate)}`}</CardContent></Card>
      </div>
      {contract.notes && (
        <Card><CardHeader><CardTitle className="text-sm">Observações de Veiculação</CardTitle></CardHeader><CardContent className="text-sm whitespace-pre-wrap">{contract.notes}</CardContent></Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Pagamentos do contrato</CardTitle>
          <p className="text-sm text-muted-foreground">Confirme os pagamentos recebidos. Os vencimentos também aparecem na agenda/calendário e nas ações pendentes.</p>
        </CardHeader>
        <CardContent>
          <ContractPayments payments={payments.map((p) => ({ id: p.id, dueDate: p.dueDate, amount: p.amount, paidAt: p.paidAt, paidLate: (p as { paidLate?: boolean }).paidLate ?? false }))} />
        </CardContent>
      </Card>
      <div className="flex justify-end"><ContractEditDialog contract={contract} clients={clients} /></div>
      <Card>
        <CardHeader><CardTitle>PDF do contrato</CardTitle></CardHeader>
        <CardContent>
          {contract.pdfName && <p className="text-sm mb-2">Arquivo: {contract.pdfName}</p>}
          <ContractPdfUpload contractId={id} />
        </CardContent>
      </Card>
    </div>
  );
}
