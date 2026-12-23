import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recoverySecret } from '../src/lib/recovery.ts';

const given = [{ id: 'pet', answer: 'Bruno' }, { id: 'city', answer: 'New  Delhi' }];

test('capitals, spacing and order do not matter', () => {
  assert.equal(recoverySecret(given), recoverySecret([{ id: 'city', answer: ' new delhi ' }, { id: 'pet', answer: 'BRUNO' }]));
});

test('a different answer, or one swapped between questions, does not match', () => {
  assert.notEqual(recoverySecret(given), recoverySecret([given[0], { id: 'city', answer: 'Delhi' }]));
  assert.notEqual(recoverySecret(given), recoverySecret([{ id: 'pet', answer: 'New Delhi' }, { id: 'city', answer: 'Bruno' }]));
});
