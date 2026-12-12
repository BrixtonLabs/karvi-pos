const pad = (value: number) => String(value).padStart(2, "0");

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateKey(key: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
  return dateKey(date) === key ? date : null;
}

export function shiftDateKey(key: string, days: number): string {
  const date = parseDateKey(key) ?? new Date();
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export function daysBetween(fromKey: string, toKey: string): number {
  const from = parseDateKey(fromKey);
  const to = parseDateKey(toKey);
  if (!from || !to) return Number.NaN;
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}

export function formatDateKey(key: string, today = dateKey(new Date())): string {
  const days = daysBetween(key, today);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  const date = parseDateKey(key);
  if (!date) return key;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function timestampForDateKey(key: string, now = new Date()): string {
  if (key === dateKey(now)) return now.toISOString();
  return (parseDateKey(key) ?? now).toISOString();
}
