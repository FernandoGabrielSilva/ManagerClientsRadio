"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowUp, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { sendBotMessageAction } from "@/app/actions/bot";
import { cn } from "@/lib/utils";

type ChatMessage = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "Resuma minha carteira",
  "Quais clientes estão com o contato atrasado?",
  "Quais contratos vencem em 30 dias?",
  "Quais vídeos preciso enviar esta semana?",
];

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
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const isWidget = variant === "widget";

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, sending, error]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || sending || !configured) return;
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
        setMessages([...next, { role: "assistant", content: result.reply }]);
      }
    } catch {
      setError("Não foi possível enviar sua mensagem. Tente novamente.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={cn("flex min-h-0 flex-col", isWidget ? "h-full" : "h-[32rem]", className)}>
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto space-y-3 px-1 py-2"
        aria-live="polite"
        aria-label={`Conversa com ${botName}`}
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
                  disabled={!configured || sending}
                  className="rounded-full border border-border bg-background px-3 py-1.5 text-left text-xs text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm",
                message.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-card-foreground",
              )}
            >
              {message.content}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            {botName} está digitando...
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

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
          disabled={!configured || sending}
          className="min-h-11 max-h-32 resize-none bg-background"
        />
        <Button
          type="submit"
          size="icon"
          disabled={!configured || sending || !input.trim()}
          aria-label="Enviar mensagem"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
      </form>
    </div>
  );
}
