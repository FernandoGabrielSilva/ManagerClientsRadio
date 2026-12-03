import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Topbar } from "@/components/layout/topbar";
import { BotWidget } from "@/components/bot/bot-widget";
import { isAiConfigured } from "@/lib/ai";
import { PageTransition } from "@/components/layout/page-transition";
import { hexToOklch } from "@/lib/color-utils";



export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/login");
  const notifications = await prisma.notification.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" }, take: 8 });

  const themeScript = (() => {
    const hex = user.themeColor || "#404040";
    const { l, c, h } = hexToOklch(hex);
    const dark = (user.themeMode ?? "dark") === "dark" || ((user.themeMode ?? "dark") === "system");
    const primaryL = dark ? Math.max(l, 0.72) : Math.min(Math.max(l, 0.35), 0.58);
    const primaryC = dark ? Math.max(c, 0.03) : c;
    const fg = primaryL > 0.62 ? "oklch(0.18 0 0)" : "oklch(0.985 0 0)";
    const accentL = dark ? Math.min(primaryL - 0.18, 0.42) : Math.max(primaryL + 0.28, 0.88);
    const accentC = Math.max(primaryC * 0.45, dark ? 0.02 : 0.01);
    const accentFg = dark ? "oklch(0.96 0 0)" : "oklch(0.22 0 0)";
    const p = `oklch(${primaryL.toFixed(3)} ${primaryC.toFixed(3)} ${h.toFixed(1)})`;
    const accent = `oklch(${accentL.toFixed(3)} ${accentC.toFixed(3)} ${h.toFixed(1)})`;
    const sidebarBg = dark
      ? `oklch(0.13 ${(Math.min(primaryC * 0.12, 0.02)).toFixed(3)} ${h.toFixed(1)} / 82%)`
      : `oklch(0.97 ${(Math.min(primaryC * 0.08, 0.015)).toFixed(3)} ${h.toFixed(1)} / 85%)`;
    const sidebarFg = dark ? "oklch(0.95 0.005 250)" : "oklch(0.22 0.01 250)";
    const sidebarAccent = dark
      ? `oklch(0.22 ${(Math.min(primaryC * 0.18, 0.03)).toFixed(3)} ${h.toFixed(1)} / 70%)`
      : `oklch(0.93 ${(Math.min(primaryC * 0.12, 0.02)).toFixed(3)} ${h.toFixed(1)} / 80%)`;
    const sidebarBorder = dark ? "oklch(1 0 0 / 10%)" : "oklch(0 0 0 / 8%)";
    const vars = {
      "--primary": p, "--primary-foreground": fg, "--ring": p,
      "--accent": accent, "--accent-foreground": accentFg,
      "--sidebar": sidebarBg, "--sidebar-foreground": sidebarFg,
      "--sidebar-primary": p, "--sidebar-primary-foreground": fg,
      "--sidebar-accent": sidebarAccent, "--sidebar-accent-foreground": accentFg,
      "--sidebar-border": sidebarBorder, "--sidebar-ring": p,
    };
    const mode = !user.themeMode || user.themeMode === "system" ? "dark" : user.themeMode;
    return `try{var r=document.documentElement;r.classList.toggle('dark',${mode === "dark" ? "true" : "false"});var v=${JSON.stringify(vars)};for(var k in v)r.style.setProperty(k,v[k]);r.dataset.animations=${JSON.stringify(user.animationsEnabled !== false ? "enabled" : "disabled")};}catch(e){}`;
  })();

  return (
    <ThemeProvider themeColor={user.themeColor} themeMode={user.themeMode} animationsEnabled={user.animationsEnabled}>
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <div className="flex min-h-screen bg-background">
        <Sidebar />
        <div className="flex-1 min-w-0 flex flex-col">
          <Topbar user={user} notifications={notifications} />
          <main id="conteudo-principal" className="flex-1 p-4 md:p-6"><PageTransition><div className="mx-auto w-full space-y-6">{children}</div></PageTransition></main>
        </div>
        {user.botWidgetEnabled && (
          <BotWidget botName={user.botName?.trim() || "Raysse Bot"} configured={isAiConfigured()} />
        )}
      </div>
    </ThemeProvider>
  );
}
