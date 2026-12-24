import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categorize, verhoeffValid } from '../src/lib/categorize.ts';
import { daysUntil, parseDate, reminderPlan } from '../src/lib/expiry.ts';
import { search } from '../src/lib/search.ts';
import type { Item } from '../src/lib/types.ts';
import { buildServerUrl } from '../src/lib/url.ts';

const item = (title: string, date?: string): Item => ({
  id: title, kind: 'document', ownerId: 'local', updatedAt: 0, files: [], shares: [], canEdit: true, canManage: true,
  data: { title, category: 'vehicle', number: 'MH 12 AB 1234', dates: date ? [{ id: '1', label: 'Pollution (PUC)', date }] : [] },
});

test('Aadhaar numbers must pass the check digit', () => {
  assert.equal(verhoeffValid('234123412346'), true);
  assert.equal(verhoeffValid('234123412345'), false);
  assert.deepEqual(categorize('Government of India\n2341 2341 2346'), { category: 'aadhaar', number: '234123412346' });
  assert.equal(categorize('Consumer 2341 2341 2345').category, undefined);
});

test('recognises common documents', () => {
  assert.deepEqual(categorize('INCOME TAX DEPARTMENT ABCPE1234F'), { category: 'pan', number: 'ABCPE1234F' });
  assert.equal(categorize('Pollution Under Control Certificate MH12AB1234').number, 'MH12AB1234');
  assert.equal(categorize('Motor Insurance Policy Schedule').category, 'insurance');
  assert.equal(categorize('Electricity bill, units consumed 214 kWh').category, 'electricity');
  assert.deepEqual(categorize('hello'), { category: undefined });
});

test('dates are validated and counted in whole days', () => {
  assert.equal(parseDate('29/02/2028'), '2028-02-29');
  assert.equal(parseDate('29/02/2027'), null);
  assert.equal(parseDate('2027-01-01'), null);
  assert.equal(daysUntil('2027-01-01', new Date(2026, 11, 31, 23, 59)), 1);
});

test('reminders are only scheduled in the future, soonest first', () => {
  const plan = reminderPlan([item('Car', '2027-01-05'), item('Old', '2020-01-01')], new Date(2026, 11, 23, 12));
  assert.deepEqual(plan.map((r) => r.at.getDate()), [29, 4, 5]);
  assert.equal(reminderPlan(Array.from({ length: 40 }, (_, i) => item(`i${i}`, '2028-01-01'))).length, 60);
});

test('search needs every word and ignores number spacing', () => {
  const items = [item('Scooter', '2027-01-05'), item('Car')];
  assert.equal(search(items, 'scooter pollution').length, 1);
  assert.equal(search(items, 'mh12ab1234').length, 2);
  assert.equal(search(items, 'boat').length, 0);
});

test('server addresses are HTTPS only', () => {
  assert.equal(buildServerUrl('vault.example.com', ''), 'https://vault.example.com');
  assert.equal(buildServerUrl('192.168.1.10', '8443'), 'https://192.168.1.10:8443');
  assert.equal(buildServerUrl('https://vault.example.com/', ''), 'https://vault.example.com');
  assert.equal(buildServerUrl('http://192.168.1.10', '8080'), null);
  assert.equal(buildServerUrl('not a url', ''), null);
  assert.equal(buildServerUrl('host', '99999'), null);
});

test('reminders hide names unless asked', () => {
  const car = { data: { title: 'Secret car', dates: [{ id: 'd', label: 'Insurance', date: '2027-06-01' }] } } as never;
  const now = new Date(2026, 11, 24);
  assert.equal(reminderPlan([car], now)[0].title, 'Kagzat reminder');
  assert.equal(reminderPlan([car], now, 60, true)[0].title, 'Secret car');
});
