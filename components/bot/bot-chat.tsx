"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  HelpCircle,
  ListChecks,
  Loader2,
  Paperclip,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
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
import { Message, MessageContent } from "@/components/ui/message";
import { MessageScroller } from "@/components/ui/message-scroller";
import { MarkerContent } from "@/components/ui/marker";
import { BackgroundJobStatus } from "@/components/settings/background-job-status";
import { sendBotMessageAction } from "@/app/actions/bot";
import { analyzeImportWorkbookAction, startImportWorkbookJobAction } from "@/app/actions/spreadsheet";
import { BOT_MESSAGE_MAX_CHARS } from "@/lib/bot-limits";
import type { ImportAnalysis, ImportReviewField, ImportReviewItem } from "@/lib/import-analysis";
import type { ImportDecision, SheetMatrices } from "@/lib/spreadsheet";
import { WEEKDAYS, weekdayLabel } from "@/lib/date-utils";
import { parseWorkbookFile } from "@/lib/workbook-client";
import { cn } from "@/lib/utils";

type ChatMessage = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "Resuma minha carteira",
  "Quais clientes estão com o contato atrasado?",
  "Quais contratos vencem em 30 dias?",
  "Quais vídeos preciso enviar esta semana?",
];

const STORAGE_KEY = "raysse-bot-chat-v1";
const TTL_MS = 24 * 60 * 60 * 1000; // 24h
const TYPING_CHARS_PER_TICK = 4;
const TYPING_TICK_MS = 18;

type StoredChat = { messages: ChatMessage[]; savedAt: number };
type TypingState = { index: number; shown: number };

const REVIEW_KIND_LABELS: Record<ImportReviewItem["kind"], string> = {
  client: "Cliente",
  contract: "Contrato",
  event: "Evento",
};

type ReviewGroup = "client" | "contract";

function isReviewGroup(kind: ImportReviewItem["kind"]): kind is ReviewGroup {
  return kind === "client" || kind === "contract";
}

function displayFieldValue(field: ImportReviewField): string {
  if (!field.value) return "—";
  if (field.type === "weekdays") {
    const mask = Number(field.value);
    return mask > 0 ? weekdayLabel(mask) : "—";
  }
  if (field.type !== "date") return field.value;
  const [year, month, day] = field.value.split("-");
  if (!year || !month || !day) return field.value;
  return `${day}/${month}/${year}`;
}

function toggleWeekday(value: string, bit: number, checked: boolean): string {
  const current = Number(value) || 0;
  const next = checked ? current | (1 << bit) : current & ~(1 << bit);
  return String(next);
}

function loadStoredMessages(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredChat;
    if (!parsed || !Array.isArray(parsed.messages) || typeof parsed.savedAt !== "number") return [];
    if (Date.now() - parsed.savedAt > TTL_MS) {
      window.localStorage.removeItem(STORAGE_KEY);
      return [];
    }
    return parsed.messages.filter(
      (m): m is ChatMessage =>
        m != null &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string",
    );
  } catch {
    return [];
  }
}

function saveMessages(messages: ChatMessage[]) {
  if (typeof window === "undefined") return;
  try {
    if (messages.length === 0) {
      window.localStorage.removeItem(STORAGE_KEY);
      return;
    }
    const payload: StoredChat = { messages, savedAt: Date.now() };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="text-sm leading-relaxed [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:mb-2 [&_ul]:ml-4 [&_ul]:list-disc [&_ol]:mb-2 [&_ol]:ml-4 [&_ol]:list-decimal [&_li]:mb-0.5 [&_strong]:font-semibold [&_em]:italic [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] [&_pre]:mb-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:italic [&_h1]:mb-2 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_hr]:my-2 [&_hr]:border-border [&_table]:mb-2 [&_table]:w-full [&_table]:text-xs [&_th]:border [&_th]:border-border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={(url) => (/^(https?:|mailto:)/i.test(url) ? url : "")}
        components={{
          a: ({ ...props }) => <a {...props} target="_blank" rel="noopener noreferrer nofollow ugc" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export function BotChat({
  botName,
  configured,
  variant = "page",
  className,
}: {
  botName: string;
  configured: boolean;
  variant?: "page" | "widget";
  className?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState<TypingState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [importFile, setImportFile] = useState<{ name: string; sheets: SheetMatrices } | null>(null);
  const [analysis, setAnalysis] = useState<ImportAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importJobId, setImportJobId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<Record<string, ImportDecision>>({});
  const [overrides, setOverrides] = useState<Record<string, Record<string, string>>>({});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [groupKind, setGroupKind] = useState<ReviewGroup | null>(null);
  const [groupView, setGroupView] = useState<"review" | "summary">("review");
  const [groupPositions, setGroupPositions] = useState<Record<ReviewGroup, number>>({
    client: 0,
    contract: 0,
  });
  const [importedGroups, setImportedGroups] = useState<Record<ReviewGroup, boolean>>({
    client: false,
    contract: false,
  });
  const [completedGroups, setCompletedGroups] = useState<Record<ReviewGroup, boolean>>({
    client: false,
    contract: false,
  });
  const [eventsImported, setEventsImported] = useState(false);
  const [bulkTarget, setBulkTarget] = useState<ReviewGroup | "all" | null>(null);
  const [activeImport, setActiveImport] = useState<{
    target: ReviewGroup | "all";
    includesEvents: boolean;
  } | null>(null);
  const inputId = useId();
  const isWidget = variant === "widget";
  const messagesRef = useRef(messages);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from localStorage after mount
    setMessages(loadStoredMessages());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveMessages(messages);
  }, [messages, hydrated]);

  useEffect(() => {
    if (!typing) return;
    const msg = messagesRef.current[typing.index];
    if (!msg) {
      setTyping(null);
      return;
    }
    if (typing.shown >= msg.content.length) {
      setTyping(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setTyping((prev) => {
        if (!prev) return prev;
        const current = messagesRef.current[prev.index];
        if (!current) return null;
        const nextShown = Math.min(current.content.length, prev.shown + TYPING_CHARS_PER_TICK);
        if (nextShown >= current.content.length) return null;
        return { ...prev, shown: nextShown };
      });
    }, TYPING_TICK_MS);
    return () => window.clearTimeout(timer);
  }, [typing, messages]);

  const isBusy = sending || typing !== null;
  const overLimit = input.length > BOT_MESSAGE_MAX_CHARS;
  const showCount = input.length > BOT_MESSAGE_MAX_CHARS * 0.8;

  const reviewItems = analysis?.items ?? [];
  const groupItems: Record<ReviewGroup, ImportReviewItem[]> = {
    client: reviewItems.filter((item) => item.kind === "client"),
    contract: reviewItems.filter((item) => item.kind === "contract"),
  };
  const currentGroupItems = groupKind ? groupItems[groupKind] : [];
  const currentPosition = groupKind ? groupPositions[groupKind] : 0;
  const currentItem =
    groupKind && groupView === "review"
      ? currentGroupItems[currentPosition] ?? null
      : null;
  const currentFields = currentItem
    ? currentItem.fields.map((field) => {
        const override = overrides[currentItem.id]?.[field.key];
        return override !== undefined ? { ...field, value: override } : field;
      })
    : [];
  const summaryFields = currentFields.filter((field) => field.summary);
  const pendingItems = reviewItems.filter(
    (item) => !(isReviewGroup(item.kind) && importedGroups[item.kind]),
  );
  const importCount = pendingItems.filter(
    (item) => (decisions[item.id] ?? "import") === "import",
  ).length;
  const skipCount = pendingItems.filter((item) => decisions[item.id] === "skip").length;
  const unknownCount = pendingItems.filter(
    (item) => decisions[item.id] === "unknown",
  ).length;
  const eventsPending = analysis && !eventsImported ? analysis.counts.events : 0;
  const nothingToImport = importCount === 0 && eventsPending === 0;
  const isJobRunning = importJobId !== null;
  const bothGroupsCompleted =
    (groupItems.client.length === 0 || completedGroups.client) &&
    (groupItems.contract.length === 0 || completedGroups.contract);

  function statusFor(item: ImportReviewItem): {
    label: string;
    variant: "default" | "secondary" | "outline" | "destructive";
  } {
    if (isReviewGroup(item.kind) && importedGroups[item.kind]) {
      return { label: "Importado", variant: "default" };
    }
    if (overrides[item.id]) return { label: "Corrigido", variant: "secondary" };
    switch (decisions[item.id]) {
      case "skip":
        return { label: "Não importar", variant: "destructive" };
      case "unknown":
        return { label: "Sem decisão", variant: "outline" };
      case "import":
        return { label: "Importar", variant: "secondary" };
      default:
        return { label: "Aguardando", variant: "outline" };
    }
  }

  function resetReview() {
    setDecisions({});
    setOverrides({});
    setEditing(false);
    setDraft({});
    setGroupKind(null);
    setGroupView("review");
    setGroupPositions({ client: 0, contract: 0 });
    setImportedGroups({ client: false, contract: false });
    setCompletedGroups({ client: false, contract: false });
    setEventsImported(false);
    setBulkTarget(null);
    setActiveImport(null);
  }

  function decide(decision: ImportDecision) {
    if (!currentItem || !groupKind) return;
    setDecisions((prev) => ({ ...prev, [currentItem.id]: decision }));
    setEditing(false);
    setDraft({});
    const next = currentPosition + 1;
    if (next >= currentGroupItems.length) {
      setGroupView("summary");
    } else {
      setGroupPositions((prev) => ({ ...prev, [groupKind]: next }));
    }
  }

  function goBack() {
    if (!groupKind) return;
    setEditing(false);
    setDraft({});
    if (groupView === "summary") {
      setGroupView("review");
      setGroupPositions((prev) => ({
        ...prev,
        [groupKind]: Math.max(0, currentGroupItems.length - 1),
      }));
      return;
    }
    setGroupPositions((prev) => ({
      ...prev,
      [groupKind]: Math.max(0, prev[groupKind] - 1),
    }));
  }

  function startGroupReview(kind: ReviewGroup) {
    if (importedGroups[kind] || isJobRunning) return;
    const items = groupItems[kind];
    const firstPending = items.findIndex((item) => decisions[item.id] === undefined);
    setGroupKind(kind);
    setGroupView("review");
    setGroupPositions((prev) => ({
      ...prev,
      [kind]: firstPending === -1 ? 0 : firstPending,
    }));
    setEditing(false);
    setDraft({});
  }

  function editItem(kind: ReviewGroup, index: number) {
    if (importedGroups[kind] || isJobRunning) return;
    const item = groupItems[kind][index];
    if (!item) return;
    setGroupKind(kind);
    setGroupView("review");
    setGroupPositions((prev) => ({ ...prev, [kind]: index }));
    setDraft(
      Object.fromEntries(
        item.fields.map((field) => [
          field.key,
          overrides[item.id]?.[field.key] ?? field.value,
        ]),
      ),
    );
    setEditing(true);
  }

  function completeGroup() {
    if (!groupKind) return;
    setCompletedGroups((prev) => ({ ...prev, [groupKind]: true }));
    setGroupKind(null);
    setGroupView("review");
    setEditing(false);
    setDraft({});
  }

  function continueAfterGroup() {
    if (!groupKind) return;
    const finished = groupKind;
    setCompletedGroups((prev) => ({ ...prev, [finished]: true }));
    setEditing(false);
    setDraft({});
    const nextKind: ReviewGroup | null =
      finished === "client" &&
      groupItems.contract.length > 0 &&
      !completedGroups.contract &&
      !importedGroups.contract
        ? "contract"
        : null;
    if (!nextKind) {
      setGroupKind(null);
      setGroupView("review");
      return;
    }
    const firstPending = groupItems[nextKind].findIndex(
      (item) => decisions[item.id] === undefined,
    );
    setGroupKind(nextKind);
    setGroupView("review");
    setGroupPositions((prev) => ({
      ...prev,
      [nextKind]: firstPending === -1 ? 0 : firstPending,
    }));
  }

  function startEditing() {
    if (!currentItem) return;
    setDraft(Object.fromEntries(currentFields.map((field) => [field.key, field.value])));
    setEditing(true);
  }

  function saveEdit() {
    if (!currentItem) return;
    setOverrides((prev) => ({
      ...prev,
      [currentItem.id]: { ...prev[currentItem.id], ...draft },
    }));
    setEditing(false);
    setDraft({});
  }

  function undoOverride() {
    if (!currentItem) return;
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[currentItem.id];
      return next;
    });
    setEditing(false);
    setDraft({});
  }

  function renderGroupList(kind: ReviewGroup, showActions = true) {
    const items = groupItems[kind];
    if (items.length === 0) return null;
    const label = kind === "client" ? "Clientes" : "Contratos";
    return (
      <div className="overflow-hidden rounded-md border border-border bg-background">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-2 py-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={kind === "client" ? "secondary" : "outline"}>{label}</Badge>
            <span className="text-xs text-muted-foreground">{items.length} item(ns)</span>
            {importedGroups[kind] && <Badge variant="default">Importado</Badge>}
          </div>
          {showActions && (
            <div className="flex flex-wrap gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() => startGroupReview(kind)}
                disabled={isJobRunning || importedGroups[kind]}
              >
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                Revisar
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 px-2 text-xs"
                onClick={() => setBulkTarget(kind)}
                disabled={isJobRunning || importedGroups[kind]}
              >
                Importar todos
              </Button>
            </div>
          )}
        </div>
        <ul className="max-h-60 divide-y divide-border overflow-y-auto">
          {items.map((item, index) => {
            const status = statusFor(item);
            return (
              <li key={item.id} className="flex items-center justify-between gap-2 px-2 py-1.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium" title={item.title}>
                    {item.title}
                  </p>
                  {item.subtitle && (
                    <p className="truncate text-[0.7rem] text-muted-foreground">
                      {item.subtitle}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Badge variant={status.variant}>{status.label}</Badge>
                  {showActions && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => editItem(kind, index)}
                      disabled={isJobRunning || importedGroups[kind]}
                      aria-label={`Corrigir ${item.title}`}
                      title="Corrigir dados"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || isBusy || !configured) return;
    if (content.length > BOT_MESSAGE_MAX_CHARS) {
      setError(
        `Mensagem muito longa. O limite é de ${BOT_MESSAGE_MAX_CHARS.toLocaleString("pt-BR")} caracteres.`,
      );
      return;
    }
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    setInput("");
    setError(null);
    setSending(true);
    try {
      const result = await sendBotMessageAction({ messages: next });
      if (result?.error) {
        setError(result.error);
      } else if (result?.reply) {
        const withReply = [...next, { role: "assistant" as const, content: result.reply }];
        setMessages(withReply);
        setTyping({ index: withReply.length - 1, shown: 0 });
      }
    } catch {
      setError("Não foi possível enviar sua mensagem. Tente novamente.");
    } finally {
      setSending(false);
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setImportError(null);
    setAnalysis(null);
    setImportFile(null);
    setImportJobId(null);
    setAnalyzing(true);
    try {
      const sheets = await parseWorkbookFile(file);
      const result = await analyzeImportWorkbookAction(sheets);
      if ("error" in result) {
        setImportError(result.error);
        return;
      }
      setImportFile({ name: file.name, sheets });
      setAnalysis(result);
      resetReview();
      const reviewText = result.items.length
        ? " Os eventos são importados automaticamente. Vou mostrar clientes e contratos separados: revise item por item ou importe cada grupo de uma vez."
        : " Os eventos são importados automaticamente; não há clientes ou contratos para revisar.";
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Li a planilha **${file.name}**. Encontrei ${result.counts.clients} cliente(s), ${result.counts.contracts} contrato(s) e ${result.counts.events} evento(s).${reviewText}`,
        },
      ]);
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Não foi possível ler a planilha.",
      );
    } finally {
      setAnalyzing(false);
    }
  }

  function cancelImport() {
    setImportFile(null);
    setAnalysis(null);
    setImportJobId(null);
    setImportError(null);
    resetReview();
  }

  async function runImport(target: ReviewGroup | "all", bulk: boolean) {
    if (!importFile || !analysis || importing || isJobRunning) return;
    setImporting(true);
    setImportError(null);
    try {
      const payload: Record<string, ImportDecision> = {};
      let included = 0;
      for (const item of analysis.items) {
        if (!isReviewGroup(item.kind)) continue;
        if (importedGroups[item.kind]) {
          payload[item.id] = "skip";
          continue;
        }
        if (target !== "all" && item.kind !== target) {
          payload[item.id] = "skip";
          continue;
        }
        const decision = bulk ? "import" : decisions[item.id] ?? "import";
        payload[item.id] = decision;
        if (decision === "import") included += 1;
      }
      const includesEvents = !eventsImported && analysis.counts.events > 0;
      if (!includesEvents && analysis.counts.events > 0) {
        for (let index = 0; index < analysis.counts.events; index += 1) {
          payload[`event:${index}`] = "skip";
        }
      }
      if (included === 0 && !includesEvents) {
        setImportError("Não há registros para importar com as opções atuais.");
        return;
      }

      const result = await startImportWorkbookJobAction(importFile.sheets, {
        defaultMonths: 12,
        decisions: payload,
        overrides,
      });
      if (!result?.jobId) {
        setImportError("Não foi possível iniciar a importação.");
        return;
      }

      if (bulk) {
        setDecisions((prev) => {
          const next = { ...prev };
          for (const item of analysis.items) {
            if (!isReviewGroup(item.kind)) continue;
            if (importedGroups[item.kind]) continue;
            if (target !== "all" && item.kind !== target) continue;
            next[item.id] = "import";
          }
          return next;
        });
      }

      setBulkTarget(null);
      setActiveImport({ target, includesEvents });
      setImportJobId(result.jobId);

      const groupText =
        target === "all"
          ? "todos os clientes e contratos"
          : target === "client"
            ? "todos os clientes"
            : "todos os contratos";
      const waitingText =
        target === "all" ? "" : " O outro grupo continua disponível para revisão.";
      const eventsText = includesEvents
        ? ` e ${analysis.counts.events} evento(s)`
        : "";
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Planilha **${importFile.name}** recebida. Importando ${groupText}${eventsText}.${waitingText} Acompanhe o progresso abaixo.`,
        },
      ]);
    } catch (error) {
      setImportError(
        error instanceof Error ? error.message : "Não foi possível iniciar a importação.",
      );
    } finally {
      setImporting(false);
    }
  }

  function handleImportDone(job: {
    status: string;
    message: string | null;
    error: string | null;
  }) {
    const finished = activeImport;
    setImportJobId(null);
    setActiveImport(null);
    if (job.status === "completed") {
      if (finished) {
        setImportedGroups((prev) =>
          finished.target === "all"
            ? { client: true, contract: true }
            : { ...prev, [finished.target]: true },
        );
        setCompletedGroups((prev) =>
          finished.target === "all"
            ? { client: true, contract: true }
            : { ...prev, [finished.target]: true },
        );
        if (finished.includesEvents) setEventsImported(true);
      }
      setGroupKind(null);
      setGroupView("review");
      setEditing(false);
      setDraft({});

      // Build summary message based on which groups were imported
      const clientImported = importedGroups.client;
      const contractImported = importedGroups.contract;

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: renderImportSummary(clientImported, contractImported, finished?.message),
        },
      ]);
    } else if (job.status === "failed") {
      setError(job.error ?? "A importação falhou.");
    }
  }


  function renderImportSummary(
    clientImported: boolean,
    contractImported: boolean,
    jobMessage?: string | null,
  ): string {
    const clientCount = importedGroups.client ? analysis?.counts.clients ?? 0 : 0;
    const contractCount = importedGroups.contract
      ? analysis?.counts.contracts ?? 0
      : 0;
    const eventsCount = eventsImported ? analysis?.counts.events ?? 0 : 0;

    // Build simple summary
    let summary = "Importação concluída";
    let details = "";
    if (clientCount > 0) details += `${clientCount} cliente(s)`;
    if (contractCount > 0) details += details ? ", " + `${contractCount} contrato(s)` : `${contractCount} contrato(s)`;
    if (eventsCount > 0) details += details ? " e " + `${eventsCount} evento(s)` : `${eventsCount} evento(s)`;

    if (details) summary += ". " + details;

    // Build option text
    let options = "";
    if (clientCount > 0 && contractImported) {
      options = " ver lista de clientes, ver lista de contratos";
    }
    if (clientCount > 0 && !contractImported) {
      options = " continuar com contratos, voltar para editar clientes";
    }
    if (contractCount > 0 && clientImported) {
      options = " voltar para editar contratos";
    }

    if (options) summary += options;

    if (jobMessage) summary += ` ${jobMessage}`;

    return `${summary}.`;
  }

  function clearChat() {
    setMessages([]);
    setTyping(null);
    setError(null);
    setImportFile(null);
    setAnalysis(null);
    setImportJobId(null);
    setImportError(null);
    resetReview();
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
  }

  return (
    <div className={cn("flex min-h-0 flex-col", isWidget ? "h-full" : "h-[32rem]", className)}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={handleFileChange}
      />
      <div className="flex items-center justify-end px-1 pb-1">
        {messages.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearChat}
            className="h-7 px-2 text-xs text-muted-foreground"
            aria-label="Limpar conversa"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Limpar
          </Button>
        )}
      </div>

      <MessageScroller
        scrollTo={`${messages.length}-${sending}-${typing?.shown ?? "done"}-${error ?? ""}-${analyzing}-${analysis ? `review-${groupKind ?? "overview"}-${groupView}-${groupPositions.client}-${groupPositions.contract}-${editing ? "edit" : "view"}-${Object.keys(decisions).length}` : ""}-${importJobId ?? ""}`}
        className="space-y-3 px-1 py-2 scroll-smooth"
        aria-live="polite"
        aria-label={`Conversa com ${botName}`}
        role="log"
      >
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                {botName}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Pergunte sobre clientes, contratos e lembretes ou anexe uma planilha para eu
                organizar os dados no lugar certo antes de importar.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.slice(0, isWidget ? 2 : 4).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => send(suggestion)}
                  disabled={!configured || isBusy}
                  className="rounded-full border border-border bg-background px-3 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => {
          const isTypingThis = typing?.index === index;
          const displayedContent =
            isTypingThis ? message.content.slice(0, typing.shown) : message.content;
          return (
            <Message key={`${message.role}-${index}`} align={message.role === "user" ? "end" : "start"}>
              <MessageContent
                className={cn(
                  "w-fit max-w-[85%] rounded-lg px-3 py-2",
                  message.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-card-foreground",
                )}
              >
                {message.role === "assistant" ? (
                  <MarkdownContent content={displayedContent} />
                ) : (
                  <p className="whitespace-pre-wrap break-words text-sm">{message.content}</p>
                )}
              </MessageContent>
            </Message>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-sm">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
            <MarkerContent className="shimmer">{botName} está digitando...</MarkerContent>
          </div>
        )}

        {analyzing && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Lendo a planilha e identificando os registros...
          </div>
        )}

        {importFile && analysis && (
          <div className="space-y-3 rounded-lg border border-border bg-card p-3 text-card-foreground">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="break-all">{importFile.name}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={cancelImport}
                aria-label="Cancelar revisão da planilha"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {([
                ["Clientes", analysis.counts.clients],
                ["Contratos", analysis.counts.contracts],
                ["Eventos (auto)", analysis.counts.events],
              ] as const).map(([label, value]) => (
                <div key={label} className="rounded-md border border-border bg-muted/40 px-2 py-1.5 text-center">
                  <p className="text-base font-semibold">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              ))}
            </div>

            {analysis.sheets.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Abas reconhecidas: {analysis.sheets.join(", ")}.
              </p>
            )}

            {analysis.warnings.length > 0 && (
              <ul className="space-y-1">
                {analysis.warnings.map((warning, index) => (
                  <li
                    key={`${index}-${warning}`}
                    className="flex items-start gap-1.5 text-xs text-muted-foreground"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{warning}</span>
                  </li>
                ))}
              </ul>
            )}

            {groupKind === null ? (
              <div className="space-y-3">
                <div className="rounded-md border border-border bg-muted/30 p-2">
                  <p className="text-xs font-medium">Importar de uma vez</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Os eventos entram automaticamente. Escolha um grupo para importar sem
                    revisar ou revise item por item.
                  </p>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setBulkTarget("client")}
                      disabled={
                        importing ||
                        analyzing ||
                        isJobRunning ||
                        groupItems.client.length === 0 ||
                        importedGroups.client
                      }
                      className="w-full sm:w-auto"
                    >
                      <ListChecks className="h-4 w-4" aria-hidden="true" />
                      Todos os clientes ({groupItems.client.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setBulkTarget("contract")}
                      disabled={
                        importing ||
                        analyzing ||
                        isJobRunning ||
                        groupItems.contract.length === 0 ||
                        importedGroups.contract
                      }
                      className="w-full sm:w-auto"
                    >
                      <ListChecks className="h-4 w-4" aria-hidden="true" />
                      Todos os contratos ({groupItems.contract.length})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setBulkTarget("all")}
                      disabled={
                        importing ||
                        analyzing ||
                        isJobRunning ||
                        (groupItems.client.length === 0 &&
                          groupItems.contract.length === 0 &&
                          eventsPending === 0)
                      }
                      className="w-full sm:w-auto"
                    >
                      <ListChecks className="h-4 w-4" aria-hidden="true" />
                      Importar tudo de uma vez
                    </Button>
                  </div>
                </div>

                {renderGroupList("client")}
                {renderGroupList("contract")}

                <div className="space-y-2 rounded-md border border-border bg-background p-3">
                  <p className="text-sm font-medium">
                    {bothGroupsCompleted ? "Confira a lista completa" : "Resumo da revisão"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {importCount} cliente(s)/contrato(s) para importar, {skipCount} fora da
                    importação e {unknownCount} sem decisão. {eventsPending} evento(s) entram
                    automaticamente.
                    {unknownCount > 0 ? " Itens sem decisão não serão importados." : ""}
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="button"
                      onClick={() => void runImport("all", false)}
                      disabled={importing || isJobRunning || nothingToImport}
                      className="w-full sm:w-auto"
                    >
                      {importing && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      {importing ? "Importando..." : "Importar agora"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={cancelImport}
                      disabled={importing || isJobRunning}
                      className="w-full sm:w-auto"
                    >
                      Fechar revisão
                    </Button>
                  </div>
                {bothGroupsCompleted && (
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-primary">
                      Importação concluída
                    </p>
                    <p className="text-xs text-muted-foreground mb-2">
                      {importedGroups.client
                        ? `${analysis?.counts.clients ?? 0} cliente(s) importado(s)`
                        : ""}
                      {importedGroups.contract
                        ? `. ${analysis.counts.contracts} contrato(s) importado(s)`
                        : ""}
                      {eventsImported && analysis?.counts.events > 0
                        ? `. ${analysis.counts.events} evento(s) importado(s) automaticamente`
                        : ""}
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        type="button"
                        onClick={() => {
                          setImportedGroups({ client: false, contract: false });
                          setCompletedGroups({ client: false, contract: false });
                          setEventsImported(false);
                          setGroupKind(null);
                          setGroupView("review");
                          setEditing(false);
                          setDraft({});
                          setMessages([]);
                        }}
                        variant="ghost"
                        className="w-full sm:w-auto"
                      >
                        Nova importação
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={clearChat}
                        className="w-full sm:w-auto"
                      >
                        Fechar conversa
                      </Button>
                    </div>
                  </div>
                )}
                  {nothingToImport && (
                    <p className="text-xs text-destructive">
                      Nada pendente para importar. Use “Fechar revisão” para encerrar.
                    </p>
                  )}
                </div>
              </div>
            ) : groupView === "review" && currentItem ? (
              <div className="space-y-3 rounded-md border border-border bg-background p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={groupKind === "client" ? "secondary" : "outline"}>
                      {REVIEW_KIND_LABELS[currentItem.kind]}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {groupKind === "client" ? "Cliente" : "Contrato"} {currentPosition + 1} de{" "}
                      {currentGroupItems.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {decisions[currentItem.id] === "import"
                        ? "Marcado para importar"
                        : decisions[currentItem.id] === "skip"
                          ? "Marcado para não importar"
                          : decisions[currentItem.id] === "unknown"
                            ? "Sem decisão (não sei)"
                            : "Aguardando sua decisão"}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() => {
                        setGroupKind(null);
                        setGroupView("review");
                        setEditing(false);
                        setDraft({});
                      }}
                      disabled={isJobRunning}
                    >
                      Ver lista
                    </Button>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <p className="break-words text-sm font-medium">{currentItem.title}</p>
                  {currentItem.subtitle && (
                    <p className="break-words text-xs text-muted-foreground">
                      {currentItem.subtitle}
                    </p>
                  )}
                </div>

                {currentItem.issues.length > 0 && (
                  <ul className="space-y-1">
                    {currentItem.issues.map((issue) => (
                      <li
                        key={issue.id}
                        className={cn(
                          "flex items-start gap-1.5 text-xs",
                          issue.severity === "error"
                            ? "text-destructive"
                            : "text-muted-foreground",
                        )}
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{issue.label}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {editing ? (
                  <div className="space-y-3">
                    {Array.from(
                      new Set(currentFields.map((field) => field.section ?? "")),
                    ).map((section) => (
                      <fieldset
                        key={section || "geral"}
                        className="space-y-2 rounded-md border border-border p-2"
                      >
                        {section && (
                          <legend className="px-1 text-[0.7rem] font-medium uppercase tracking-wide text-muted-foreground">
                            {section}
                          </legend>
                        )}
                        {currentFields
                          .filter((field) => (field.section ?? "") === section)
                          .map((field) => {
                            const fieldId = `${inputId}-${currentItem.id}-${field.key}`;
                            const value = draft[field.key] ?? field.value;
                            return (
                              <div key={field.key} className="space-y-1">
                                <Label htmlFor={fieldId} className="text-xs">
                                  {field.label}
                                </Label>
                                {field.type === "textarea" ? (
                                  <Textarea
                                    id={fieldId}
                                    value={value}
                                    onChange={(event) =>
                                      setDraft((prev) => ({
                                        ...prev,
                                        [field.key]: event.target.value,
                                      }))
                                    }
                                    rows={3}
                                    className="text-sm"
                                  />
                                ) : field.type === "select" ? (
                                  <Select
                                    value={value}
                                    items={field.options ?? []}
                                    onValueChange={(next: string | null) =>
                                      setDraft((prev) => ({
                                        ...prev,
                                        [field.key]: next ?? "",
                                      }))
                                    }
                                  >
                                    <SelectTrigger
                                      id={fieldId}
                                      size="sm"
                                      className="w-full"
                                    >
                                      <SelectValue placeholder="Selecione" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {(field.options ?? []).map((option) => (
                                        <SelectItem
                                          key={option.value}
                                          value={option.value}
                                        >
                                          {option.label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                ) : field.type === "weekdays" ? (
                                  <div
                                    id={fieldId}
                                    className="flex flex-wrap gap-x-3 gap-y-1.5 rounded-md border border-border p-2"
                                    role="group"
                                    aria-label={field.label}
                                  >
                                    {WEEKDAYS.map((day, bit) => {
                                      const mask = Number(value) || 0;
                                      const checked = (mask & (1 << bit)) !== 0;
                                      return (
                                        <label
                                          key={day}
                                          className="flex items-center gap-1.5 text-xs"
                                        >
                                          <Checkbox
                                            checked={checked}
                                            onCheckedChange={(next) =>
                                              setDraft((prev) => ({
                                                ...prev,
                                                [field.key]: toggleWeekday(
                                                  value,
                                                  bit,
                                                  next === true,
                                                ),
                                              }))
                                            }
                                          />
                                          {day}
                                        </label>
                                      );
                                    })}
                                    <p className="w-full text-xs text-muted-foreground">
                                      Selecionados: {weekdayLabel(Number(value) || 0)}
                                    </p>
                                  </div>
                                ) : (
                                  <Input
                                    id={fieldId}
                                    type={
                                      field.type === "date"
                                        ? "date"
                                        : field.type === "number"
                                          ? "number"
                                          : "text"
                                    }
                                    step={field.type === "number" ? "0.01" : undefined}
                                    value={value}
                                    onChange={(event) =>
                                      setDraft((prev) => ({
                                        ...prev,
                                        [field.key]: event.target.value,
                                      }))
                                    }
                                    className="h-8 text-sm"
                                  />
                                )}
                              </div>
                            );
                          })}
                      </fieldset>
                    ))}
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        type="button"
                        size="sm"
                        onClick={saveEdit}
                        className="w-full sm:w-auto"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        Salvar correção
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditing(false);
                          setDraft({});
                        }}
                        className="w-full sm:w-auto"
                      >
                        Cancelar edição
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <dl className="grid gap-2 sm:grid-cols-2">
                      {summaryFields.map((field) => (
                        <div
                          key={field.key}
                          className="rounded-md border border-border bg-muted/30 px-2 py-1"
                        >
                          <dt className="text-[0.7rem] uppercase tracking-wide text-muted-foreground">
                            {field.label}
                          </dt>
                          <dd
                            className={cn(
                              "truncate text-sm",
                              !field.value && "text-muted-foreground",
                            )}
                            title={displayFieldValue(field)}
                          >
                            {displayFieldValue(field)}
                          </dd>
                        </div>
                      ))}
                    </dl>

                    {overrides[currentItem.id] && (
                      <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
                        <span>Correção aplicada neste item.</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          onClick={undoOverride}
                        >
                          Desfazer
                        </Button>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => decide("import")}
                        variant={decisions[currentItem.id] === "import" ? "default" : "outline"}
                        className="w-full sm:w-auto"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        Importar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => decide("skip")}
                        variant={decisions[currentItem.id] === "skip" ? "default" : "outline"}
                        className="w-full sm:w-auto"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        Não importar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => decide("unknown")}
                        variant={decisions[currentItem.id] === "unknown" ? "default" : "outline"}
                        className="w-full sm:w-auto"
                      >
                        <HelpCircle className="h-4 w-4" aria-hidden="true" />
                        Não sei
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={startEditing}
                        className="w-full sm:w-auto"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        Corrigir dados
                      </Button>
                      {currentPosition > 0 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={goBack}
                          className="w-full sm:w-auto"
                        >
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                          Voltar
                        </Button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-3 rounded-md border border-border bg-background p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={groupKind === "client" ? "secondary" : "outline"}>
                      {groupKind === "client" ? "Clientes" : "Contratos"}
                    </Badge>
                    <p className="text-sm font-medium">
                      Revisão de {groupKind === "client" ? "clientes" : "contratos"} concluída
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {currentGroupItems.length} item(ns)
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Confira a lista completa. Se algo estiver errado, volte e edite antes de
                  continuar.
                </p>
                {renderGroupList(groupKind, false)}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    size="sm"
                    onClick={continueAfterGroup}
                    className="w-full sm:w-auto"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    {groupKind === "client" &&
                    groupItems.contract.length > 0 &&
                    !completedGroups.contract &&
                    !importedGroups.contract
                      ? "Continuar para contratos"
                      : "Ver resumo geral"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={goBack}
                    className="w-full sm:w-auto"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Voltar e editar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={completeGroup}
                    className="w-full sm:w-auto"
                  >
                    Concluir {groupKind === "client" ? "clientes" : "contratos"}
                  </Button>
                </div>
              </div>
            )}

            <AlertDialog
              open={bulkTarget !== null}
              onOpenChange={(open) => {
                if (!open) setBulkTarget(null);
              }}
            >
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {bulkTarget === "client"
                      ? "Importar todos os clientes?"
                      : bulkTarget === "contract"
                        ? "Importar todos os contratos?"
                        : "Importar tudo de uma vez?"}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {bulkTarget === "client"
                      ? `Vou importar ${groupItems.client.length} cliente(s) sem passar pela revisão item por item.`
                      : bulkTarget === "contract"
                        ? `Vou importar ${groupItems.contract.length} contrato(s) sem passar pela revisão item por item.`
                        : `Vou importar ${groupItems.client.length} cliente(s) e ${groupItems.contract.length} contrato(s) sem passar pela revisão item por item.`}
                    {analysis.counts.events > 0 && !eventsImported
                      ? " Os eventos entram automaticamente."
                      : ""}{" "}
                    {bulkTarget !== "all"
                      ? " O outro grupo continua disponível para revisão."
                      : ""}{" "}
                    Você poderá conferir e ajustar os dados depois nas telas de clientes e contratos.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={importing}>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      const target = bulkTarget;
                      if (target) void runImport(target, true);
                    }}
                    disabled={importing || isJobRunning}
                  >
                    {importing && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    Importar
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}

        {importJobId && (
          <div className="space-y-2 rounded-lg border border-border bg-card p-3" key={importJobId}>
            <p className="text-sm font-medium">Importando planilha</p>
            <BackgroundJobStatus jobId={importJobId} onDone={handleImportDone} />
          </div>
        )}

        {importError && (
          <p role="alert" className="text-sm text-destructive">
            {importError}
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </MessageScroller>

      {!configured && (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          Para ativar a IA, defina <code className="font-mono">AI_API_KEY</code> no ambiente
          (opcionalmente <code className="font-mono">AI_BASE_URL</code> e{" "}
          <code className="font-mono">AI_MODEL</code>) e reinicie o servidor.
        </p>
      )}

      <form
        className="mt-2 flex items-end gap-2 border-t border-border pt-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send(input);
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Mensagem para {botName}
        </label>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => fileInputRef.current?.click()}
          disabled={!configured || isBusy || analyzing || importing}
          aria-label="Anexar planilha"
          title="Anexar planilha"
        >
          {analyzing ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Paperclip className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
        <div className="min-w-0 flex-1">
          <Textarea
            id={inputId}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(input);
              }
            }}
            rows={1}
            placeholder={configured ? "Escreva sua pergunta..." : "IA não configurada"}
            disabled={!configured || isBusy}
            aria-describedby={showCount ? `${inputId}-count` : undefined}
            className="w-full min-h-11 max-h-32 resize-none bg-background"
          />
          {showCount && (
            <p
              id={`${inputId}-count`}
              className={cn(
                "mt-1 text-right text-xs",
                overLimit ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {input.length.toLocaleString("pt-BR")} /{" "}
              {BOT_MESSAGE_MAX_CHARS.toLocaleString("pt-BR")} caracteres
            </p>
          )}
        </div>
        <Button
          type="submit"
          size="icon"
          disabled={!configured || isBusy || !input.trim() || overLimit}
          aria-label="Enviar mensagem"
        >
          {isBusy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
      </form>
    </div>
  );
}
