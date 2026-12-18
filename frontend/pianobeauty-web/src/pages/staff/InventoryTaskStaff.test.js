import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { parse } from '@babel/parser';
import { changeInspectionStatus } from '../../services/inventoryInspectionRules.js';

const source = fs.readFileSync(new URL('./InventoryTaskStaff.jsx', import.meta.url), 'utf8');
const component = parse(source, { sourceType: 'module', plugins: ['jsx'] }).program.body.find(
  (node) => node.type === 'ExportDefaultDeclaration',
).declaration;
const handler = component.body.body.find(
  (node) =>
    node.type === 'VariableDeclaration' && node.declarations[0].id.name === 'setContainerStatus',
);

function update(current, status, expectedQuantity, isReadOnly = false) {
  let results = { box: { ...current }, other: { actualQuantity: 9 } };
  const context = vm.createContext({
    changeInspectionStatus,
    isReadOnly,
    setContainerResults: (updater) => {
      results = updater(results);
    },
  });
  const setStatus = vm.runInContext(
    source.slice(handler.start, handler.end) + ';setContainerStatus;',
    context,
  );
  setStatus('box', status, expectedQuantity);
  assert.equal(results.other.actualQuantity, 9);
  return results.box;
}

test('good condition fills empty actual quantity from the system, including zero stock', () => {
  for (const actualQuantity of ['', null, undefined]) {
    const result = update({ actualQuantity, note: 'Ghi chú' }, 'good', 37);
    assert.equal(result.actualQuantity, 37);
    assert.equal(result.status, 'good');
    assert.equal(result.note, 'Ghi chú');
  }
  assert.equal(update({ actualQuantity: '' }, 'good', 0).actualQuantity, 0);
});

test('choosing good replaces a conflicting quantity with the system count', () => {
  for (const actualQuantity of [0, 12, '5']) {
    assert.equal(update({ actualQuantity }, 'good', 37).actualQuantity, 37);
  }
});

test('discrepancy conditions require an actual measured quantity', () => {
  for (const status of ['', 'shortage', 'surplus']) {
    assert.equal(update({ actualQuantity: '' }, status, 37).actualQuantity, '');
  }
});

test('missing or invalid system quantity is not guessed', () => {
  for (const quantity of [undefined, null, -1, 'invalid']) {
    assert.equal(update({ actualQuantity: '' }, 'good', quantity).actualQuantity, '');
  }
});

test('submitted or approved inspection results remain read-only', () => {
  const result = update({ actualQuantity: '', status: 'shortage' }, 'good', 37, true);
  assert.equal(result.actualQuantity, '');
  assert.equal(result.status, 'shortage');
});

test('lost always sets actual stock to zero and damage can retain the expected count', () => {
  assert.equal(update({ actualQuantity: 12, note: 'Check' }, 'lost', 37).actualQuantity, 0);
  assert.equal(update({ actualQuantity: '' }, 'damaged_box', 37).actualQuantity, 37);
});
