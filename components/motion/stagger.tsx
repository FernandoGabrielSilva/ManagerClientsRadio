"use client";

import React, { useEffect, useRef, useState } from "react";
import { useAnimationConfig } from "./animation-provider";

type StaggerProps = {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  step?: number;
  y?: number;
  once?: boolean;
  as?: "div" | "ul" | "section";
};

export function Stagger({
  children,
  className,
  delay = 0,
  step = 60,
  y = 10,
  once = true,
  as: Tag = "div",
}: StaggerProps) {
  const { canAnimate } = useAnimationConfig();
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!canAnimate) return;
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) io.disconnect();
          } else if (!once) {
            setVisible(false);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [canAnimate, once]);

  const noIO = typeof IntersectionObserver === "undefined";
  const shown = !canAnimate || visible || noIO;
  const items = React.Children.toArray(children);

  return (
    <Tag ref={ref as never} className={className}>
      {items.map((child, i) => {
        const style = canAnimate
          ? {
              opacity: shown ? 1 : 0,
              transform: shown ? "none" : `translateY(${y}px)`,
              transition: `opacity 450ms cubic-bezier(0.22, 1, 0.36, 1) ${delay + i * step}ms, transform 450ms cubic-bezier(0.22, 1, 0.36, 1) ${delay + i * step}ms`,
              willChange: shown ? undefined : ("opacity, transform" as const),
            }
          : undefined;
        return (
          <div key={(child as { key?: React.Key })?.key ?? i} style={style}>
            {child}
          </div>
        );
      })}
    </Tag>
  );
}
