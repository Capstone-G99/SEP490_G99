import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeVietnamPhone } from './phoneValidation.js';

test('normalizes common Vietnamese phone formats', () => {
  assert.equal(normalizeVietnamPhone('0912 345 678'), '0912345678');
  assert.equal(normalizeVietnamPhone('+84 912-345-678'), '0912345678');
  assert.equal(normalizeVietnamPhone('84912345678'), '0912345678');
});

test('rejects invalid phone numbers', () => {
  assert.equal(normalizeVietnamPhone('09123'), null);
  assert.equal(normalizeVietnamPhone('0912ABC678'), null);
  assert.equal(normalizeVietnamPhone('1234567890'), null);
});
