import { CFB, utils, write } from 'xlsx/xlsx.mjs';
import { formatCalendarDate } from '../utils/dateUtils.js';
import { amountInWords, RECEIPT_STYLE_XML } from './receiptExcelFormat.js';

const SHEET = 'Xuất kho';
const FIRST_ROW = 14;
const numberOrNull = (value) =>
  value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);

export function buildDispatchReceiptWorkbook(order, outbound, catalog = [], delivery = {}) {
  const instruments = (order.items || []).map((item) => ({
    name: [
      'Đàn Piano',
      item.brandName,
      item.modelName,
      item.serialNumber && `Serial ${item.serialNumber}`,
    ]
      .filter(Boolean)
      .join(' '),
    code: item.modelName || item.serialNumber || '',
    unit: 'Chiếc',
    requested: 1,
    issued: 1,
    price: numberOrNull(item.salePrice),
  }));
  const lines = instruments;
  if (!lines.length) {
    throw new Error('Đơn chưa có sản phẩm thực xuất để tạo phiếu xuất kho.');
  }

  const date = formatCalendarDate(new Date(), '').split('/');
  const taxRate = numberOrNull(outbound.paymentDetails?.taxRate);
  const discountRate = numberOrNull(outbound.paymentDetails?.discountRate) ?? 0;
  const hasMissingPrice = lines.some((line) => line.price == null);
  const complete = !hasMissingPrice && taxRate != null;
  const subtotal = lines.reduce(
    (sum, line) => sum + Math.round(line.issued * (line.price ?? 0)),
    0,
  );
  const discount = Math.round((subtotal * discountRate) / 100);
  const vat = taxRate == null ? 0 : Math.round(((subtotal - discount) * taxRate) / 100);
  const total = subtotal - discount + vat;
  const rows = [
    ['CTY TNHH PHÁT TRIỂN TM XUẤT NHẬP KHẨU SUNRISE'],
    ['MST: 0202185970'],
    [],
    ['BIÊN BẢN GIAO NHẬN KIÊM PHIẾU XUẤT KHO'],
    [
      null,
      null,
      null,
      date.length === 3
        ? `Ngày ${date[0]} tháng ${date[1]} năm ${date[2]}`
        : 'Ngày …… tháng …… năm ……',
      null,
      null,
      null,
      null,
      'Nợ: ...................',
    ],
    [
      null,
      null,
      null,
      `Số: ${order.orderCode || order.dispatchCode || ''}`,
      null,
      null,
      null,
      null,
      'Có: ...................',
    ],
    [
      `- Họ và tên người nhận hàng: ${delivery?.recipientName || outbound.customerName || '……………………'}`,
    ],
    [
      `- Địa chỉ (bộ phận): ${delivery?.recipientAddress || outbound.deliveryAddress || '……………………'}`,
    ],
    ['- Lý do xuất kho: XUẤT BÁN'],
    ['- Xuất tại kho: CTY TNHH PT TM XNK SUNRISE'],
    [
      'STT',
      'Tên, nhãn hiệu, quy cách, phẩm chất vật tư, dụng cụ, sản phẩm, hàng hóa',
      'Mã số',
      'Đơn vị tính',
      'Số lượng',
      null,
      'Đơn giá VNĐ',
      'Thành tiền VNĐ',
    ],
    [null, null, null, null, 'Yêu cầu', 'Thực xuất'],
    ['A', 'B', 'C', 'D', '1', '2', '3', '4'],
  ];
  lines.forEach((line, index) => {
    const row = FIRST_ROW + index;
    const amount = line.price == null ? null : Math.round(line.price * line.issued);
    rows.push([
      index + 1,
      line.name,
      line.code,
      line.unit,
      line.requested,
      line.issued,
      line.price,
      {
        t: amount == null ? 's' : 'n',
        v: amount ?? '',
        f: `IF(G${row}="","",ROUND(F${row}*G${row},0))`,
      },
    ]);
  });
  const last = FIRST_ROW + lines.length - 1;
  const subtotalRow = last + 1;
  const discountRow = subtotalRow + 1;
  const vatRow = subtotalRow + 2;
  const totalRow = subtotalRow + 3;
  const formula = (value, expression, valid = true) => ({
    t: valid ? 'n' : 's',
    v: valid ? value : '',
    f: expression,
  });
  rows.push([
    null,
    'Thành tiền (chưa VAT)',
    null,
    null,
    null,
    null,
    null,
    formula(
      subtotal,
      `IF(COUNT(H${FIRST_ROW}:H${last})<ROWS(H${FIRST_ROW}:H${last}),"",SUM(H${FIRST_ROW}:H${last}))`,
      !hasMissingPrice,
    ),
  ]);
  rows.push([
    null,
    `Chiết khấu (${discountRate}%)`,
    null,
    null,
    null,
    null,
    null,
    formula(
      discount,
      `IF(H${subtotalRow}="","",ROUND(H${subtotalRow}*${discountRate}/100,0))`,
      !hasMissingPrice,
    ),
  ]);
  rows.push([
    null,
    taxRate == null ? 'Tiền VAT (chưa có thuế suất)' : `Tiền VAT (${taxRate}%)`,
    null,
    null,
    null,
    null,
    null,
    taxRate == null
      ? ''
      : formula(
          vat,
          `IF(H${subtotalRow}="","",ROUND((H${subtotalRow}-H${discountRow})*${taxRate}/100,0))`,
          !hasMissingPrice,
        ),
  ]);
  rows.push([
    null,
    'Thành tiền (gồm VAT)',
    null,
    null,
    null,
    null,
    null,
    formula(
      total,
      `IF(OR(H${subtotalRow}="",H${vatRow}=""),"",H${subtotalRow}-H${discountRow}+H${vatRow})`,
      complete,
    ),
  ]);
  const wordsRow = totalRow + 1;
  rows.push([
    '- Tổng số tiền (viết bằng chữ):',
    null,
    null,
    complete ? amountInWords(total) : 'Chưa đủ dữ liệu đơn giá hoặc thuế suất',
  ]);
  rows.push(
    [`- Số chứng từ gốc kèm theo: ${order.orderCode || '……………………'}`],
    [
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      date.length === 3
        ? `Ngày ${date[0]} tháng ${date[1]} năm ${date[2]}`
        : 'Ngày …… tháng …… năm ……',
    ],
  );
  const signatureRow = wordsRow + 3;
  rows.push([
    'Người giao hàng',
    null,
    'Người nhận hàng',
    'Quản lý kho',
    null,
    'Kế toán trưởng',
    null,
    'Giám đốc',
  ]);
  rows.push(
    [
      '(Ký, họ tên)',
      null,
      '(Ký, họ tên)',
      '(Ký, họ tên)',
      null,
      '(Ký, họ tên)',
      null,
      '(Ký, họ tên)',
    ],
    [],
    [],
    [],
    [null, null, null, null, null, null, null, 'Lê Văn Sáu'],
  );

  const sheet = utils.aoa_to_sheet(rows, { sheetStubs: true });
  for (let row = 11; row <= totalRow; row++) {
    for (const col of 'ABCDEFGH') {
      if (!sheet[`${col}${row}`] || sheet[`${col}${row}`].t === 'z') {
        sheet[`${col}${row}`] = { t: 's', v: '' };
      }
    }
  }
  sheet['!ref'] = `A1:I${rows.length}`;
  sheet['!cols'] = [8, 34, 20, 9, 10, 10, 16, 18, 18].map((wch) => ({ wch }));
  sheet['!rows'] = rows.map((_, index) => ({
    hpt:
      index === 3 || index === signatureRow + 4
        ? 25
        : index === 10 || index === 11
          ? 30
          : index >= 13 && index < last
            ? 28
            : 18,
  }));
  sheet['!merges'] = [
    'A1:I1',
    'A2:I2',
    'A4:I4',
    'D5:H5',
    'D6:H6',
    'A7:I7',
    'A8:I8',
    'A9:I9',
    'A10:I10',
    'A11:A12',
    'B11:B12',
    'C11:C12',
    'D11:D12',
    'E11:F11',
    'G11:G12',
    'H11:H12',
    `A${wordsRow}:C${wordsRow}`,
    `D${wordsRow}:I${wordsRow}`,
    `A${wordsRow + 1}:I${wordsRow + 1}`,
    `H${signatureRow - 1}:I${signatureRow - 1}`,
    `H${signatureRow + 5}:I${signatureRow + 5}`,
    ...[signatureRow, signatureRow + 1].flatMap((row) => [
      `A${row}:B${row}`,
      `D${row}:E${row}`,
      `F${row}:G${row}`,
      `H${row}:I${row}`,
    ]),
  ].map(utils.decode_range);
  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, sheet, SHEET);
  workbook.Workbook = {
    Names: [{ Name: '_xlnm.Print_Area', Sheet: 0, Ref: `'${SHEET}'!$A$1:$I$${rows.length}` }],
  };
  return { workbook, subtotalRow, totalRow, signatureRow };
}

export function serializeDispatchReceipt({ workbook, subtotalRow, totalRow, signatureRow }) {
  const archive = CFB.read(new Uint8Array(write(workbook, { bookType: 'xlsx', type: 'array' })), {
    type: 'array',
  });
  const styles = CFB.find(archive, '/xl/styles.xml');
  const sheet = CFB.find(archive, '/xl/worksheets/sheet1.xml');
  const style = (col, row) => {
    if (row >= 11 && row <= 13 && col !== 'I') {
      return 1;
    }
    if (row >= FIRST_ROW && row < subtotalRow && col !== 'I') {
      return 'GH'.includes(col) ? 4 : col === 'B' ? 3 : 2;
    }
    if (row >= subtotalRow && row <= totalRow && col !== 'I') {
      return col === 'H' ? 9 : 1;
    }
    if (row === 4) {
      return 5;
    }
    if (row === signatureRow) {
      return 6;
    }
    if (row === signatureRow + 1) {
      return 7;
    }
    if (row === signatureRow - 1 && col === 'H') {
      return 7;
    }
    if (row === signatureRow + 5 && col === 'H') {
      return 6;
    }
    if (row === totalRow + 1 && col === 'D') {
      return 10;
    }
    if (col === 'A' && row <= 2) {
      return 10;
    }
    return 8;
  };
  const xml = new TextDecoder()
    .decode(sheet.content)
    .replace(
      /<c\b([^>]*\br="([A-I])(\d+)"[^>]*?)(\/?)>/g,
      (_, attrs, col, row, close) =>
        `<c${attrs.replace(/\s+s="\d+"/, '')} s="${style(col, Number(row))}"${close}>`,
    )
    .replace('<dimension', '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension')
    .replace(
      /<ignoredErrors>|<\/worksheet>/,
      (tag) =>
        '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' + tag,
    );
  const encoder = new TextEncoder();
  styles.content = encoder.encode(RECEIPT_STYLE_XML.replaceAll('<sz val="11"/>', '<sz val="13"/>'));
  styles.size = styles.content.length;
  sheet.content = encoder.encode(xml);
  sheet.size = sheet.content.length;
  return CFB.write(archive, { fileType: 'zip', type: 'array', compression: true });
}
