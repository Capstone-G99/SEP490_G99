import test from 'node:test';
import assert from 'node:assert/strict';
import { sparePartReceiptToReceivingRecord } from './sparePartReceiptAdapter.js';

test('purchase receipt appears as a completed warehouse receipt with box and quantity totals', () => {
  const receipt = {
    id: 4,
    receiptCode: 'PN-LK-04',
    sourceName: 'Shopee',
    receivedAt: '2026-10-30T10:00:00Z',
    createdAt: '2026-10-30T10:01:00Z',
    status: 'Completed',
    details: {
      notes: 'Nhận đủ',
      lines: [
        { unit: 'Cái', receivedQuantity: 30, boxes: [{ boxCode: 'B1' }, { boxCode: 'B2' }] },
        { unit: 'Cái', receivedQuantity: 20, boxes: [{ boxCode: 'B3' }] },
      ],
    },
  };
  const record = sparePartReceiptToReceivingRecord(receipt);
  assert.equal(record.receivingRecordId, 'SPARE-PURCHASE-4');
  assert.equal(record.receivingCode, 'PN-LK-04');
  assert.equal(record.sparePartCount, 3);
  assert.equal(record.totalUnits, 50);
  assert.equal(record.receivedQuantityLabel, '3 thùng linh kiện · 50 Cái');
  assert.equal(record.purchaseReceipt, receipt);
});

test('mixed receipt shows accessory types separately from spare-part boxes', () => {
  const record = sparePartReceiptToReceivingRecord({
    id: 5,
    details: {
      lines: [
        {
          itemType: 'SPARE_PART',
          unit: 'Cái',
          receivedQuantity: 10,
          boxes: [{ boxCode: 'PN-LK-B1' }],
        },
        {
          itemType: 'ACCESSORY',
          unit: 'Cái',
          receivedQuantity: 2,
          boxes: [{ boxCode: 'PN-LK-PK1-L1' }],
        },
      ],
    },
  });
  assert.equal(record.sparePartCount, 1);
  assert.equal(record.totalUnits, 12);
  assert.equal(record.receivedQuantityLabel, '1 thùng linh kiện · 1 loại phụ kiện · 12 Cái');
});
