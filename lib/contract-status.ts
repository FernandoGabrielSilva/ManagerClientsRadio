import { normalizeText } from "@/lib/search";

export type ContractPaymentLike = {
  dueDate: Date | string;
  paidAt: Date | string | null;
  paidLate?: boolean | null;
};

export type PaymentStatus =
  | "No prazo"
  | "Dia do pagamento"
  | "Atrasado"
  | "Pago com atraso"
  | "Pago";

export type ContractStatusLabel =
  | "Ativo"
  | "Perto de Vencer"
  | "Vencido"
  | "Concluído"
  | PaymentStatus;

export const CONTRACT_STATUS_LABELS: ContractStatusLabel[] = [
  "No prazo",
  "Dia do pagamento",
  "Atrasado",
  "Pago com atraso",
  "Pago",
  "Ativo",
  "Perto de Vencer",
  "Vencido",
  "Concluído",
];

/** Aceita tanto os rótulos exibidos quanto os valores internos (active/near_expiry/expired). */
const STATUS_ALIASES: Record<string, ContractStatusLabel> = {
  active: "Ativo",
  ativo: "Ativo",
  "near expiry": "Perto de Vencer",
  near: "Perto de Vencer",
  "perto de vencer": "Perto de Vencer",
  expired: "Vencido",
  vencido: "Vencido",
  concluded: "Concluído",
  concluido: "Concluído",
  concluído: "Concluído",
  pendente: "No prazo",
  "no prazo": "No prazo",
  "vence hoje": "Dia do pagamento",
  "dia do pagamento": "Dia do pagamento",
  atrasado: "Atrasado",
  pago: "Pago",
  "pago com atraso": "Pago com atraso",
};

export function canonicalContractStatus(value: string): ContractStatusLabel | null {
  const key = normalizeText(value).replace(/[\s_-]+/g, " ");
  if (!key || key === "all" || key === "todos status" || key === "todas situacoes") return null;
  if (STATUS_ALIASES[key]) return STATUS_ALIASES[key];
  return CONTRACT_STATUS_LABELS.find((label) => normalizeText(label) === key) ?? null;
}

export function utcDayStart(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function daysUntil(date: Date, now = new Date()): number {
  return Math.round((utcDayStart(date) - utcDayStart(now)) / 86400000);
}

function sortByDueDate(payments: ContractPaymentLike[]): ContractPaymentLike[] {
  return [...payments].sort(
    (a, b) => utcDayStart(new Date(a.dueDate)) - utcDayStart(new Date(b.dueDate)),
  );
}

/** Parcela em aberto mais antiga (a que define o status e os dias restantes). */
export function nextPaymentDueDate(payments: ContractPaymentLike[] | undefined | null): Date | null {
  const unpaid = sortByDueDate(payments ?? []).filter((p) => !p.paidAt);
  return unpaid.length > 0 ? new Date(unpaid[0].dueDate) : null;
}

export function paymentDays(payments: ContractPaymentLike[] | undefined | null, now = new Date()): number | null {
  const next = nextPaymentDueDate(payments);
  return next ? daysUntil(next, now) : null;
}

/**
 * Status mensal:
 * - sem parcela em aberto: "Pago" (ou "Pago com atraso" se a última foi paga com atraso).
 * - parcela em aberto mais antiga vencida: "Atrasado".
 * - parcela em aberto vence hoje: "Dia do pagamento".
 * - parcela em aberto futura: "No prazo", exceto numa janela curta após um pagamento
 *   atrasado (5–10 dias), quando mostra "Pago com atraso" até o próximo vencimento aproximar.
 */
export function paymentStatus(payments: ContractPaymentLike[] | undefined | null, now = new Date()): PaymentStatus | null {
  const list = payments ?? [];
  if (list.length === 0) return null;

  const sorted = sortByDueDate(list);
  const unpaid = sorted.filter((p) => !p.paidAt);
  const today = utcDayStart(now);

  if (unpaid.length === 0) {
    const last = sorted[sorted.length - 1];
    return last.paidLate ? "Pago com atraso" : "Pago";
  }

  const nextDue = utcDayStart(new Date(unpaid[0].dueDate));
  if (nextDue < today) return "Atrasado";
  if (nextDue === today) return "Dia do pagamento";

  const lastLatePaid = [...sorted]
    .reverse()
    .find((p) => p.paidAt && p.paidLate);
  if (lastLatePaid?.paidAt) {
    const daysSincePaid = Math.round((today - utcDayStart(new Date(lastLatePaid.paidAt))) / 86400000);
    const daysToNext = Math.round((nextDue - today) / 86400000);
    if (daysSincePaid >= 0 && daysSincePaid <= 10 && daysToNext > 5) {
      return "Pago com atraso";
    }
  }

  return "No prazo";
}

export function resolveContractStatus(
  contract: {
    status?: string | null;
    endDate: Date | string;
    payments?: ContractPaymentLike[] | null;
  },
  now = new Date(),
): ContractStatusLabel {
  if (contract.status === "concluded") return "Concluído";
  const payStatus = paymentStatus(contract.payments, now);
  if (payStatus) return payStatus;
  const days = daysUntil(new Date(contract.endDate), now);
  return days < 0 ? "Vencido" : days <= 30 ? "Perto de Vencer" : "Ativo";
}
