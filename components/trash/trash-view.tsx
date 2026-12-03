"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { Pagination, DEFAULT_PAGE_SIZE } from "@/components/ui/pagination";
import { toast } from "@/components/ui/toast";
import { restoreTrashItemsAction, purgeTrashItemsAction, type TrashItemRef } from "@/app/actions/trash";
import { buildQueryString, parseListQuery, type ListQuery } from "@/lib/list-query";
import { matchesQuery } from "@/lib/search";

type TrashItem = {
  id: string;
  kind: "client" | "contract" | "reminder";
  typeLabel: string;
  title: string;
  subtitle: string;
  deletedAt: string | Date;
  clientName?: string | null;
  message?: string | null;
};

type TrashAction = "restore" | "purge";

type ActionResult = { success?: boolean; error?: string };

const kindLabels: Record<TrashItem["kind"], string> = {
  client: "Cliente",
  contract: "Contrato",
  reminder: "Lembrete",
};

const actionCopy: Record<
  TrashAction,
  {
    verb: string;
    successTitle: string;
    successDescription: (count: number) => string;
    errorTitle: string;
    consequence: (count: number) => string;
    destructive?: boolean;
  }
> = {
  restore: {
    verb: "Restaurar",
    successTitle: "Itens restaurados",
    successDescription: (count) =>
      `${count} ${count === 1 ? "item foi restaurado" : "itens foram restaurados"} para a lista de origem.`,
    errorTitle: "Não foi possível restaurar os itens",
    consequence: (count) =>
      `${count} ${count === 1 ? "item será restaurado e voltará" : "itens serão restaurados e voltarão"} para a lista de origem.`,
  },
  purge: {
    verb: "Excluir permanentemente",
    successTitle: "Itens excluídos permanentemente",
    successDescription: (count) =>
      `${count} ${count === 1 ? "item foi excluído" : "itens foram excluídos"} definitivamente da lixeira.`,
    errorTitle: "Não foi possível excluir os itens permanentemente",
    consequence: (count) =>
      `${count} ${count === 1 ? "item será excluído" : "itens serão excluídos"} permanentemente e não poderão ser recuperados.`,
    destructive: true,
  },
};

export function TrashView({
  items,
  initialQuery,
}: {
  items: TrashItem[];
  initialQuery?: ListQuery;
}) {
  const router = useRouter();
  const initial = initialQuery ?? parseListQuery({}, { pageSize: DEFAULT_PAGE_SIZE });
  const [query, setQuery] = useState(initial.q);
  const [typeFilter, setTypeFilter] = useState(initial.type);
  const [page, setPage] = useState(initial.page);
  const [pageSize, setPageSize] = useState(initial.pageSize);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<{ type: TrashAction | ""; open: boolean }>({ type: "", open: false });
  const [loading, setLoading] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressStart = useRef<{ x: number; y: number } | null>(null);

  const filtered = items.filter((it) => {
    if (
      !matchesQuery(query, [
        it.typeLabel,
        kindLabels[it.kind],
        it.title,
        it.subtitle,
        it.clientName,
        it.message,
      ])
    ) return false;
    if (typeFilter !== "all" && it.kind !== typeFilter) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const hasFilters = query.trim() !== "" || typeFilter !== "all";
  const countText = hasFilters
    ? `${filtered.length} de ${items.length} itens na lixeira`
    : `${items.length} itens na lixeira`;

  const allSelected = paged.length > 0 && paged.every((it) => selected.has(it.id));
  const someSelected = paged.some((it) => selected.has(it.id)) && !allSelected;

  function syncUrl(patch: Partial<ListQuery>) {
    const merged: ListQuery = {
      q: query,
      view: initial.view,
      status: initial.status,
      vendor: initial.vendor,
      type: typeFilter,
      sort: "",
      page,
      pageSize,
      ...patch,
    };
    const search = buildQueryString(merged);
    router.replace(search ? `/trash?${search}` : "/trash", { scroll: false });
  }

  function toggleAll() {
    const next = new Set(selected);
    if (allSelected) paged.forEach((it) => next.delete(it.id));
    else paged.forEach((it) => next.add(it.id));
    setSelected(next);
  }
  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  }

  function changePage(next: number, nextPageSize = pageSize) {
    setPage(next);
    setPageSize(nextPageSize);
    setSelected(new Set());
    syncUrl({ page: next, pageSize: nextPageSize });
  }

  function clearFilters() {
    setQuery("");
    setTypeFilter("all");
    setPage(1);
    setSelected(new Set());
    syncUrl({ q: "", type: "all", page: 1 });
  }

  function clearLongPress() {
    if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
    longPressStart.current = null;
  }
  function onRowPointerDown(e: React.PointerEvent, id: string) {
    if ((e.pointerType !== "touch" && e.pointerType !== "mouse") || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a, input, [role='checkbox'], [data-slot='checkbox']")) return;
    longPressStart.current = { x: e.clientX, y: e.clientY };
    clearLongPress();
    longPressTimer.current = setTimeout(() => {
      setSelected((prev) => { const next = new Set(prev); next.add(id); return next; });
    }, 450);
  }
  function onRowPointerMove(e: React.PointerEvent) {
    if (!longPressStart.current) return;
    const dx = e.clientX - longPressStart.current.x;
    const dy = e.clientY - longPressStart.current.y;
    if (Math.hypot(dx, dy) > 8) clearLongPress();
  }
  function onRowPointerUp() { clearLongPress(); }

  async function runAction() {
    const type = confirm.type;
    if (type !== "restore" && type !== "purge") return;
    const copy = actionCopy[type];
    setLoading(true);
    const refs: TrashItemRef[] = [...selected]
      .map((id) => items.find((it) => it.id === id))
      .filter((it): it is TrashItem => Boolean(it))
      .map((it) => ({ kind: it.kind, id: it.id }));
    try {
      const res: ActionResult = type === "restore"
        ? await restoreTrashItemsAction(refs)
        : await purgeTrashItemsAction(refs);
      if (!res?.success) {
        toast.add({ type: "error", title: copy.errorTitle, description: res?.error ?? "Tente novamente." });
        return;
      }
      toast.add({
        type: "success",
        title: copy.successTitle,
        description: copy.successDescription(refs.length),
      });
      setSelected(new Set());
      router.refresh();
    } catch (error) {
      toast.add({
        type: "error",
        title: copy.errorTitle,
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setLoading(false);
      setConfirm({ type: "", open: false });
    }
  }

  if (items.length === 0) {
    return <div className="border rounded-lg p-10 text-sm text-muted-foreground text-center">Lixeira vazia.</div>;
  }

  const dialogCopy = confirm.type ? actionCopy[confirm.type] : null;
  const itemWord = selected.size === 1 ? "item" : "itens";

  return (
    <div className="p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
        <span className="w-full text-sm text-muted-foreground sm:w-auto" role="status">{countText}</span>
        <Input
          type="search"
          aria-label="Pesquisar na lixeira"
          placeholder="Pesquisar na lixeira..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(1); syncUrl({ q: e.target.value, page: 1 }); }}
          className="w-full sm:max-w-xs"
        />
        <Select
          value={typeFilter}
          items={[
            { value: "all", label: "Todos" },
            { value: "client", label: "Clientes" },
            { value: "contract", label: "Contratos" },
            { value: "reminder", label: "Lembretes" },
          ]}
          onValueChange={(v) => { setTypeFilter(v ?? "all"); setPage(1); syncUrl({ type: v ?? "all", page: 1 }); }}
        >
          <SelectTrigger className="w-full sm:w-40" aria-label="Filtrar por tipo">
            <SelectValue placeholder="Todos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="client">Clientes</SelectItem>
            <SelectItem value="contract">Contratos</SelectItem>
            <SelectItem value="reminder">Lembretes</SelectItem>
          </SelectContent>
        </Select>
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <span className="text-sm text-muted-foreground">{selected.size} {selected.size === 1 ? "selecionado" : "selecionados"}</span>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Limpar seleção</Button>
            <Button size="sm" variant="outline" onClick={() => setConfirm({ type: "restore", open: true })}>Restaurar</Button>
            <Button size="sm" variant="destructive" onClick={() => setConfirm({ type: "purge", open: true })}>Excluir permanentemente</Button>
          </div>
        )}
      </div>

      <div
        className="max-h-[420px] overflow-auto border rounded-md [&_[data-slot=table-container]]:overflow-x-visible focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        role="region"
        aria-label="Lista da lixeira"
        tabIndex={0}
      >
        <Table className="min-w-[700px] w-full">
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected ? true : someSelected ? "indeterminate" : false}
                  onCheckedChange={toggleAll}
                  aria-label="Selecionar todos os itens desta página"
                />
              </TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Detalhe</TableHead>
              <TableHead>Excluído em</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((it) => (
              <TableRow
                key={it.id}
                className="select-none"
                onPointerDown={(e) => onRowPointerDown(e, it.id)}
                onPointerMove={onRowPointerMove}
                onPointerUp={onRowPointerUp}
                onPointerCancel={onRowPointerUp}
                onPointerLeave={onRowPointerUp}
                onContextMenu={(e) => { if (selected.size > 0) e.preventDefault(); }}
              >
                <TableCell onPointerDown={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selected.has(it.id)}
                    onCheckedChange={() => toggle(it.id)}
                    aria-label={`Selecionar ${it.typeLabel}: ${it.title}`}
                  />
                </TableCell>
                <TableCell><Badge variant="outline">{it.typeLabel}</Badge></TableCell>
                <TableCell className="font-medium">{it.title}</TableCell>
                <TableCell className="text-muted-foreground">{it.subtitle}</TableCell>
                <TableCell className="tabular-nums">{new Date(it.deletedAt).toLocaleDateString("pt-BR")}</TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <span>Nenhum item encontrado.</span>
                    <Button type="button" size="sm" variant="outline" onClick={clearFilters}>Limpar busca e filtros</Button>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {filtered.length > 0 && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={filtered.length}
          onPageChange={(next) => changePage(next)}
          onPageSizeChange={(size) => changePage(1, size)}
        />
      )}

      <AlertDialog open={confirm.open} onOpenChange={(o) => setConfirm((prev) => ({ ...prev, open: o }))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{dialogCopy ? `${dialogCopy.verb} ${selected.size} ${itemWord}?` : "Confirmar ação"}</AlertDialogTitle>
            <AlertDialogDescription>
              {dialogCopy ? dialogCopy.consequence(selected.size) : "Deseja executar esta ação?"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant={dialogCopy?.destructive ? "destructive" : "default"}
              onClick={runAction}
              disabled={loading}
            >
              {loading ? "Processando..." : dialogCopy?.verb ?? "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
