export type ContractPaymentConfig = {
  startDate: Date;
  endDate?: Date | null;
  paymentDay?: number | null;
  paymentAmount?: number | null;
};

export function buildContractPaymentDueDates(config: ContractPaymentConfig): Date[] {
  const startBase = new Date(config.startDate);
  if (Number.isNaN(startBase.getTime())) return [];

  const day = config.paymentDay && config.paymentDay >= 1 && config.paymentDay <= 31
    ? config.paymentDay
    : startBase.getUTCDate();
  if (!day || day < 1 || day > 31) return [];

  const startYear = startBase.getUTCFullYear();
  const startMonth = startBase.getUTCMonth();

  const endBase = config.endDate ? new Date(config.endDate) : new Date(Date.UTC(startYear, startMonth + 12, startBase.getUTCDate()));
  if (Number.isNaN(endBase.getTime())) return [];
  const endUtc = new Date(Date.UTC(endBase.getUTCFullYear(), endBase.getUTCMonth(), endBase.getUTCDate()));

  const out: Date[] = [];
  for (let i = 0; i < 240; i++) { // safety cap
    const m = startMonth + i;
    const y = startYear + Math.floor(m / 12);
    const month = ((m % 12) + 12) % 12;
    const monthStart = new Date(Date.UTC(y, month, 1));
    if (monthStart > new Date(Date.UTC(endUtc.getUTCFullYear(), endUtc.getUTCMonth(), 1))) break;
    const lastDay = new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
    const d = Math.min(day, lastDay);
    const due = new Date(Date.UTC(y, month, d));
    if (due <= endUtc) out.push(due);
  }
  return out;
}
