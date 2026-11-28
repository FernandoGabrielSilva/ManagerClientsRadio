import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { ClientsToolbar } from "@/components/clients/clients-toolbar";
import { ClientsTable } from "@/components/clients/clients-table";
import { parseListQuery } from "@/lib/list-query";

type View = "active" | "archived";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const raw = await searchParams;
  const query = parseListQuery(raw, { sort: "name|asc" });
  const view: View = query.view === "archived" ? "archived" : "active";
  const initialQuery = { ...query, view };

  const viewWhere =
    view === "archived"
      ? { archivedAt: { not: null }, deletedAt: null }
      : { archivedAt: null, deletedAt: null };
  const baseWhere = role === "admin" ? {} : { OR: [{ userId }, { vendorId: userId }] };
  const where = { ...baseWhere, ...viewWhere };

  const [clients, allClients, vendors] = await Promise.all([
    prisma.client.findMany({ where, orderBy: { name: "asc" }, include: { vendor: true } }),
    prisma.client.findMany({ where: baseWhere, orderBy: { name: "asc" }, include: { vendor: true } }),
    prisma.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-4">
      <ClientsToolbar
        clients={clients}
        exportClients={allClients}
        vendors={vendors}
        initialQuery={initialQuery}
      />
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <ClientsTable clients={clients} vendorList={vendors} initialQuery={initialQuery} />
        </CardContent>
      </Card>
    </div>
  );
}
