import assert from 'node:assert/strict';
import test from 'node:test';
import { monthGrid, yearPage } from '../src/lib/calendar.ts';

test('month grid starts on the right weekday and has every day', () => {
  const dec = monthGrid(2026, 11); // 1 December 2026 is a Tuesday
  assert.equal(dec.length, 42);
  assert.deepEqual(dec.slice(0, 3), [null, 1, 2]);
  assert.equal(dec.filter(Boolean).length, 31);
  assert.equal(monthGrid(2028, 1).filter(Boolean).length, 29);
});

test('year pages hold twenty years', () => {
  assert.equal(yearPage(2026), 2020);
  assert.equal(yearPage(2040), 2040);
});
