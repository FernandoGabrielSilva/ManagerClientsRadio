"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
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
import { Pagination } from "@/components/ui/pagination";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { Plus, Pencil, Trash2, CheckCircle2, RotateCcw } from "lucide-react";
import {
  createReminderAction,
  updateReminderAction,
  deleteRemindersAction,
  archiveRemindersAction,
  restoreRemindersAction,
  permanentDeleteRemindersAction,
  completeReminderAction,
  uncompleteReminderAction,
  bulkSetRemindersDoneAction,
} from "@/app/actions/reminders";
import { formatDate } from "@/lib/date-utils";
import { getActiveClientsAction } from "@/app/actions/clients";
import { SortFilter } from "@/components/ui/sort-filter";
import { ViewTabs } from "@/components/layout/view-tabs";
import { buildQueryString, listQueryHref, type ListQuery } from "@/lib/list-query";
import { matchesQuery } from "@/lib/search";
import { cn } from "@/lib/utils";
import { reminderSchema } from "@/lib/validators";

type ReminderValues = z.infer<typeof reminderSchema>;

type Reminder = {
  id: string;
  title: string;
  message: string | null;
  dueDate: string | Date;
  type: string;
  completed: boolean;
  clientId: string | null;
  client?: { name: string } | null;
};

type ActionKey = "complete" | "reopen" | "archive" | "delete" | "restore" | "purge";

type ActionResult = {
  success?: boolean;
  error?: string;
  restored?: number;
  skipped?: number;
};

const types = ["video", "contact", "ad_change", "contract_expiry", "custom"];
const typeLabels: Record<string, string> = {
  video: "Vídeo",
  contact: "Contato",
  ad_change: "Mudança de anúncio",
  contract_expiry: "Vencimento de contrato",
  custom: "Personalizado",
};

const actionCopy: Record<
  ActionKey,
  {
    verb: string;
    successTitle: string;
    successDescription: string;
    errorTitle: string;
    consequence: (count: number) => string;
    destructive?: boolean;
  }
> = {
  complete: {
    verb: "Concluir",
    successTitle: "Lembretes concluídos",
    successDescription: "Os lembretes selecionados foram marcados como concluídos.",
    errorTitle: "Não foi possível concluir os lembretes",
    consequence: (count) =>
      `${count} ${count === 1 ? "lembrete será marcado como concluído" : "lembretes serão marcados como concluídos"} e sairão da lista de pendências.`,
  },
  reopen: {
    verb: "Reabrir",
    successTitle: "Lembretes reabertos",
    successDescription: "Os lembretes selecionados voltaram para a lista de pendências.",
    errorTitle: "Não foi possível reabrir os lembretes",
    consequence: (count) =>
      `${count} ${count === 1 ? "lembrete voltará" : "lembretes voltarão"} para a lista de pendências.`,
  },
  archive: {
    verb: "Arquivar",
    successTitle: "Lembretes arquivados",
    successDescription: "Os lembretes selecionados foram movidos para Arquivados.",
    errorTitle: "Não foi possível arquivar os lembretes",
    consequence: (count) =>
      `${count} ${count === 1 ? "lembrete será movido" : "lembretes serão movidos"} para a visão Arquivados.`,
  },
  delete: {
    verb: "Mover para a lixeira",
    successTitle: "Lembretes movidos para a lixeira",
    successDescription: "Os lembretes selecionados podem ser restaurados na Lixeira.",
    errorTitle: "Não foi possível mover os lembretes para a lixeira",
    consequence: (count) =>
      `${count} ${count === 1 ? "lembrete será movido" : "lembretes serão movidos"} para a lixeira e poderão ser restaurados lá.`,
    destructive: true,
  },
  restore: {
    verb: "Restaurar",
    successTitle: "Lembretes restaurados",
    successDescription: "Os lembretes selecionados voltaram para a visão original.",
    errorTitle: "Não foi possível restaurar os lembretes",
    consequence: (count) =>
      `${count} ${count === 1 ? "lembrete voltará" : "lembretes voltarão"} para a visão de origem.`,
  },
  purge: {
    verb: "Excluir permanentemente",
    successTitle: "Lembretes excluídos permanentemente",
    successDescription: "Os lembretes selecionados foram removidos definitivamente.",
    errorTitle: "Não foi possível excluir os lembretes",
    consequence: (count) =>
      `${count} ${count === 1 ? "lembrete será excluído" : "lembretes serão excluídos"} permanentemente e não poderão ser recuperados.`,
    destructive: true,
  },
};

function dateTime(value: string | Date | null | undefined): number | null {
  if (value == null || value === "") return null;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

export function RemindersView({
  reminders,
  clients,
  initialQuery,
}: {
  reminders: Reminder[];
  clients: { id: string; name: string }[];
  initialQuery: ListQuery;
}) {
  const router = useRouter();
  const view = initialQuery.view;
  useEffect(() => {
    getActiveClientsAction().then((c) => { if (Array.isArray(c) && c.length) setClientList(c); }).catch(() => {});
  }, []);
  const [query, setQuery] = useState(initialQuery.q);
  const [typeFilter, setTypeFilter] = useState(initialQuery.type === "payment" ? "all" : initialQuery.type);
  const [statusFilter, setStatusFilter] = useState(initialQuery.status);
  const [sort, setSort] = useState(initialQuery.sort);
  const [page, setPage] = useState(initialQuery.page);
  const [pageSize, setPageSize] = useState(initialQuery.pageSize);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDialog, setConfirmDialog] = useState<{ type: ActionKey | ""; open: boolean }>({ type: "", open: false });
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [clientList, setClientList] = useState(clients);
  const [busyId, setBusyId] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ReminderValues>({
    resolver: zodResolver(reminderSchema),
    defaultValues: { title: "", message: "", dueDate: "", type: "custom", clientId: "" },
  });

  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressStart = useRef<{ x: number; y: number } | null>(null);

  const typesList = useMemo(
    () => Array.from(new Set(reminders.map((r) => r.type).filter((t) => Boolean(t) && t !== "payment"))),
    [reminders],
  );

  function syncUrl(patch: Partial<ListQuery>) {
    const merged: ListQuery = {
      q: query,
      view,
      status: statusFilter,
      vendor: initialQuery.vendor,
      type: typeFilter,
      sort,
      page,
      pageSize,
      ...patch,
    };
    router.replace(listQueryHref("/reminders", merged), { scroll: false });
  }

  const filtered = reminders
    .filter((r) => {
      if (
        !matchesQuery(query, [
          typeLabels[r.type] ?? r.type,
          r.message,
          r.title,
          r.client?.name ?? "Cliente removido",
        ])
      ) return false;
      if (typeFilter !== "all" && r.type !== typeFilter) return false;
      if (statusFilter !== "all") {
        const st = r.completed ? "Concluído" : "Pendente";
        if (st !== statusFilter) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const [field, dir] = sort.split("|");
      const factor = dir === "desc" ? -1 : 1;
      let cmp = 0;
      if (field === "title") {
        cmp = a.title.localeCompare(b.title) * factor;
      } else {
        const aTime = dateTime(a.dueDate);
        const bTime = dateTime(b.dueDate);
        if (aTime === null || bTime === null) {
          cmp = aTime === null && bTime === null ? 0 : aTime === null ? 1 : -1;
        } else {
          cmp = (aTime - bTime) * factor;
        }
      }
      return cmp === 0 ? a.id.localeCompare(b.id) : cmp;
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const hasFilters = query.trim() !== "" || typeFilter !== "all" || statusFilter !== "all";
  const viewLabel = view === "archived" ? "arquivados" : "ativos";
  const countText = hasFilters
    ? `${filtered.length} de ${reminders.length} lembretes ${viewLabel}`
    : `${reminders.length} lembretes ${viewLabel}`;

  const allSelected = paged.length > 0 && paged.every((r) => selected.has(r.id));
  const someSelected = paged.some((r) => selected.has(r.id)) && !allSelected;

  function toggleAll() {
    const next = new Set(selected);
    if (allSelected) paged.forEach((r) => next.delete(r.id));
    else paged.forEach((r) => next.add(r.id));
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
    setStatusFilter("all");
    setSort("dueDate|asc");
    setPage(1);
    setSelected(new Set());
    syncUrl({ q: "", type: "all", status: "all", sort: "dueDate|asc", page: 1 });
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

  function resetForm() {
    reset({ title: "", message: "", dueDate: "", type: "custom", clientId: "" });
    setEditing(null);
  }

  function openCreate() { resetForm(); setOpen(true); }
  function openEdit(r: Reminder) {
    setEditing(r);
    reset({
      title: r.title,
      message: r.message ?? "",
      dueDate: new Date(r.dueDate).toISOString().slice(0, 10),
      type: r.type as ReminderValues["type"],
      clientId: r.clientId ?? "",
    });
    setOpen(true);
  }

  const submitForm = handleSubmit(async (values) => {
    setLoading(true);
    try {
      const res: ActionResult | undefined = editing
        ? await updateReminderAction(editing.id, values)
        : await createReminderAction(values);
      if (!res?.success) {
        toast.add({
          type: "error",
          title: "Não foi possível salvar o lembrete",
          description: res?.error ?? "Tente novamente.",
        });
        return;
      }
      toast.add({
        type: "success",
        title: "Lembrete salvo",
        description: editing ? "As alterações do lembrete foram salvas." : "O lembrete foi criado.",
      });
      setOpen(false);
      resetForm();
      router.refresh();
    } catch (error) {
      toast.add({
        type: "error",
        title: "Não foi possível salvar o lembrete",
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setLoading(false);
    }
  });

  function handleDelete(id: string) {
    setDeleteId(id);
    setDeleteOpen(true);
  }

  async function confirmDelete() {
    if (!deleteId) return;
    setLoading(true);
    try {
      const res: ActionResult = await deleteRemindersAction([deleteId]);
      if (!res?.success) {
        toast.add({
          type: "error",
          title: "Não foi possível mover o lembrete para a lixeira",
          description: res?.error ?? "Tente novamente.",
        });
        return;
      }
      const title = reminders.find((r) => r.id === deleteId)?.title ?? "O lembrete";
      toast.add({
        type: "success",
        title: "Lembrete movido para a lixeira",
        description: `"${title}" pode ser restaurado na Lixeira.`,
      });
      setDeleteOpen(false);
      setDeleteId(null);
      router.refresh();
    } catch (error) {
      toast.add({
        type: "error",
        title: "Não foi possível mover o lembrete para a lixeira",
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setLoading(false);
    }
  }

  async function toggleComplete(r: Reminder) {
    setBusyId(r.id);
    const wasCompleted = r.completed;
    try {
      const res: ActionResult = wasCompleted
        ? await uncompleteReminderAction(r.id)
        : await completeReminderAction(r.id);
      if (!res?.success) {
        toast.add({
          type: "error",
          title: wasCompleted ? "Não foi possível reabrir o lembrete" : "Não foi possível concluir o lembrete",
          description: res?.error ?? "Tente novamente.",
        });
        return;
      }
      toast.add({
        type: "success",
        title: wasCompleted ? "Lembrete reaberto" : "Lembrete concluído",
        description: wasCompleted
          ? `"${r.title}" voltou para a lista de pendências.`
          : `"${r.title}" foi marcado como concluído.`,
      });
      router.refresh();
    } catch (error) {
      toast.add({
        type: "error",
        title: wasCompleted ? "Não foi possível reabrir o lembrete" : "Não foi possível concluir o lembrete",
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function runAction() {
    setLoading(true);
    const ids = [...selected];
    const type = confirmDialog.type;
    try {
      let res: ActionResult | undefined;
      if (type === "complete" || type === "reopen") res = await bulkSetRemindersDoneAction(ids, type === "complete");
      else if (type === "archive") res = await archiveRemindersAction(ids);
      else if (type === "delete") res = await deleteRemindersAction(ids);
      else if (type === "restore") res = await restoreRemindersAction(ids);
      else if (type === "purge") res = await permanentDeleteRemindersAction(ids);
      const copy = type ? actionCopy[type] : undefined;
      if (!copy) return;
      if (res && !res.success) {
        toast.add({ type: "error", title: copy.errorTitle, description: res.error ?? "Tente novamente." });
        return;
      }
      const description = type === "restore" && res?.skipped
        ? `${res.restored ?? 0} lembrete(s) restaurado(s); ${res.skipped} ignorado(s) por duplicidade.`
        : copy.successDescription;
      toast.add({ type: "success", title: copy.successTitle, description });
      setSelected(new Set());
      router.refresh();
    } catch (error) {
      toast.add({
        type: "error",
        title: confirmDialog.type ? actionCopy[confirmDialog.type].errorTitle : "Não foi possível concluir a ação",
        description: error instanceof Error ? error.message : "Erro inesperado.",
      });
    } finally {
      setLoading(false);
      setConfirmDialog({ type: "", open: false });
    }
  }

  const dialogCopy = confirmDialog.type ? actionCopy[confirmDialog.type] : null;
  const itemWord = selected.size === 1 ? "lembrete" : "lembretes";

  return (
    <div className="p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
        <span className="w-full text-sm text-muted-foreground sm:w-auto" role="status">{countText}</span>
        <Input
          type="search"
          aria-label="Pesquisar lembretes"
          placeholder="Pesquisar lembretes..."
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(1); syncUrl({ q: e.target.value, page: 1 }); }}
          className="w-full sm:max-w-xs"
        />
        <Select
          value={typeFilter}
          items={[
            { value: "all", label: "Todos os tipos" },
            ...typesList.map((t) => ({ value: t, label: typeLabels[t] ?? t })),
          ]}
          onValueChange={(v) => { setTypeFilter(v ?? "all"); setPage(1); syncUrl({ type: v ?? "all", page: 1 }); }}
        >
          <SelectTrigger aria-label="Filtrar por tipo" className="w-full sm:w-40"><SelectValue placeholder="Todos os tipos" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            {typesList.map((t) => <SelectItem key={t} value={t}>{typeLabels[t] ?? t}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          items={[
            { value: "all", label: "Todos os status" },
            { value: "Pendente", label: "Pendente" },
            { value: "Concluído", label: "Concluído" },
          ]}
          onValueChange={(v) => { setStatusFilter(v ?? "all"); setPage(1); syncUrl({ status: v ?? "all", page: 1 }); }}
        >
          <SelectTrigger aria-label="Filtrar por status" className="w-full sm:w-40"><SelectValue placeholder="Todos os status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            <SelectItem value="Pendente">Pendente</SelectItem>
            <SelectItem value="Concluído">Concluído</SelectItem>
          </SelectContent>
        </Select>
        <SortFilter
          value={sort}
          onChange={(v) => { setSort(v ?? "dueDate|asc"); setPage(1); syncUrl({ sort: v ?? "dueDate|asc", page: 1 }); }}
          fields={[
            { value: "dueDate", label: "Vencimento" },
            { value: "title", label: "Título" },
          ]}
          triggerLabel="Ordenar"
        />
        <Button onClick={openCreate} className="w-full sm:w-auto sm:ml-auto"><Plus className="h-4 w-4 mr-2" />Novo lembrete</Button>
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 w-full">
            <span className="text-sm text-muted-foreground">{selected.size} {selected.size === 1 ? "selecionado" : "selecionados"}</span>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Limpar seleção</Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmDialog({ type: "complete", open: true })}>Concluir</Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmDialog({ type: "reopen", open: true })}>Reabrir</Button>
            {view === "active" && (
              <>
                <Button size="sm" variant="outline" onClick={() => setConfirmDialog({ type: "archive", open: true })}>Arquivar</Button>
                <Button size="sm" variant="destructive" onClick={() => setConfirmDialog({ type: "delete", open: true })}>Mover para a lixeira</Button>
              </>
            )}
            {view === "archived" && (
              <>
                <Button size="sm" variant="outline" onClick={() => setConfirmDialog({ type: "restore", open: true })}>Restaurar</Button>
                <Button size="sm" variant="destructive" onClick={() => setConfirmDialog({ type: "delete", open: true })}>Mover para a lixeira</Button>
              </>
            )}
          </div>
        )}
      </div>

      <ViewTabs
        label="Visão de lembretes"
        items={[
          {
            value: "active",
            label: "Ativos",
            href: `/reminders?${buildQueryString({ ...initialQuery, view: "active" })}`,
          },
          {
            value: "archived",
            label: "Arquivados",
            href: `/reminders?${buildQueryString({ ...initialQuery, view: "archived" })}`,
          },
        ]}
        current={view}
        className="w-full sm:w-auto mb-2"
      />

      <div
        className="max-h-[420px] overflow-auto border rounded-md [&_[data-slot=table-container]]:overflow-x-visible focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        role="region"
        aria-label="Lista de lembretes"
        tabIndex={0}
      >
        <Table className="min-w-[700px] w-full">
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-10">
                <Checkbox
                  aria-label="Selecionar todos os lembretes desta página"
                  checked={allSelected ? true : someSelected ? "indeterminate" : false}
                  onCheckedChange={toggleAll}
                />
              </TableHead>
              <TableHead>Título</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-16 text-center">Conclusão</TableHead>
              <TableHead className="w-20 text-center">Editar</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paged.map((r) => (
              <TableRow
                key={r.id}
                className="select-none"
                onPointerDown={(e) => onRowPointerDown(e, r.id)}
                onPointerMove={onRowPointerMove}
                onPointerUp={onRowPointerUp}
                onPointerCancel={onRowPointerUp}
                onPointerLeave={onRowPointerUp}
                onContextMenu={(e) => { if (selected.size > 0) e.preventDefault(); }}
              >
                <TableCell onPointerDown={(e) => e.stopPropagation()}>
                  <Checkbox
                    aria-label={`Selecionar lembrete ${r.title}`}
                    checked={selected.has(r.id)}
                    onCheckedChange={() => toggle(r.id)}
                  />
                </TableCell>
                <TableCell className="font-medium" onPointerDown={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    aria-label={`Editar lembrete ${r.title}`}
                    className="rounded-sm text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => openEdit(r)}
                  >
                    {r.title}
                  </button>
                </TableCell>
                <TableCell className="text-muted-foreground">{r.client?.name ?? "Cliente removido"}</TableCell>
                <TableCell><Badge variant="outline" className="font-normal">{typeLabels[r.type] ?? r.type}</Badge></TableCell>
                <TableCell className="tabular-nums">{formatDate(new Date(r.dueDate))}</TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-normal",
                      r.completed
                        ? "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
                        : "bg-amber-500/15 text-amber-600 border-amber-500/30"
                    )}
                  >
                    {r.completed ? "Concluído" : "Pendente"}
                  </Badge>
                </TableCell>
                <TableCell className="text-center" onPointerDown={(e) => e.stopPropagation()}>
                  <Button
                    size="sm"
                    variant={r.completed ? "secondary" : "ghost"}
                    aria-label={r.completed ? `Reabrir lembrete ${r.title}` : `Concluir lembrete ${r.title}`}
                    disabled={busyId === r.id}
                    onClick={() => toggleComplete(r)}
                  >
                    {r.completed ? <RotateCcw className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                  </Button>
                </TableCell>
                <TableCell className="text-center" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="flex justify-center gap-1">
                    <Button size="sm" variant="ghost" aria-label={`Editar lembrete ${r.title}`} onClick={() => openEdit(r)}><Pencil className="h-4 w-4" /></Button>
                    <Button size="sm" variant="ghost" aria-label={`Mover lembrete ${r.title} para a lixeira`} onClick={() => handleDelete(r.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  {reminders.length === 0 ? "Nenhum lembrete cadastrado." : (
                    <div className="flex flex-col items-center gap-2">
                      <span>Nenhum lembrete encontrado.</span>
                      <Button type="button" size="sm" variant="outline" onClick={clearFilters}>Limpar busca e filtros</Button>
                    </div>
                  )}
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

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Editar lembrete" : "Novo lembrete"}</DialogTitle></DialogHeader>
          <form onSubmit={submitForm} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="reminder-title">Título *</Label>
              <Input
                id="reminder-title"
                aria-invalid={!!errors.title}
                aria-describedby={errors.title ? "reminder-title-error" : undefined}
                {...register("title")}
              />
              {errors.title && <p id="reminder-title-error" role="alert" className="text-sm text-destructive">{errors.title.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reminder-message">Mensagem</Label>
              <Textarea id="reminder-message" {...register("message")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reminder-dueDate">Vencimento *</Label>
              <Input
                id="reminder-dueDate"
                type="date"
                aria-invalid={!!errors.dueDate}
                aria-describedby={errors.dueDate ? "reminder-dueDate-error" : undefined}
                {...register("dueDate")}
              />
              {errors.dueDate && <p id="reminder-dueDate-error" role="alert" className="text-sm text-destructive">{errors.dueDate.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reminder-type">Tipo</Label>
              <Select
                value={watch("type")}
                items={types.map((t) => ({ value: t, label: typeLabels[t] ?? t }))}
                onValueChange={(v) => setValue("type", v as ReminderValues["type"])}
              >
                <SelectTrigger id="reminder-type"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {types.map((t) => <SelectItem key={t} value={t}>{typeLabels[t] ?? t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reminder-clientId">Cliente</Label>
              <Select
                value={watch("clientId") ?? ""}
                items={clientList.map((c) => ({ value: c.id, label: c.name }))}
                onValueChange={(v) => setValue("clientId", v ?? "")}
              >
                <SelectTrigger id="reminder-clientId"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {clientList.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setOpen(false); resetForm(); }}>Cancelar</Button>
              <Button type="submit" disabled={loading || isSubmitting}>{loading || isSubmitting ? "Salvando..." : "Salvar lembrete"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDialog.open} onOpenChange={(o) => setConfirmDialog((prev) => ({ ...prev, open: o }))}>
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

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mover lembrete para a lixeira</AlertDialogTitle>
            <AlertDialogDescription>
              O lembrete será movido para a lixeira e poderá ser restaurado lá.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete} disabled={loading}>
              {loading ? "Movendo..." : "Mover para a lixeira"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
