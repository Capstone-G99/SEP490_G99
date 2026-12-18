import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attachedInstrumentIdFromAccessory,
  groupAccessoryInspectionSources,
  groupDispatchAccessories,
} from './dispatchAccessoryDisplay.js';

test('groups identical accessories for display while preserving return totals and input rows', () => {
  const items = [
    {
      accessoryId: 1,
      accessoryName: 'Ghế',
      quantity: 1,
      unit: 'Cái',
      notes: '[ATTACHED_TO_INSTRUMENT:10]',
    },
    {
      accessoryId: 1,
      accessoryName: 'Ghế',
      quantity: 2,
      unit: 'Cái',
      returnedQuantity: 1,
      notes: '[ATTACHED_TO_INSTRUMENT:11]',
    },
    { accessoryId: 2, accessoryName: 'Tai nghe', quantity: 1, unit: 'Cái', returnedToStock: true },
  ];
  const groups = groupDispatchAccessories(items);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].quantity, 3);
  assert.equal(groups[0].returnedQuantity, 1);
  assert.equal(groups[1].returnedQuantity, 1);
  assert.equal(items[0].quantity, 1);
  assert.equal(attachedInstrumentIdFromAccessory(items[0]), 10);
  assert.equal(attachedInstrumentIdFromAccessory(items[2]), null);
  assert.equal(attachedInstrumentIdFromAccessory({ attachedInstrumentId: '42' }), 42);
  assert.equal(groups[0].sourceRows.length, 2);
});

test('does not merge distinct accessories or units', () => {
  assert.equal(
    groupDispatchAccessories([
      { accessoryId: 1, quantity: 1, unit: 'Cái' },
      { accessoryId: 2, quantity: 1, unit: 'Cái' },
      { accessoryId: 1, quantity: 1, unit: 'Bộ' },
      { quantity: 1 },
      { quantity: 1 },
    ]).length,
    5,
  );
});

test('groups inspection rows across instruments while keeping removed items separate', () => {
  const rows = [
    { accessoryId: 1, quantity: 1, unit: 'Cái', notes: '[ATTACHED_TO_INSTRUMENT:10]' },
    { accessoryId: 1, quantity: 2, unit: 'Cái', notes: '[ATTACHED_TO_INSTRUMENT:11]' },
    { accessoryId: 1, quantity: 1, unit: 'Cái', notes: '[REMOVED_FROM_HANDOVER]' },
    { accessoryId: 2, quantity: 1, unit: 'Cái' },
  ];
  const groups = groupAccessoryInspectionSources(rows);
  assert.deepEqual(
    groups.map((group) => group.length),
    [2, 1, 1],
  );
  assert.equal(
    groups[0].reduce((sum, row) => sum + row.quantity, 0),
    3,
  );
  assert.equal(groups[0][1], rows[1]);
});
