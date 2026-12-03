"use client";

import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { useEffect } from "react";
import { applyThemeColor, THEME_PRESETS } from "@/lib/color-utils";
import { AnimationProvider } from "@/components/motion/animation-provider";

function ThemeSync({ themeColor, themeMode }: { themeColor?: string; themeMode?: string }) {
  const { setTheme, resolvedTheme } = useTheme();

  useEffect(() => {
    const mode = !themeMode || themeMode === "system" ? "dark" : themeMode;
    setTheme(mode);
  }, [setTheme, themeMode]);

  useEffect(() => {
    const color = themeColor || "#404040";
    const preset = THEME_PRESETS.find((p) => p.color === color);
    document.documentElement.classList.forEach((c) => { if (c.startsWith("theme-")) document.documentElement.classList.remove(c); });
    const cls = preset ? (preset.name === "Padrão" ? "theme-default" : "theme-" + preset.name.toLowerCase().replace(/[^a-z]/g, "")) : "theme-default";
    document.documentElement.classList.add(cls);
    const mode = !themeMode || themeMode === "system" ? "dark" : themeMode;
    if (mode === "dark") document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    applyThemeColor(color);
  }, [resolvedTheme, themeColor, themeMode]);

  return null;
}

export function ThemeProvider({ children, themeColor, themeMode, animationsEnabled }: { children: React.ReactNode; themeColor?: string; themeMode?: string; animationsEnabled?: boolean }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
      <AnimationProvider enabled={animationsEnabled !== false}>
        <ThemeSync themeColor={themeColor} themeMode={themeMode} />
        {children}
      </AnimationProvider>
    </NextThemesProvider>
  );
}
