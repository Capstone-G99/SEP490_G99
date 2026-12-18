import test from 'node:test';
import assert from 'node:assert/strict';
import {
  shortageReminderKey,
  readAcknowledgedShortages,
  acknowledgeShortage,
} from './shortageReminder.js';

test('acknowledged shortages persist and remain scoped to the user and shortage', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
  };
  const info = {
    supplierName: 'EPCO',
    relatedContractNos: ['200007'],
    totalMissingCount: 1,
    missingItems: [{ serialNo: '001', modelNo: 'U1' }],
  };
  const key = shortageReminderKey(info, 'user-1');
  assert.equal(acknowledgeShortage(key, storage), true);
  assert.ok(readAcknowledgedShortages(storage).has(key));
  assert.ok(!readAcknowledgedShortages(storage).has(shortageReminderKey(info, 'user-2')));
  assert.ok(
    !readAcknowledgedShortages(storage).has(
      shortageReminderKey({ ...info, relatedContractNos: ['200008'] }, 'user-1'),
    ),
  );
  assert.ok(
    !readAcknowledgedShortages(storage).has(
      shortageReminderKey({ ...info, totalMissingCount: 2 }, 'user-1'),
    ),
  );
});

test('reminder identity is stable across ordering and distinguishes sources without a contract', () => {
  const info = {
    supplierName: 'EPCO',
    relatedContractNos: ['B', 'A'],
    totalMissingCount: 2,
    missingItems: [{ serialNo: '002' }, { serialNo: '001' }],
  };
  assert.equal(
    shortageReminderKey(info, '1'),
    shortageReminderKey(
      { ...info, relatedContractNos: ['A', 'B'], missingItems: [...info.missingItems].reverse() },
      '1',
    ),
  );
  assert.notEqual(
    shortageReminderKey({ ...info, relatedContractNos: [], sourceLabel: 'REC-1' }, '1'),
    shortageReminderKey({ ...info, relatedContractNos: [], sourceLabel: 'REC-2' }, '1'),
  );
});

test('unavailable or malformed preference storage is handled', () => {
  assert.equal(readAcknowledgedShortages({ getItem: () => 'invalid' }).size, 0);
  assert.equal(
    acknowledgeShortage('key', {
      getItem: () => '[]',
      setItem: () => {
        throw new Error('blocked');
      },
    }),
    false,
  );
});
