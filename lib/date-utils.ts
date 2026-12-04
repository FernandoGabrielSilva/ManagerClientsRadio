import { addDays, isBefore, startOfDay, differenceInDays, format, getDay } from "date-fns";
import { ptBR } from "date-fns/locale";

export const WEEKDAYS = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

export function nextContactDate(lastContact: Date | null, frequencyDays: number): Date {
  const base = lastContact ? new Date(lastContact) : new Date();
  const utcMidnight = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()));
  return addDays(utcMidnight, frequencyDays);
}

export function isContactOverdue(lastContact: Date | null, frequencyDays: number, now = new Date()): boolean {
  const due = nextContactDate(lastContact, frequencyDays);
  const utcNowMidnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return isBefore(due, utcNowMidnight);
}

export function resolveNextContact(client: { lastContactAt: Date | null; contactFrequencyDays: number; nextContactAt: Date | null }): Date | null {
  if (client.nextContactAt) return new Date(client.nextContactAt);
  return nextContactDate(client.lastContactAt, client.contactFrequencyDays);
}

export function isNextContactOverdue(client: { lastContactAt: Date | null; contactFrequencyDays: number; nextContactAt: Date | null }, now = new Date()): boolean {
  const next = resolveNextContact(client);
  if (!next) return false;
  const utcNowMidnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return next.getTime() < utcNowMidnight.getTime();
}

export function daysSinceContact(lastContact: Date | null, now = new Date()): number | null {
  if (!lastContact) return null;
  return differenceInDays(now, new Date(lastContact));
}

export function daysUntil(date: Date | null, now = new Date()): number | null {
  if (!date) return null;
  return differenceInDays(new Date(date), now);
}

export function isContractExpiringSoon(contractEnd: Date | null, days = 30, now = new Date()): boolean {
  if (!contractEnd) return false;
  const end = new Date(contractEnd);
  return !isBefore(end, startOfDay(now)) && differenceInDays(end, now) <= days;
}

/** Aplica a máscara DD/MM/AAAA enquanto o usuário digita ou cola uma data. */
export function maskDateBR(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function formatDate(date: Date | null | undefined, fmt = "dd/MM/yyyy"): string {
  if (!date) return "—";
  const d = new Date(date);
  const utcAsLocal = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return format(utcAsLocal, fmt, { locale: ptBR });
}

export function formatDateTime(date: Date | null | undefined): string {
  if (!date) return "—";
  return format(new Date(date), "dd/MM/yyyy HH:mm", { locale: ptBR });
}

export function videoDayThisWeek(weekday: number, now = new Date()): Date {
  const today = startOfDay(now);
  const diff = (weekday - getDay(today) + 7) % 7;
  return addDays(today, diff);
}

export function isVideoDueToday(weekday: number, now = new Date()): boolean {
  return (weekday & (1 << getDay(now))) !== 0;
}

export function nextMonthlyVideoDate(
  lastVideoSentAt: Date | null,
  now = new Date(),
  monthDay?: number | null,
): Date {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const targetDay = monthDay != null && monthDay >= 1 && monthDay <= 31 ? monthDay : null;

  if (!lastVideoSentAt) {
    if (!targetDay) return today;
    const daysInThisMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0)).getUTCDate();
    const dueThisMonth = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), Math.min(targetDay, daysInThisMonth)));
    if (dueThisMonth >= today) return dueThisMonth;
    const nextMonth = today.getUTCMonth() === 11 ? 0 : today.getUTCMonth() + 1;
    const nextYear = today.getUTCMonth() === 11 ? today.getUTCFullYear() + 1 : today.getUTCFullYear();
    const daysInNextMonth = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();
    return new Date(Date.UTC(nextYear, nextMonth, Math.min(targetDay, daysInNextMonth)));
  }

  const last = new Date(lastVideoSentAt);
  const year = last.getUTCFullYear() + (last.getUTCMonth() === 11 ? 1 : 0);
  const month = last.getUTCMonth() === 11 ? 0 : last.getUTCMonth() + 1;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(targetDay ?? last.getUTCDate(), daysInMonth);
  const due = new Date(Date.UTC(year, month, day));
  return due > today ? due : today;
}

export function isMonthlyVideoDueToday(
  lastVideoSentAt: Date | null,
  now = new Date(),
  monthDay?: number | null,
): boolean {
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return nextMonthlyVideoDate(lastVideoSentAt, now, monthDay).getTime() === today.getTime();
}

export function isVideoDueForFrequency(
  frequency: string | null | undefined,
  weekday: number,
  lastVideoSentAt: Date | null,
  now = new Date(),
  monthDay?: number | null,
): boolean {
  if (frequency === "monthly") return isMonthlyVideoDueToday(lastVideoSentAt, now, monthDay);
  return isVideoDueToday(weekday, now);
}

export function weekdayLabel(weekday: number): string {
  const days = WEEKDAYS.filter((_, i) => (weekday & (1 << i)) !== 0);
  return days.length ? days.join(", ") : "—";
}
