import { cycle, isoDay } from './fd.ts';
import type { DateEntry, Item } from './types.ts';

export const REMIND_DAYS_BEFORE = [30, 7, 1, 0];

/** Accepts DD/MM/YYYY (also with - or .) and returns YYYY-MM-DD, or null if it is not a real date. */
export function parseDate(input: string): string | null {
  const m = input.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const formatDate = (iso: string) => iso.split('-').reverse().join('/');

/** Local-time date at the given hour, so reminders do not drift across time zones. */
export function toDate(iso: string, hour = 0): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, hour);
}

export function daysUntil(iso: string, now = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((toDate(iso).getTime() - today.getTime()) / 86_400_000);
}

export function describeDays(days: number): string {
  if (days < 0) return `expired ${-days} day${days === -1 ? '' : 's'} ago`;
  if (days === 0) return 'expires today';
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

/** A deposit matures rather than expires. */
export function describeDue(entry: DateEntry, days: number): string {
  if (entry.id !== 'fd' || days > 0) return describeDays(days);
  return days === 0 ? 'today' : `${-days} day${days === -1 ? '' : 's'} ago`;
}

/** An FD's maturity date is worked out, not typed in, and moves forward when it renews itself. */
function fdDates({ data }: Item, now: Date): DateEntry[] {
  if (!data.fd) return [];
  const { end } = cycle(data.fd, isoDay(now));
  return [{ id: 'fd', label: data.fd.autoRenew ? 'FD renews' : end <= isoDay(now) ? 'FD matured' : 'FD matures', date: end }];
}

export function upcoming(items: Item[], now = new Date()) {
  return items
    .flatMap((item) => [...item.data.dates, ...fdDates(item, now)].map((entry) => ({ item, entry, days: daysUntil(entry.date, now) })))
    .sort((a, b) => a.days - b.days);
}

/** The notifications to schedule, soonest first. iOS keeps at most 64 pending. */
/** Names are off by default because reminders can be read on a locked phone. */
export function reminderPlan(items: Item[], now = new Date(), limit = 60, showNames = false) {
  return upcoming(items, now)
    .flatMap(({ item, entry }) =>
      REMIND_DAYS_BEFORE.map((before) => {
        const at = toDate(entry.date, 9);
        at.setDate(at.getDate() - before);
        return { at, title: showNames ? item.data.title : 'Kagzat reminder', body: `${entry.label} ${describeDue(entry, before)} (${formatDate(entry.date)})` };
      }),
    )
    .filter((r) => r.at.getTime() > now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, limit);
}
