"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bot, ChevronDown, Maximize2 } from "lucide-react";
import { BotChat } from "@/components/bot/bot-chat";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function BotWidget({ botName, configured }: { botName: string; configured: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const sectionRef = useRef<HTMLElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      sectionRef.current?.querySelector("textarea")?.focus();
    } else if (wasOpen.current) {
      fabRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  // A página dedicada já mostra o chat; evita dois chats na mesma tela.
  if (pathname === "/assistant") return null;

  return (
    <>
      <Button
        ref={fabRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Abrir ${botName}`}
        className={cn(
          "fixed bottom-5 right-5 z-40 h-14 w-14 rounded-full shadow-lg",
          open && "hidden",
        )}
      >
        <Bot className="h-6 w-6" aria-hidden="true" />
      </Button>

      {/* Mantido montado quando minimizado para preservar a conversa. */}
      <section
        ref={sectionRef}
        aria-label={botName}
        aria-hidden={!open}
        className={cn(
          "fixed bottom-4 right-4 z-50 flex h-[min(34rem,calc(100dvh-2rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl",
          !open && "hidden",
        )}
      >
        <header className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{botName}</p>
              <p className="truncate text-xs text-muted-foreground">Assistente da sua carteira</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Link
              href="/assistant"
              aria-label={`Abrir ${botName} em tela cheia`}
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
            >
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setOpen(false)}
              aria-label={`Minimizar ${botName}`}
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <BotChat botName={botName} configured={configured} variant="widget" />
        </div>
      </section>
    </>
  );
}
