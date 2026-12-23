import assert from 'node:assert/strict';
import { test } from 'node:test';
import { upcoming } from '../src/lib/expiry.ts';
import { addTerm, cycle, formatInr, maturityAmount } from '../src/lib/fd.ts';
import type { Fd, Item } from '../src/lib/types.ts';

const fd: Fd = { principal: 100000, rate: 8, start: '2026-01-01', months: 12, days: 0, compounding: 'quarterly', autoRenew: false };

test('maturity amounts', () => {
  assert.equal(maturityAmount(fd, 100000), 108243.22);
  assert.equal(maturityAmount({ ...fd, compounding: 'simple' }, 100000), 108000);
  // Three full quarters compound, the tenth month earns simple interest.
  assert.equal(maturityAmount({ ...fd, months: 10 }, 100000), 106828.27);
  assert.equal(maturityAmount({ ...fd, months: 0, days: 73 }, 100000), 101600);
});

test('a 10 month FD is 70% full after 7 months', () => {
  const now = cycle({ ...fd, months: 10 }, '2026-08-01');
  assert.equal(Math.round(now.progress * 100), 70);
  assert.equal(now.matured, false);
});

test('a matured FD stays full', () => {
  const now = cycle(fd, '2028-05-05');
  assert.deepEqual([now.matured, now.progress, now.daysLeft, now.end], [true, 1, 0, '2027-01-01']);
});

test('auto-renewal reinvests the maturity amount for the same term', () => {
  const renewing = { ...fd, autoRenew: true };
  assert.equal(cycle(renewing, '2026-12-31').renewals, 0);
  const second = cycle(renewing, '2027-01-01');
  assert.deepEqual([second.renewals, second.principal, second.start, second.end], [1, 108243.22, '2027-01-01', '2028-01-01']);
  assert.equal(cycle(renewing, '2028-06-01').principal, maturityAmount(fd, 108243.22));
  assert.equal(cycle({ ...renewing, renewals: 2 }, '2027-06-01').renewals, 3);
});

test('month ends do not drift across renewals', () => {
  assert.equal(addTerm('2026-01-31', 1, 0, 1), '2026-02-28');
  assert.equal(addTerm('2026-01-31', 1, 0, 2), '2026-03-31');
});

test('FD maturity appears in reminders', () => {
  const item = { id: '1', data: { title: 'SBI', category: 'fd', dates: [], fd } } as unknown as Item;
  const [next] = upcoming([item], new Date(2026, 11, 22));
  assert.deepEqual([next.entry.label, next.days], ['FD matures', 10]);
});

test('rupees use Indian grouping', () => {
  assert.equal(formatInr(1234567.5), '₹12,34,567.50');
  assert.equal(formatInr(999), '₹999');
  assert.equal(formatInr(100000), '₹1,00,000');
});
