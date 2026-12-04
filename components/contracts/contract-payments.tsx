"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/components/ui/toast";
import { toggleContractPaymentPaidAction } from "@/app/actions/contracts";

type PaymentRow = {
  id: string;
  dueDate: string | Date;
  amount: number | null;
  paidAt: string | Date | null;
  paidLate?: boolean | null;
};

export function ContractPayments({ payments }: { payments: PaymentRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function mark(p: PaymentRow, paid: boolean, paidLate = false) {
    setBusyId(p.id);
    try {
      const res = await toggleContractPaymentPaidAction(p.id, paid, paidLate);
      if (res?.error) {
        toast.add({ type: "error", title: "Não foi possível atualizar pagamento", description: res.error });
      } else {
        toast.add({ type: "success", title: !paid ? "Pagamento marcado como pendente" : paidLate ? "Pagamento confirmado (atrasado)" : "Pagamento confirmado" });
        router.refresh();
      }
    } catch (error) {
      toast.add({ type: "error", title: "Erro ao atualizar pagamento", description: error instanceof Error ? error.message : "Erro inesperado." });
    } finally {
      setBusyId(null);
    }
  }

  if (payments.length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhum pagamento gerado. Salve o contrato com data de início/término para gerar os meses.</p>;
  }

  return (
    <div className="space-y-2">
      {payments.map((p) => {
        const due = new Date(p.dueDate);
        const overdue = !p.paidAt && due < new Date(new Date().toDateString());
        return (
          <div key={p.id} className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium tabular-nums">{due.toLocaleDateString("pt-BR", { timeZone: "UTC" })}</span>
                {p.amount != null && <span className="text-sm text-muted-foreground">· R$ {Number(p.amount).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>}
              </div>
              <div className="mt-1 flex items-center gap-2">
                <Badge variant="outline" className={p.paidAt ? (p.paidLate ? "bg-amber-500/15 text-amber-700 border-amber-500/30" : "bg-emerald-500/15 text-emerald-600 border-emerald-500/30") : overdue ? "bg-destructive/15 text-destructive border-destructive/30" : "bg-amber-500/15 text-amber-600 border-amber-500/30"}>
                  {p.paidAt ? (p.paidLate ? "Pago com atraso" : "Pago") : overdue ? "Atrasado" : "Pendente"}
                </Badge>
                {p.paidAt && <span className="text-xs text-muted-foreground">em {new Date(p.paidAt).toLocaleDateString("pt-BR")}</span>}
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              {!p.paidAt ? (
                <>
                  <Button type="button" variant="default" size="sm" className="w-full sm:w-auto" disabled={busyId === p.id} onClick={() => mark(p, true, false)}>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    {busyId === p.id ? "Salvando..." : "Confirmar pagamento"}
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="w-full sm:w-auto" disabled={busyId === p.id} onClick={() => mark(p, true, true)}>
                    <Clock3 className="h-4 w-4 mr-2" />
                    Pago com atraso
                  </Button>
                </>
              ) : (
                <Button type="button" variant="outline" size="sm" className="w-full sm:w-auto" disabled={busyId === p.id} onClick={() => mark(p, false, false)}>
                  <Circle className="h-4 w-4 mr-2" />
                  {busyId === p.id ? "Salvando..." : "Marcar pendente"}
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
