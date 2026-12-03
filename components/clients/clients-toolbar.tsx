"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Users } from "lucide-react";
import { ExportButton, ExportPdfButton, WorkbookImportButton } from "@/components/import-export";
import { getAllClientsForExportAction } from "@/app/actions/clients";
import { startImportWorkbookJobAction } from "@/app/actions/spreadsheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClientForm } from "@/components/clients/client-form";
import { toast } from "@/components/ui/toast";
import { ViewTabs } from "@/components/layout/view-tabs";
import { buildQueryString, type ListQuery } from "@/lib/list-query";
import { matchesQuery } from "@/lib/search";
import { formatDateBR, toDate } from "@/lib/spreadsheet";
import { weekdayLabel } from "@/lib/date-utils";

type ClientRow = Record<string, unknown>;

function resolveStatus(c: ClientRow) {
  return String(c.commercialStatus ?? c.contractStatus ?? "");
}

export function ClientsToolbar({
  clients,
  exportClients,
  vendors,
  initialQuery,
}: {
  clients: ClientRow[];
  exportClients?: ClientRow[];
  vendors?: { id: string; name: string | null }[];
  initialQuery: ListQuery;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const exportHeaders = [
    "Razão Social",
    "Nome Fantasia / Cliente",
    "CNPJ / CPF",
    "Endereço Completo",
    "Telefone / WhatsApp",
    "E-mail",
    "Contato Responsável",
    "Cargo / Setor",
    "Responsável",
    "Data Último Contato",
    "Próxima Ação",
    "Prazo Retorno (Dias)",
    "Data Próximo Retorno (Auto)",
    "Situação Comercial",
    "Histórico de Contatos / Detalhes do PI",
    "Frequência Vídeo",
    "Dias Vídeo",
    "Dia Vídeo Mensal",
  ];

  function nextReturn(c: ClientRow) {
    const explicit = toDate(c.nextActionDate);
    if (explicit) return formatDateBR(explicit);
    const last = toDate(c.lastContactAt);
    if (!last) return "";
    return formatDateBR(
      new Date(last.getTime() + (Number(c.contactFrequencyDays ?? 14) || 14) * 86400000),
    );
  }

  const filteredCount = useMemo(() => {
    return clients.filter((c) => {
      const vendorName = String(
        c.responsible ?? ((c.vendor as { name?: string | null } | null)?.name ?? ""),
      );
      if (
        !matchesQuery(initialQuery.q, [
          c.name,
          c.tradeName,
          c.cnpj,
          c.responsible,
          resolveStatus(c),
          c.contactName,
          c.phone,
          c.email,
          c.nextAction,
          c.notes,
        ])
      ) {
        return false;
      }
      if (initialQuery.status !== "all" && resolveStatus(c) !== initialQuery.status) return false;
      if (initialQuery.vendor !== "all" && vendorName !== initialQuery.vendor) return false;
      return true;
    }).length;
  }, [clients, initialQuery]);

  const hasFilters =
    initialQuery.q.trim() !== "" ||
    initialQuery.status !== "all" ||
    initialQuery.vendor !== "all";
  const viewLabel = initialQuery.view === "archived" ? "arquivados" : "ativos";
  const countText = hasFilters
    ? `${filteredCount} de ${clients.length} clientes ${viewLabel}`
    : `${clients.length} clientes ${viewLabel}`;

  async function getExportData() {
    setExporting(true);
    try {
      const source = exportClients ?? (await getAllClientsForExportAction());
      const str = (v: unknown) => (v == null ? "" : String(v));
      const exportRows: (string | number | null | undefined)[][] = [];
      const exportData: Record<string, unknown>[] = [];
      for (const raw of source) {
        const c = raw as ClientRow;
        const monthly = String(c.videoFrequency ?? "weekly") === "monthly";
        const row = [
          str(c.legalName ?? c.name),
          str(c.tradeName ?? c.name),
          str(c.cnpj),
          str(c.address),
          str(c.phone),
          str(c.email),
          str(c.contactName),
          str(c.contactRole),
          str(c.responsible),
          formatDateBR(c.lastContactAt as string | Date | null),
          str(c.nextAction),
          Number(c.contactFrequencyDays ?? 14) || 14,
          nextReturn(c),
          str(c.commercialStatus ?? c.contractStatus),
          str(c.notes),
          monthly ? "Mensal" : "Semanal",
          monthly ? "" : weekdayLabel(Number(c.videoWeekday ?? 0)),
          monthly ? str(c.videoMonthDay) : "",
        ];
        exportRows.push(row);
        const obj: Record<string, unknown> = {};
        exportHeaders.forEach((header, index) => {
          obj[header] = row[index];
        });
        exportData.push(obj);
      }
      return { exportRows, exportData };
    } catch (error) {
      toast.add({
        type: "error",
        title: "Não foi possível exportar",
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
      throw error;
    } finally {
      setExporting(false);
    }
  }

  async function handleImport(sheets: Record<string, unknown[][]>) {
    setImporting(true);
    try {
      await startImportWorkbookJobAction(sheets);
      toast.add({
        type: "success",
        title: "Importação iniciada",
        description: "Acompanhe o progresso no topo da página.",
      });
      router.refresh();
    } catch (error) {
      toast.add({
        type: "error",
        title: "Não foi possível importar",
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setImporting(false);
    }
  }

  const tabItems = [
    {
      value: "active",
      label: "Ativos",
      href: `/clients?${buildQueryString({ ...initialQuery, view: "active" })}`,
    },
    {
      value: "archived",
      label: "Arquivados",
      href: `/clients?${buildQueryString({ ...initialQuery, view: "archived" })}`,
    },
  ];

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Users className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clientes</h1>
          <p className="text-sm text-muted-foreground" role="status">
            {countText}
          </p>
        </div>
      </div>

      <ViewTabs label="Visão de clientes" items={tabItems} current={initialQuery.view} />

      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
        <ExportButton
          styled
          filename="clientes.xlsx"
          sheetName="Cadastro de Clientes"
          title="BACABAL FM 90.1  |  CADASTRO DE CLIENTES"
          subtitle="Dados cadastrais e histórico comercial"
          headers={exportHeaders}
          getExportData={getExportData}
          columnWidths={[30, 28, 20, 38, 20, 26, 24, 20, 20, 14, 24, 12, 16, 24, 50, 14, 22]}
          loading={exporting}
        />
        <ExportPdfButton
          getData={async () => (await getExportData()).exportData}
          filename="clientes.pdf"
          columns={exportHeaders.map((h) => ({ header: h, dataKey: h }))}
          loading={exporting}
        />
        <WorkbookImportButton onImport={handleImport} loading={importing} />
        <Dialog open={open} onOpenChange={setOpen}>
          <Button onClick={() => setOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            Novo cliente
          </Button>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Novo cliente</DialogTitle>
            </DialogHeader>
            <ClientForm vendors={vendors} onSuccess={() => setOpen(false)} />
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
