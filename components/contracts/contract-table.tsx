"use client";

import { useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SortFilter } from "@/components/ui/sort-filter";
import { Pagination, DEFAULT_PAGE_SIZE } from "@/components/ui/pagination";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatDate } from "@/lib/date-utils";
import { differenceInDays } from "date-fns";
import { toast } from "@/components/ui/toast";
import { archiveContractsAction, deleteContractsAction, restoreContractsAction, toggleContractConcludedAction } from "@/app/actions/contracts";
import { ContractForm } from "@/components/contracts/contract-form";
import { CheckCircle2, Pencil } from "lucide-react";
import type { Contract } from "@/generated/prisma/client";
import type { ListQuery } from "@/lib/list-query";
import { buildQueryString, listQueryHref } from "@/lib/list-query";
import { matchesQuery, normalizeText } from "@/lib/search";
import { cn } from "@/lib/utils";

type ContractRow = Contract & {
  client?: { id: string; name: string | null } | null;
  vendor?: { name: string | null } | null;
};

type StatusLabel = "Ativo" | "Perto de Vencer" | "Vencido" | "Concluído";
type ConfirmType = "archive" | "delete" | "restore";

const STATUS_LABELS: StatusLabel[] = ["Ativo", "Perto de Vencer", "Vencido", "Concluído"];

/** Aceita tanto os rótulos exibidos quanto os valores internos (active/near_expiry/expired). */
const STATUS_ALIASES: Record<string, StatusLabel> = {
  active: "Ativo",
  ativo: "Ativo",
  "near expiry": "Perto de Vencer",
  near: "Perto de Vencer",
  "perto de vencer": "Perto de Vencer",
  expired: "Vencido",
  vencido: "Vencido",
  concluded: "Concluído",
  concluido: "Concluído",
  concluído: "Concluído",
};

function canonicalStatus(value: string): StatusLabel | null {
  const key = normalizeText(value).replace(/[\s_-]+/g, " ");
  if (!key || key === "all" || key === "todos status" || key === "todas situacoes") return null;
  if (STATUS_ALIASES[key]) return STATUS_ALIASES[key];
  return STATUS_LABELS.find((label) => normalizeText(label) === key) ?? null;
}

function contractStatus(c: ContractRow): StatusLabel {
  if ((c as ContractRow & { status?: string }).status === "concluded") return "Concluído";
  const days = differenceInDays(new Date(c.endDate), new Date());
  return days < 0 ? "Vencido" : days <= 30 ? "Perto de Vencer" : "Ativo";
}

function contractCount(count: number) {
  return `${count} ${count === 1 ? "contrato" : "contratos"}`;
}

/** Datas ausentes/inválidas ficam sempre ao fim, independente da direção. */
function compareNullableDate(a: unknown, b: unknown, factor: number): number {
  const aTime = a == null ? NaN : new Date(a as string | Date).getTime();
  const bTime = b == null ? NaN : new Date(b as string | Date).getTime();
  const aMissing = Number.isNaN(aTime);
  const bMissing = Number.isNaN(bTime);
  if (aMissing || bMissing) {
    if (aMissing && bMissing) return 0;
    return aMissing ? 1 : -1;
  }
  return (aTime - bTime) * factor;
}

const SUCCESS_MESSAGES: Record<ConfirmType, (count: number) => string> = {
  archive: (count) => `${contractCount(count)} ${count === 1 ? "arquivado" : "arquivados"}.`,
  delete: (count) => `${contractCount(count)} ${count === 1 ? "movido" : "movidos"} para a lixeira.`,
  restore: (count) => `${contractCount(count)} ${count === 1 ? "restaurado" : "restaurados"}.`,
};

const ERROR_TITLES: Record<ConfirmType, string> = {
  archive: "Não foi possível arquivar os contratos.",
  delete: "Não foi possível mover os contratos para a lixeira.",
  restore: "Não foi possível restaurar os contratos.",
};

const CONFIRM_COPY: Record<ConfirmType, { title: string; action: string; description: (count: number) => string }> = {
  archive: {
    title: "Arquivar contratos?",
    action: "Arquivar",
    description: (count) =>
      `${contractCount(count)} ${count === 1 ? "será" : "serão"} movido${count === 1 ? "" : "s"} para os arquivados e ${count === 1 ? "não aparecerá" : "não aparecerão"} na lista de ativos.`,
  },
  delete: {
    title: "Mover contratos para a lixeira?",
    action: "Mover para a lixeira",
    description: (count) =>
      `${contractCount(count)} ${count === 1 ? "será" : "serão"} movido${count === 1 ? "" : "s"} para a lixeira e ${count === 1 ? "poderá" : "poderão"} ser ${count === 1 ? "restaurado" : "restaurados"} depois.`,
  },
  restore: {
    title: "Restaurar contratos?",
    action: "Restaurar",
    description: (count) =>
      `${contractCount(count)} ${count === 1 ? "voltará" : "voltarão"} para a lista de ativos e ${count === 1 ? "deixará" : "deixarão"} de estar arquivado${count === 1 ? "" : "s"}.`,
  },
};

export function ContractTable({
  contracts,
  clients = [],
  initialQuery,
}: {
  contracts: ContractRow[];
  clients?: { id: string; name: string }[];
  initialQuery: ListQuery;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery.q);
  const [typeFilter, setTypeFilter] = useState(initialQuery.type);
  const [statusFilter, setStatusFilter] = useState(initialQuery.status);
  const [sort, setSort] = useState(initialQuery.sort);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<{ type: ConfirmType | ""; open: boolean }>({ type: "", open: false });
  const [editContract, setEditContract] = useState<ContractRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [page, setPage] = useState(initialQuery.page);
  const [pageSize, setPageSize] = useState(initialQuery.pageSize);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFired = useRef(false);
  const longPressStart = useRef<{ x: number; y: number } | null>(null);

  const types = useMemo(() => Array.from(new Set(contracts.map((c) => c.mediaType as string).filter(Boolean))), [contracts]);

  /** Mescla o patch com o estado atual da lista, preservando a visão. */
  function syncUrl(patch: Partial<ListQuery>) {
    const merged: ListQuery = {
      ...initialQuery,
      q: query,
      view: initialQuery.view,
      status: statusFilter,
      type: typeFilter,
      sort,
      page,
      pageSize,
      ...patch,
    };
    router.replace(listQueryHref("/contracts", merged), { scroll: false });
  }

  function clearFilters() {
    setQuery("");
    setStatusFilter("all");
    setTypeFilter("all");
    setSort("endDate|asc");
    setPage(1);
    setPageSize(DEFAULT_PAGE_SIZE);
    setSelected(new Set());
    syncUrl({
      q: "",
      status: "all",
      type: "all",
      sort: "endDate|asc",
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
    });
  }

  const wantedStatus = statusFilter === "all" ? null : canonicalStatus(statusFilter);
  const filtered = contracts
    .filter((c) => {
      const status = contractStatus(c);
      if (!matchesQuery(query, [
        c.number,
        c.client?.name,
        c.sellerName,
        c.vendor?.name,
        c.program,
        c.mediaType,
        c.durationMonths,
        c.value,
        c.totalValue,
        c.timeSlots,
        c.paymentInfo,
        c.notes,
        formatDate(c.startDate),
        formatDate(c.endDate),
        status,
      ])) return false;
      if (typeFilter !== "all" && c.mediaType !== typeFilter) return false;
      if (wantedStatus && status !== wantedStatus) return false;
      return true;
    })
    .sort((a, b) => {
      const [field, dir] = sort.split("|");
      const factor = dir === "desc" ? -1 : 1;
      let cmp = 0;
      if (field === "client") cmp = String(a.client?.name ?? "").localeCompare(String(b.client?.name ?? ""));
      else if (field === "startDate") cmp = compareNullableDate(a.startDate, b.startDate, factor);
      else if (field === "value") cmp = (a.value ?? 0) - (b.value ?? 0);
      else cmp = compareNullableDate(a.endDate, b.endDate, factor);
      if (field !== "startDate" && field !== "endDate" && factor < 0) cmp = -cmp;
      return cmp || a.id.localeCompare(b.id);
    });

  if (contracts.length === 0) {
    return <div role="status" className="border rounded-lg p-8 text-sm text-muted-foreground text-center">Nenhum contrato cadastrado.</div>;
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const allSelected = paged.length > 0 && paged.every((c) => selected.has(c.id));
  const someSelected = paged.some((c) => selected.has(c.id)) && !allSelected;

  function toggleAll() {
    const next = new Set(selected);
    if (allSelected) paged.forEach((c) => next.delete(c.id));
    else paged.forEach((c) => next.add(c.id));
    setSelected(next);
  }

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  }

  function clearLongPress() {
    if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
    longPressStart.current = null;
  }
  function onRowPointerDown(e: React.PointerEvent, id: string) {
    if (e.pointerType !== "touch" && e.pointerType !== "mouse") return;
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a, input, [role='checkbox'], [data-slot='checkbox']")) return;
    longPressFired.current = false;
    longPressStart.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true;
      setSelected((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
    }, 450);
  }
  function onRowPointerMove(e: React.PointerEvent) {
    if (!longPressStart.current) return;
    const dx = e.clientX - longPressStart.current.x;
    const dy = e.clientY - longPressStart.current.y;
    if (Math.hypot(dx, dy) > 8) clearLongPress();
  }
  function onRowPointerUp() { clearLongPress(); }
  function detailHref(id: string) {
    const queryString = buildQueryString({
      q: query,
      view: initialQuery.view,
      status: statusFilter,
      type: typeFilter,
      sort,
      page,
      pageSize,
    });
    return `/contracts/${id}?${queryString}`;
  }
  function onRowClick(id: string) {
    if (longPressFired.current) { longPressFired.current = false; return; }
    router.push(detailHref(id));
  }

  async function toggleConcluded(c: ContractRow) {
    setStatusBusyId(c.id);
    try {
      const res = await toggleContractConcludedAction(c.id);
      if (res?.error) {
        toast.add({ type: "error", title: "Não foi possível atualizar status", description: res.error });
      } else {
        toast.add({ type: "success", title: res.status === "concluded" ? "Contrato concluído" : "Contrato reaberto" });
        router.refresh();
      }
    } catch (error) {
      toast.add({ type: "error", title: "Não foi possível atualizar status", description: error instanceof Error ? error.message : "Erro inesperado." });
    } finally {
      setStatusBusyId(null);
    }
  }

  async function runAction() {
    if (!confirm.type) return;
    const action = confirm.type;
    const ids = [...selected];
    const count = ids.length;
    setLoading(true);
    try {
      if (action === "archive") await archiveContractsAction(ids);
      else if (action === "delete") await deleteContractsAction(ids);
      else await restoreContractsAction(ids);
      toast.add({ type: "success", title: SUCCESS_MESSAGES[action](count) });
      setSelected(new Set());
      router.refresh();
    } catch (error) {
      toast.add({
        type: "error",
        title: ERROR_TITLES[action],
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setLoading(false);
      setConfirm({ type: "", open: false });
    }
  }

  return (
    <div className="p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
        <Input
          type="search"
          aria-label="Pesquisar contratos"
          placeholder="Pesquisar contratos..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(1); syncUrl({ q: e.target.value, page: 1 }); }}
          className="w-full sm:max-w-xs"
        />
        <Select
          value={typeFilter}
          items={[
            { value: "all", label: "Todos tipos" },
            ...types.map((t) => ({ value: t, label: t })),
          ]}
          onValueChange={(v) => { setTypeFilter(v ?? "all"); setPage(1); syncUrl({ type: v ?? "all", page: 1 }); }}
        >
          <SelectTrigger className="w-full sm:w-40" aria-label="Filtrar por tipo de mídia">
            <SelectValue placeholder="Todos tipos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos tipos</SelectItem>
            {types.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          items={[
            { value: "all", label: "Todos status" },
            ...STATUS_LABELS.map((status) => ({ value: status, label: status })),
          ]}
          onValueChange={(v) => { setStatusFilter(v ?? "all"); setPage(1); syncUrl({ status: v ?? "all", page: 1 }); }}
        >
          <SelectTrigger className="w-full sm:w-44" aria-label="Filtrar por status">
            <SelectValue placeholder="Todos status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            {STATUS_LABELS.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}
          </SelectContent>
        </Select>
        <SortFilter
          value={sort}
          onChange={(v) => { const next = v ?? "endDate|asc"; setSort(next); setPage(1); syncUrl({ sort: next, page: 1 }); }}
          fields={[
            { value: "endDate", label: "Término" },
            { value: "startDate", label: "Início" },
            { value: "client", label: "Cliente" },
            { value: "value", label: "Valor" },
          ]}
          triggerLabel="Ordenar"
        />
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <span role="status" className="text-sm text-muted-foreground">{contractCount(selected.size)} selecionado{selected.size === 1 ? "" : "s"}</span>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Limpar seleção</Button>
            {initialQuery.view === "active" && (
              <>
                <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "archive", open: true })}>Arquivar</Button>
                <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "delete", open: true })}>Mover para a lixeira</Button>
              </>
            )}
            {initialQuery.view === "archived" && (
              <>
                <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "restore", open: true })}>Restaurar</Button>
                <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "delete", open: true })}>Mover para a lixeira</Button>
              </>
            )}
          </div>
        )}
      </div>

      <div
        className="max-h-[420px] overflow-auto border rounded-md [&_[data-slot=table-container]]:overflow-x-visible focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        role="region"
        aria-label="Lista de contratos"
        tabIndex={0}
      >
        <Table className="min-w-[700px] w-full">
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected ? true : someSelected ? "indeterminate" : false}
                  onCheckedChange={toggleAll}
                  aria-label="Selecionar todos os contratos desta página"
                />
              </TableHead>
              <TableHead>Número</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Responsável</TableHead>
              <TableHead>Produto / Programa</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead>Início</TableHead>
              <TableHead className="text-right">Término</TableHead>
              <TableHead className="text-right">Dias</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-16 text-center">Conclusão</TableHead>
              <TableHead className="w-16 text-center">Editar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((c) => {
              const rawDays = differenceInDays(new Date(c.endDate), new Date());
              const status = contractStatus(c);
              const days = status === "Concluído" ? 0 : rawDays;
              const badgeClass =
                status === "Concluído"
                  ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                  : status === "Vencido"
                    ? "bg-destructive/15 text-destructive border-destructive/30"
                    : status === "Perto de Vencer"
                      ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
                      : "bg-primary/10 text-primary border-primary/30";
              return (
                <TableRow
                  key={c.id}
                  className="select-none"
                  onClick={() => onRowClick(c.id)}
                  onPointerDown={(e) => onRowPointerDown(e, c.id)}
                  onPointerMove={onRowPointerMove}
                  onPointerUp={onRowPointerUp}
                  onPointerCancel={onRowPointerUp}
                  onPointerLeave={onRowPointerUp}
                  onContextMenu={(e) => { if (longPressTimer.current || selected.size > 0) e.preventDefault(); }}
                >
                  <TableCell onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selected.has(c.id)}
                      onCheckedChange={() => toggle(c.id)}
                      aria-label={`Selecionar contrato ${c.number ?? c.id}`}
                    />
                  </TableCell>
                  <TableCell
                    className="font-medium"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label={`Abrir contrato ${c.number ?? c.id}`}
                      className="rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => onRowClick(c.id)}
                    >
                      {c.number ?? "—"}
                    </button>
                  </TableCell>
                  <TableCell>{c.client?.name ?? "—"}</TableCell>
                  <TableCell>{c.sellerName ?? c.vendor?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{c.program ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{c.mediaType}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.value != null ? `R$ ${Number(c.value).toLocaleString("pt-BR")}` : "—"}</TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">{formatDate(c.startDate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatDate(c.endDate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{days}</TableCell>
                  <TableCell><Badge variant="outline" className={cn("font-normal", badgeClass)}>{status}</Badge></TableCell>
                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                    <Button
                      size="sm"
                      variant={status === "Concluído" ? "secondary" : "ghost"}
                      aria-label={status === "Concluído" ? `Reabrir contrato ${c.number ?? c.id}` : `Concluir contrato ${c.number ?? c.id}`}
                      disabled={statusBusyId === c.id}
                      onClick={async (e) => { e.stopPropagation(); await toggleConcluded(c); }}
                    >
                      <CheckCircle2 className={cn("h-4 w-4", status === "Concluído" ? "text-emerald-600" : "")} />
                    </Button>
                  </TableCell>
                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Editar contrato ${c.number ?? c.id}`}
                      onClick={() => setEditContract(c)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {filtered.length === 0 && (
        <div className="border rounded-lg p-8 text-sm text-muted-foreground text-center space-y-3">
          <p role="status">Nenhum contrato encontrado.</p>
          <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar busca e filtros</Button>
        </div>
      )}

      {filtered.length > 0 && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={(next) => { setPage(next); setSelected(new Set()); syncUrl({ page: next }); }}
          onPageSizeChange={(size) => { setPageSize(size); setPage(1); setSelected(new Set()); syncUrl({ pageSize: size, page: 1 }); }}
        />
      )}

      <Dialog open={!!editContract} onOpenChange={(o) => { if (!o) setEditContract(null); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Editar contrato</DialogTitle></DialogHeader>
          {editContract && <ContractForm clients={clients} contract={editContract} onSuccess={() => setEditContract(null)} onCancel={() => setEditContract(null)} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm.open} onOpenChange={(o) => setConfirm((prev) => ({ ...prev, open: o }))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm.type ? CONFIRM_COPY[confirm.type].title : "Confirmar ação"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm.type ? CONFIRM_COPY[confirm.type].description(selected.size) : "Deseja continuar?"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="default" onClick={runAction} disabled={loading}>
              {loading ? "Processando..." : confirm.type ? CONFIRM_COPY[confirm.type].action : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
