import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasMagic, lengthBytes, MAGIC, readLength } from '../src/lib/backupFormat.ts';

test('backup framing round-trips', () => {
  assert.equal(readLength(lengthBytes(70_000_000)), 70_000_000);
  assert.ok(hasMagic(MAGIC.slice()));
  assert.ok(!hasMagic(new TextEncoder().encode('%PDF-1.7')));
});
