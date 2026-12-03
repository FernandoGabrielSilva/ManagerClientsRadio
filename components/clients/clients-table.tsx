"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Pencil } from "lucide-react";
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
import { ClientForm } from "@/components/clients/client-form";
import { toast } from "@/components/ui/toast";
import { resolveNextContact, isNextContactOverdue, formatDate, weekdayLabel } from "@/lib/date-utils";
import { buildQueryString, listQueryHref, type ListQuery } from "@/lib/list-query";
import { matchesQuery } from "@/lib/search";
import {
  archiveClientsAction,
  deleteClientsAction,
  restoreClientsAction,
  markNextContactDoneAction,
} from "@/app/actions/clients";
import type { Client } from "@/generated/prisma/client";

type ClientRow = Client & { vendor?: { name: string | null } | null };

type ConfirmType = "archive" | "delete" | "restore" | "";

function resolveStatus(c: ClientRow) {
  return (c.commercialStatus ?? c.contractStatus ?? "") as string;
}

function compareNullableDate(a: Date | string | null | undefined, b: Date | string | null | undefined, dir: "asc" | "desc") {
  const aTime = a ? new Date(a).getTime() : null;
  const bTime = b ? new Date(b).getTime() : null;
  if (aTime === null && bTime === null) return 0;
  if (aTime === null) return 1;
  if (bTime === null) return -1;
  return dir === "desc" ? bTime - aTime : aTime - bTime;
}

export function ClientsTable({
  clients,
  vendorList = [],
  initialQuery,
}: {
  clients: ClientRow[];
  vendorList?: { id: string; name: string | null }[];
  initialQuery: ListQuery;
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery.q);
  const [statusFilter, setStatusFilter] = useState(initialQuery.status);
  const [vendorFilter, setVendorFilter] = useState(initialQuery.vendor);
  const [sort, setSort] = useState(initialQuery.sort);
  const [page, setPage] = useState(initialQuery.page);
  const [pageSize, setPageSize] = useState(initialQuery.pageSize || DEFAULT_PAGE_SIZE);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<{ type: ConfirmType; open: boolean }>({ type: "", open: false });
  const [editClient, setEditClient] = useState<ClientRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [nextContactBusyId, setNextContactBusyId] = useState<string | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFired = useRef(false);
  const longPressStart = useRef<{ x: number; y: number } | null>(null);

  const view = initialQuery.view === "archived" ? "archived" : "active";

  function syncUrl(patch: Partial<ListQuery>) {
    const merged: Partial<ListQuery> = {
      q: query,
      view,
      status: statusFilter,
      vendor: vendorFilter,
      sort,
      page,
      pageSize,
      ...patch,
    };
    router.replace(listQueryHref("/clients", merged), { scroll: false });
  }

  async function completeNextContact(id: string) {
    setNextContactBusyId(id);
    try {
      const res = await markNextContactDoneAction(id);
      if (!res?.success) {
        toast.add({
          type: "error",
          title: "Não foi possível concluir o contato",
          description: "Tente novamente.",
        });
      } else {
        toast.add({ type: "success", title: "Contato concluído", description: "O próximo contato foi atualizado." });
        router.refresh();
      }
    } catch (error) {
      toast.add({
        type: "error",
        title: "Não foi possível concluir o contato",
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setNextContactBusyId(null);
    }
  }

  const statuses = useMemo(
    () => Array.from(new Set(clients.map((c) => resolveStatus(c)).filter(Boolean))),
    [clients],
  );
  const vendors = useMemo(
    () =>
      Array.from(
        new Set(clients.map((c) => String(c.responsible ?? c.vendor?.name ?? "")).filter(Boolean)),
      ),
    [clients],
  );

  const filtered = clients
    .filter((c) => {
      const resolved = resolveStatus(c);
      if (
        !matchesQuery(query, [
          c.name,
          c.tradeName,
          c.cnpj,
          c.responsible,
          resolved,
          c.contactName,
          c.phone,
          c.email,
          c.nextAction,
          c.notes,
        ])
      ) {
        return false;
      }
      if (statusFilter !== "all" && resolved !== statusFilter) return false;
      if (vendorFilter !== "all" && String(c.responsible ?? c.vendor?.name ?? "") !== vendorFilter) return false;
      return true;
    })
    .sort((a, b) => {
      const [field, dirRaw] = sort.split("|");
      const dir = dirRaw === "desc" ? "desc" : "asc";
      let cmp = 0;
      if (field === "lastContact") {
        cmp = compareNullableDate(a.lastContactAt, b.lastContactAt, dir);
      } else if (field === "nextAction") {
        cmp = compareNullableDate(a.nextActionDate, b.nextActionDate, dir);
      } else if (field === "value") {
        cmp = (a.contractValue ?? 0) - (b.contractValue ?? 0);
        if (dir === "desc") cmp = -cmp;
      } else {
        cmp = a.name.localeCompare(b.name, "pt-BR");
        if (dir === "desc") cmp = -cmp;
      }
      if (cmp !== 0) return cmp;
      return a.id.localeCompare(b.id);
    });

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
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  function clearLongPress() {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    longPressStart.current = null;
  }

  function onRowPointerDown(e: React.PointerEvent, id: string) {
    if (e.button !== 0) return;
    if (e.pointerType !== "touch") return;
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

  function onRowPointerUp() {
    clearLongPress();
  }

  function detailHref(id: string) {
    return `/clients/${id}?${buildQueryString({ q: query, view, status: statusFilter, vendor: vendorFilter, sort, page: currentPage, pageSize })}`;
  }

  function onRowClick(id: string) {
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    router.push(detailHref(id));
  }

  function clearFilters() {
    setQuery("");
    setStatusFilter("all");
    setVendorFilter("all");
    setSort("name|asc");
    setPage(1);
    setPageSize(DEFAULT_PAGE_SIZE);
    setSelected(new Set());
    syncUrl({ q: "", status: "all", vendor: "all", sort: "name|asc", page: 1, pageSize: DEFAULT_PAGE_SIZE, view });
  }

  const confirmConfig: Record<
    Exclude<ConfirmType, "">,
    { title: string; description: string; action: string; destructive: boolean }
  > = {
    archive: {
      title: `Arquivar ${selected.size} ${selected.size === 1 ? "cliente" : "clientes"}?`,
      description: "Voltarão para Ativos.",
      action: "Arquivar",
      destructive: false,
    },
    delete: {
      title: `Mover ${selected.size} ${selected.size === 1 ? "cliente" : "clientes"} para a lixeira?`,
      description: "Poderão ser restaurados em /trash.",
      action: "Mover para a lixeira",
      destructive: false,
    },
    restore: {
      title: `Restaurar ${selected.size} ${selected.size === 1 ? "cliente" : "clientes"}?`,
      description: "Voltarão para a visão ativa.",
      action: "Restaurar",
      destructive: false,
    },
  };

  async function runAction() {
    const type = confirm.type;
    if (!type) return;
    setLoading(true);
    const ids = [...selected];
    const count = ids.length;
    const plural = count === 1 ? "cliente" : "clientes";
    try {
      if (type === "archive") {
        await archiveClientsAction(ids);
        toast.add({ type: "success", title: `${count} ${plural} ${count === 1 ? "arquivado" : "arquivados"}.` });
      } else if (type === "delete") {
        await deleteClientsAction(ids);
        toast.add({ type: "success", title: `${count} ${plural} ${count === 1 ? "movido" : "movidos"} para a lixeira.` });
      } else if (type === "restore") {
        await restoreClientsAction(ids);
        toast.add({ type: "success", title: `${count} ${plural} ${count === 1 ? "restaurado" : "restaurados"}.` });
      }
      setSelected(new Set());
      router.refresh();
    } catch (error) {
      const actionLabel =
        type === "archive"
          ? "arquivar os clientes"
          : type === "delete"
            ? "mover os clientes para a lixeira"
            : "restaurar os clientes";
      toast.add({
        type: "error",
        title: `Não foi possível ${actionLabel}.`,
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setLoading(false);
      setConfirm({ type: "", open: false });
    }
  }

  const hasActiveFilters = query.trim() !== "" || statusFilter !== "all" || vendorFilter !== "all";

  return (
    <div className="p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
        <Input
          type="search"
          aria-label="Pesquisar clientes"
          placeholder="Pesquisar clientes..."
          value={query}
          onChange={(e) => {
            const value = e.target.value;
            setQuery(value);
            setPage(1);
            syncUrl({ q: value, page: 1 });
          }}
          className="w-full sm:max-w-xs"
        />
        <Select
          value={statusFilter}
          items={[
            { value: "all", label: "Todas situações" },
            ...statuses.map((s) => ({ value: s, label: s })),
          ]}
          onValueChange={(v) => {
            const value = v ?? "all";
            setStatusFilter(value);
            setPage(1);
            syncUrl({ status: value, page: 1 });
          }}
        >
          <SelectTrigger className="w-full sm:w-44" aria-label="Filtrar por situação comercial">
            <SelectValue placeholder="Todas situações" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas situações</SelectItem>
            {statuses.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={vendorFilter}
          items={[
            { value: "all", label: "Todos responsáveis" },
            ...vendors.map((v) => ({ value: v, label: v })),
          ]}
          onValueChange={(v) => {
            const value = v ?? "all";
            setVendorFilter(value);
            setPage(1);
            syncUrl({ vendor: value, page: 1 });
          }}
        >
          <SelectTrigger className="w-full sm:w-44" aria-label="Filtrar por responsável">
            <SelectValue placeholder="Todos responsáveis" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos responsáveis</SelectItem>
            {vendors.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SortFilter
          value={sort}
          onChange={(v) => {
            const value = v ?? "name|asc";
            setSort(value);
            setPage(1);
            syncUrl({ sort: value, page: 1 });
          }}
          fields={[
            { value: "name", label: "Nome" },
            { value: "lastContact", label: "Último contato" },
            { value: "nextAction", label: "Próxima ação" },
            { value: "value", label: "Valor proposto" },
          ]}
          triggerLabel="Ordenar"
        />
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <span className="text-sm text-muted-foreground">
              {selected.size} {selected.size === 1 ? "selecionado" : "selecionados"}
            </span>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              Limpar seleção
            </Button>
            {view === "active" && (
              <>
                <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "archive", open: true })}>
                  Arquivar
                </Button>
                <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "delete", open: true })}>
                  Mover para a lixeira
                </Button>
              </>
            )}
            {view === "archived" && (
              <>
                <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "restore", open: true })}>
                  Restaurar
                </Button>
                <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "delete", open: true })}>
                  Mover para a lixeira
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      <div className="text-sm text-muted-foreground" role="status">
        {filtered.length} {filtered.length === 1 ? "cliente" : "clientes"}
        {hasActiveFilters ? ` de ${clients.length}` : ""}
      </div>

      <div
        className="max-h-[420px] overflow-auto border rounded-md [&_[data-slot=table-container]]:overflow-x-visible focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        role="region"
        aria-label="Lista de clientes"
        tabIndex={0}
      >
        <Table className="min-w-[900px] w-full">
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected ? true : someSelected ? "indeterminate" : false}
                  onCheckedChange={toggleAll}
                  aria-label="Selecionar todos os clientes desta página"
                />
              </TableHead>
              <TableHead>Cliente / anunciante</TableHead>
              <TableHead>Responsável</TableHead>
              <TableHead>Situação comercial</TableHead>
              <TableHead>Próxima ação</TableHead>
              <TableHead>Vídeo</TableHead>
              <TableHead>Último contato</TableHead>
              <TableHead className="text-right">Próximo contato</TableHead>
              <TableHead className="w-10 text-right">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((c) => (
              <TableRow
                key={c.id}
                className="select-none"
                onClick={() => onRowClick(c.id)}
                onPointerDown={(e) => onRowPointerDown(e, c.id)}
                onPointerMove={onRowPointerMove}
                onPointerUp={onRowPointerUp}
                onPointerCancel={onRowPointerUp}
                onPointerLeave={onRowPointerUp}
                onContextMenu={(e) => {
                  if (longPressTimer.current || selected.size > 0) e.preventDefault();
                }}
              >
                <TableCell onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selected.has(c.id)}
                    onCheckedChange={() => toggle(c.id)}
                    aria-label={`Selecionar cliente ${c.name}`}
                  />
                </TableCell>
                <TableCell className="font-medium" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    aria-label={`Abrir cliente ${c.name}`}
                    className="rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => onRowClick(c.id)}
                  >
                    {c.name}
                  </button>
                </TableCell>
                <TableCell className="text-muted-foreground">{c.responsible ?? "—"}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="font-normal">
                    {resolveStatus(c) || "—"}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <div className="flex flex-col">
                    <span>{c.nextAction ?? "—"}</span>
                    {c.nextActionDate && <span className="text-xs tabular-nums">{formatDate(c.nextActionDate)}</span>}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {c.videoFrequency === "monthly"
                    ? c.videoMonthDay
                      ? `Mensal · dia ${c.videoMonthDay}`
                      : "Mensal"
                    : weekdayLabel(c.videoWeekday)}
                </TableCell>
                <TableCell className="text-muted-foreground tabular-nums">{formatDate(c.lastContactAt)}</TableCell>
                <TableCell className="text-right tabular-nums" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                  <div className="flex flex-col items-end gap-1">
                    <span>{formatDate(resolveNextContact(c))}</span>
                    {isNextContactOverdue(c) && (
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-destructive">Atrasado</span>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7"
                          disabled={nextContactBusyId === c.id}
                          aria-label={`Concluir próximo contato de ${c.name}`}
                          onClick={async (e) => {
                            e.stopPropagation();
                            await completeNextContact(c.id);
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
                  <Button size="sm" variant="ghost" aria-label={`Editar cliente ${c.name}`} onClick={() => setEditClient(c)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {filtered.length === 0 && (
        <div className="border rounded-lg p-10 text-sm text-muted-foreground text-center space-y-3">
          <p>
            {clients.length === 0
              ? "Nenhum cliente cadastrado."
              : query.trim()
                ? `Nenhum cliente encontrado para "${query.trim()}".`
                : "Nenhum cliente encontrado com os filtros selecionados."}
          </p>
          {clients.length > 0 && hasActiveFilters && (
            <Button variant="ghost" onClick={clearFilters}>
              Limpar busca e filtros
            </Button>
          )}
        </div>
      )}

      {filtered.length > 0 && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            setSelected(new Set());
            syncUrl({ page: nextPage });
          }}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
            setSelected(new Set());
            syncUrl({ pageSize: size, page: 1 });
          }}
        />
      )}

      <Dialog open={!!editClient} onOpenChange={(o) => { if (!o) setEditClient(null); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar cliente</DialogTitle>
          </DialogHeader>
          {editClient && <ClientForm client={editClient} vendors={vendorList} onSuccess={() => setEditClient(null)} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm.open} onOpenChange={(o) => setConfirm((prev) => ({ ...prev, open: o }))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm.type ? confirmConfig[confirm.type].title : "Confirmar ação"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm.type ? confirmConfig[confirm.type].description : "Confirme a ação desejada."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant={confirm.type && confirmConfig[confirm.type].destructive ? "destructive" : "default"}
              onClick={runAction}
              disabled={loading}
            >
              {loading ? "Processando..." : confirm.type ? confirmConfig[confirm.type].action : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
