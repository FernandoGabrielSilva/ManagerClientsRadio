import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/layout/page-header";
import { RemindersView } from "@/components/reminders/reminders-view";
import { Card, CardContent } from "@/components/ui/card";
import { parseListQuery } from "@/lib/list-query";

type View = "active" | "archived";

export default async function RemindersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const raw = await searchParams;
  const query = parseListQuery(raw, { sort: "dueDate|asc" });
  const view: View = query.view === "archived" ? "archived" : "active";
  const initialQuery = { ...query, view };
  const viewWhere =
    view === "archived"
      ? { archivedAt: { not: null }, deletedAt: null }
      : { archivedAt: null, deletedAt: null };
  const baseWhere = role === "admin" ? {} : { userId };
  const where = { ...baseWhere, ...viewWhere, type: { not: "payment" as const } };
  const [reminders, clients] = await Promise.all([
    prisma.reminder.findMany({ where, include: { client: true }, orderBy: { dueDate: "asc" } }),
    prisma.client.findMany({ where: { deletedAt: null, archivedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="Lembretes" description="Crie, edite e exclua lembretes da sua agenda." />
      <Card><CardContent className="p-0"><RemindersView reminders={reminders} clients={clients} initialQuery={initialQuery} /></CardContent></Card>
    </div>
  );
}
