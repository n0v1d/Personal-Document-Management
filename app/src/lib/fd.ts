import type { Compounding, Fd } from './types.ts';

export const COMPOUNDING: { id: Compounding; label: string; perYear: number }[] = [
  { id: 'quarterly', label: 'Quarterly', perYear: 4 },
  { id: 'monthly', label: 'Monthly', perYear: 12 },
  { id: 'half-yearly', label: 'Half-yearly', perYear: 2 },
  { id: 'yearly', label: 'Yearly', perYear: 1 },
  { id: 'simple', label: 'Simple', perYear: 0 },
];

const utc = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const between = (from: string, to: string) => Math.round((utc(to) - utc(from)) / 86_400_000);

export function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Adds `times` terms to a date. Counting from the first start date, not the previous maturity,
 * stops a deposit opened on the 31st drifting to the 28th after passing through February.
 */
export function addTerm(iso: string, months: number, days: number, times = 1): string {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months * times, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, lastDay) + days * times);
  return first.toISOString().slice(0, 10);
}

/** Full compounding periods compound; any part period earns simple interest, as Indian banks do. */
export function maturityAmount(fd: Pick<Fd, 'rate' | 'months' | 'days' | 'compounding'>, principal: number): number {
  const r = fd.rate / 100;
  const perYear = COMPOUNDING.find((c) => c.id === fd.compounding)!.perYear;
  const periodMonths = perYear ? 12 / perYear : 0;
  const periods = periodMonths ? Math.floor(fd.months / periodMonths) : 0;
  const restYears = (fd.months - periods * periodMonths) / 12 + fd.days / 365;
  const compounded = periods ? principal * (1 + r / perYear) ** periods : principal;
  return Math.round(compounded * (1 + r * restYears) * 100) / 100;
}

/**
 * The deposit as it stands on `today`. An auto-renewing FD reinvests its maturity amount for the same term,
 * at the same rate. This is worked out from the original terms, so nothing has to run on the maturity date.
 */
export function cycle(fd: Fd, today: string) {
  let principal = fd.principal;
  let k = 0;
  let end = addTerm(fd.start, fd.months, fd.days, 1);
  let maturity = maturityAmount(fd, principal);
  while (fd.autoRenew && end <= today && k < 600) {
    principal = maturity;
    k++;
    end = addTerm(fd.start, fd.months, fd.days, k + 1);
    maturity = maturityAmount(fd, principal);
  }
  const start = addTerm(fd.start, fd.months, fd.days, k);
  const total = between(start, end);
  return {
    principal,
    maturity,
    interest: Math.round((maturity - principal) * 100) / 100,
    start,
    end,
    daysLeft: Math.max(0, between(today, end)),
    progress: total > 0 ? Math.min(1, Math.max(0, between(start, today) / total)) : 1,
    matured: end <= today,
    renewals: (fd.renewals ?? 0) + k,
  };
}

/** Indian digit grouping: 1234567.5 -> ₹12,34,567.50 */
export function formatInr(amount: number): string {
  const [whole, fraction] = Math.abs(amount).toFixed(2).split('.');
  const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const grouped = head ? `${head},${whole.slice(-3)}` : whole;
  return `${amount < 0 ? '-' : ''}₹${grouped}${fraction === '00' ? '' : `.${fraction}`}`;
}

export function formatTerm(months: number, days: number): string {
  return [months && `${months} month${months === 1 ? '' : 's'}`, days && `${days} day${days === 1 ? '' : 's'}`]
    .filter(Boolean)
    .join(' ');
}
