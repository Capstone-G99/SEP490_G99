import test from 'node:test';
import assert from 'node:assert/strict';
import { formatInventoryMovementNote } from './inventoryMovementNotes.js';

test('outbound movement hides delivery workflow JSON', () => {
  const note =
    '[Bàn giao #BG-20261125-5236 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\n' +
    'Khách hàng: d - SĐT: 0999999999\n' +
    'Địa chỉ nhận: Thành phố Hồ Chí Minh\n' +
    '[DELIVERY_INFO:{"recipientName":"d","addressDetails":null}:DELIVERY_INFO]\n' +
    '[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]';

  assert.equal(
    formatInventoryMovementNote('Outbound', note),
    '[Bàn giao #BG-20261125-5236 từ Sale: Nguyễn Văn Bán Hàng (Sale)]\n' +
      'Khách hàng: d - SĐT: 0999999999\nĐịa chỉ nhận: Thành phố Hồ Chí Minh',
  );
});
