"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

export type ViewTabItem = {
  value: string;
  label: string;
  href: string;
};

/** Abas de visão compartilhadas por Clientes, Contratos e Lembretes. */
export function ViewTabs({
  label,
  items,
  current,
  className,
}: {
  label: string;
  items: ViewTabItem[];
  current: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("flex items-center gap-1 rounded-lg border p-1", className)}>
      {items.map((item) => {
        const active = current === item.value;
        return (
          <Link
            key={item.value}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              active
                ? "bg-primary font-medium text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
