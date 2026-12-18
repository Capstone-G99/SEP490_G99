import test from 'node:test';
import assert from 'node:assert/strict';
import XLSX from 'xlsx';
import { buildDispatchReceiptWorkbook, serializeDispatchReceipt } from './dispatchReceiptExcel.js';

test('exports instruments without accessories in the stock-out form', () => {
  const order = {
    orderCode: 'PXK-1',
    items: [{ brandName: 'Yamaha', modelName: 'U1', serialNumber: 'SER-1', salePrice: 1000000 }],
  };
  const outbound = {
    customerName: 'Khách A',
    deliveryAddress: 'Địa chỉ A',
    paymentDetails: { taxRate: 8, discountRate: 10 },
    accessories: [
      {
        accessoryId: 3,
        quantity: 2,
        salePrice: 100000,
        notes: '[OUTBOUND_PICKING:status=missing;available=1]',
      },
      {
        accessoryId: 4,
        quantity: 2,
        salePrice: 5,
        notes: '[OUTBOUND_PICKING:status=missing;available=0]',
      },
    ],
  };
  const built = buildDispatchReceiptWorkbook(order, outbound, [
    { accessoryId: 3, accessoryName: 'Ghế', accessoryCode: 'PK-3', unit: 'Cái' },
  ]);
  const bytes = serializeDispatchReceipt(built);
  const book = XLSX.read(bytes, { type: 'array' });
  const sheet = book.Sheets['Xuất kho'];
  assert.equal(sheet.A4.v, 'BIÊN BẢN GIAO NHẬN KIÊM PHIẾU XUẤT KHO');
  assert.match(sheet.A7.v, /Khách A/);
  assert.equal(sheet.A11.v, 'STT');
  assert.match(sheet.B14.v, /Yamaha U1 Serial SER-1/);
  assert.equal(built.subtotalRow, 15);
  assert.equal(sheet[`H${built.subtotalRow}`].v, 1000000);
  assert.equal(sheet[`H${built.totalRow}`].v, 972000);
  assert.match(sheet[`H${built.signatureRow - 1}`].v, /^Ngày \d{2} tháng \d{2} năm \d{4}$/);
  assert.equal(sheet[`H${built.signatureRow}`].v, 'Giám đốc');
  assert.equal(sheet[`A${built.signatureRow}`].v, 'Người giao hàng');
  assert.ok(
    built.workbook.Sheets['Xuất kho']['!cols'][0].wch +
      built.workbook.Sheets['Xuất kho']['!cols'][1].wch >=
      22,
  );
  assert.equal(sheet[`H${built.signatureRow + 5}`].v, 'Lê Văn Sáu');
  const archive = XLSX.CFB.read(new Uint8Array(bytes), { type: 'array' });
  const xml = new TextDecoder().decode(XLSX.CFB.find(archive, '/xl/worksheets/sheet1.xml').content);
  assert.match(xml, new RegExp(`<c\\b[^>]*r="H${built.signatureRow + 5}"[^>]*s="6"`));
  assert.equal(sheet[`A${built.totalRow + 1}`].v, '- Tổng số tiền (viết bằng chữ):');
  assert.equal(sheet[`D${built.totalRow + 1}`].v, 'Chín trăm bảy mươi hai nghìn đồng');
  assert.match(xml, new RegExp(`<c\\b[^>]*r="D${built.totalRow + 1}"[^>]*s="10"`));
  const styles = new TextDecoder().decode(XLSX.CFB.find(archive, '/xl/styles.xml').content);
  assert.match(styles, /<b\/><sz val="13"\/>/);
  assert.match(styles, /<b\/><sz val="16"\/>/);
  assert.doesNotMatch(styles, /<sz val="11"\/>/);
  assert.match(sheet.H14.f, /F14\*G14/);
});

test('does not invent a zero price or tax rate and supports more than the template rows', () => {
  const order = {
    orderCode: 'PXK-2',
    items: Array.from({ length: 25 }, (_, index) => ({
      serialNumber: `S${index}`,
      salePrice: index === 2 ? null : 100,
    })),
  };
  const built = buildDispatchReceiptWorkbook(order, { accessories: [], paymentDetails: {} });
  const sheet = XLSX.read(serializeDispatchReceipt(built), { type: 'array' }).Sheets['Xuất kho'];
  assert.equal(sheet.B38.v, 'Đàn Piano Serial S24');
  assert.equal(sheet.G16?.v ?? '', '');
  assert.equal(sheet[`H${built.totalRow}`]?.v ?? '', '');
  assert.match(sheet[`D${built.totalRow + 1}`].v, /Chưa đủ dữ liệu/);
});

test('requires at least one issued item', () => {
  assert.throws(
    () => buildDispatchReceiptWorkbook({ items: [] }, { accessories: [] }),
    /chưa có sản phẩm thực xuất/i,
  );
});
