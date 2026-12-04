"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowUp, Loader2, Sparkles, Trash2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Message, MessageContent } from "@/components/ui/message";
import { MessageScroller } from "@/components/ui/message-scroller";
import { MarkerContent } from "@/components/ui/marker";
import { sendBotMessageAction } from "@/app/actions/bot";
import { BOT_MESSAGE_MAX_CHARS } from "@/lib/bot-limits";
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
  const inputId = useId();
  const isWidget = variant === "widget";
  const messagesRef = useRef(messages);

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

  function clearChat() {
    setMessages([]);
    setTyping(null);
    setError(null);
    if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
  }

  return (
    <div className={cn("flex min-h-0 flex-col", isWidget ? "h-full" : "h-[32rem]", className)}>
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
        scrollTo={`${messages.length}-${sending}-${typing?.shown ?? "done"}-${error ?? ""}`}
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
                Pergunte sobre clientes, contratos e lembretes. Eu consulto seus dados somente para
                leitura e respondo por aqui.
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
