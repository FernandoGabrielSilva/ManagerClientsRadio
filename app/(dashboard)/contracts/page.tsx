import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { ContractsToolbar } from "@/components/contracts/contracts-toolbar";
import { ContractTable } from "@/components/contracts/contract-table";
import { parseListQuery } from "@/lib/list-query";

type View = "active" | "archived";

export default async function ContractsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  const userId = session!.user!.id as string;
  const role = (session!.user as { role?: string }).role;
  const raw = await searchParams;
  const query = parseListQuery(raw, { sort: "endDate|asc" });
  const view: View = query.view === "archived" ? "archived" : "active";
  const initialQuery = { ...query, view };

  const viewWhere =
    view === "archived"
      ? { archivedAt: { not: null }, deletedAt: null }
      : { archivedAt: null, deletedAt: null };
  const baseWhere = role === "admin" ? {} : { vendorId: userId };
  const where = { ...baseWhere, ...viewWhere };
  const [contracts, allContracts, clients] = await Promise.all([
    prisma.contract.findMany({ where, include: { client: true, vendor: true, payments: { orderBy: { dueDate: "asc" } } }, orderBy: { endDate: "asc" } }),
    prisma.contract.findMany({ where: baseWhere, include: { client: true, vendor: true, payments: { orderBy: { dueDate: "asc" } } }, orderBy: { endDate: "asc" } }),
    prisma.client.findMany({ where: { deletedAt: null, archivedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return (
    <div className="space-y-4">
      <ContractsToolbar contracts={contracts} exportContracts={allContracts} clients={clients} initialQuery={initialQuery} />
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <ContractTable contracts={contracts} clients={clients} initialQuery={initialQuery} />
        </CardContent>
      </Card>
    </div>
  );
}
