import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { SettingsView } from "@/components/settings/settings-view";
import { isAiConfigured } from "@/lib/ai";

const SETTINGS_TAB_KEYS = [
  "profile",
  "password",
  "theme",
  "integrations",
  "notifications",
  "bot",
  "animations",
  "tasks",
  "users",
] as const;

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const rawTab = Array.isArray(raw.tab) ? raw.tab[0] : raw.tab;
  // Deep-links antigos usavam "jobs" para a aba de processos em segundo plano.
  const initialTab =
    rawTab === "jobs" ? "tasks" : SETTINGS_TAB_KEYS.find((key) => key === rawTab);

  const session = await auth();
  const user = await prisma.user.findUnique({
    where: { id: session!.user!.id as string },
    select: {
      id: true, name: true, email: true, image: true, themeColor: true, themeMode: true,
      googleCalendarConnected: true, notificationsEnabled: true, autoCreateEvents: true,
      defaultContactFrequency: true, googleCalendarId: true, role: true, autoClearCompletedJobs: true,
      botName: true, botInstructions: true, botWidgetEnabled: true, animationsEnabled: true,
    },
  });
  if (!user) return null;
  // Nunca serializar o hash para o cliente: consultamos apenas a flag derivada.
  const passwordRecord = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  const hasPassword = Boolean(passwordRecord?.passwordHash);
  const users = user.role === "admin" ? await prisma.user.findMany({ select: { id: true, name: true, email: true, role: true }, orderBy: { name: "asc" } }) : [];
  const notifications = await prisma.notification.findMany({ where: { userId: session!.user!.id as string }, orderBy: { createdAt: "desc" }, take: 100 });
  return <SettingsView user={{
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    themeColor: user.themeColor,
    themeMode: user.themeMode,
    googleCalendarConnected: user.googleCalendarConnected,
    notificationsEnabled: user.notificationsEnabled,
    autoCreateEvents: user.autoCreateEvents,
    defaultContactFrequency: user.defaultContactFrequency,
    googleCalendarId: user.googleCalendarId,
    role: user.role,
    hasPassword,
    autoClearCompletedJobs: user.autoClearCompletedJobs,
    botName: user.botName,
    botInstructions: user.botInstructions,
    botWidgetEnabled: user.botWidgetEnabled,
    animationsEnabled: user.animationsEnabled,
  }} users={users} notifications={notifications} initialTab={initialTab} aiConfigured={isAiConfigured()} />;
}
