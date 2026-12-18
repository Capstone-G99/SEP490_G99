import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findInvoiceReceivingRecord,
  getInvoiceReceivingStatus,
} from './invoiceReceivingLifecycle.js';

test('deleting a draft restores the ability to create a receipt, including legacy waiting status', () => {
  for (const status of ['AwaitingReceiving', 'WaitingReceiving']) {
    const invoice = { invoiceId: 5, invoiceNo: 'EP-261003', status };
    const draft = {
      receivingRecordId: 'DRAFT-EP-261003',
      invoiceNo: 'EP-261003',
      status: 'Inspecting',
      isDraft: true,
    };
    assert.equal(getInvoiceReceivingStatus(invoice, [draft]), 'AwaitingReceiving');
    assert.equal(getInvoiceReceivingStatus(invoice, []), 'ContainerAtWarehouse');
    assert.equal(findInvoiceReceivingRecord(invoice, []), null);
    assert.equal(invoice.status, status, 'status resolution must not mutate the invoice');
  }
});

test('another receipt for the same invoice remains available after deleting a draft', () => {
  const invoice = { invoiceId: 5, invoiceNo: 'EP-261003', status: 'AwaitingReceiving' };
  const receipt = { receivingRecordId: 10, sourceInvoiceId: '5', status: 'Draft' };
  assert.equal(findInvoiceReceivingRecord(invoice, [receipt]), receipt);
  assert.equal(getInvoiceReceivingStatus(invoice, [receipt]), 'AwaitingReceiving');
});

test('receiving lookup ignores deleted or unrelated receipts and empty identities', () => {
  assert.equal(
    findInvoiceReceivingRecord({ invoiceId: 5, invoiceNo: 'EP-261003' }, [
      { invoiceNo: 'EP-261003', status: 'Cancelled' },
      { invoiceNo: 'EP-261003', status: 'Deleted' },
      { invoiceNo: 'OTHER', sourceInvoiceId: 6, status: 'Draft' },
    ]),
    null,
  );
  assert.equal(findInvoiceReceivingRecord({}, [{}]), null);
});

test('lookup supports normalized invoice numbers, stored receipt ids, and completed receipt priority', () => {
  const draft = { invoiceNo: ' ep-261003 ', status: 'Inspecting' };
  const completed = { receivingRecordId: 10, status: 'PartiallyReceived' };
  assert.equal(
    findInvoiceReceivingRecord({ invoiceNo: 'EP-261003', receivingRecordId: '10' }, [
      draft,
      completed,
    ]),
    completed,
  );
});

test('completed and cancelled invoices cannot return to receiving creation', () => {
  for (const status of ['Completed', 'Cancelled'])
    assert.equal(getInvoiceReceivingStatus({ status }, []), status);
  assert.equal(getInvoiceReceivingStatus({ status: 'PendingConfirmation' }, []), null);
});
