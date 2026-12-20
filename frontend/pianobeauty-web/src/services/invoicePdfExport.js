import { jsPDF } from 'jspdf';
import { getImportItemTotals } from './importItemDraft.js';

const columns = [
  ['STT', 50],
  ['Loại đàn', 180],
  ['Tình trạng', 108],
  ['Hãng', 98],
  ['Model', 110],
  ['Serial', 114],
  ['SL', 52],
  ['Năm', 66],
  ['Xuất xứ', 90],
  ['Đơn giá', 132],
];

export function createInvoicePdf(invoice) {
  const pdf = new jsPDF({ format: 'a4', compress: true });
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = Math.round(canvas.width * 297 / 210);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Trình duyệt không thể tạo bản in PDF.');

  const margin = 40;
  const width = canvas.width - margin * 2;
  const bottom = canvas.height - margin - 30;
  const lineHeight = 23;
  const currency = invoice.currency || 'JPY';
  const formatNumber = (value) => value == null || value === '' ? '—' : Number(value).toLocaleString('vi-VN');
  const display = (value) => String(value ?? '').trim() || '—';
  let page = 1;
  let y;

  function wrap(value, maxWidth) {
    const lines = [];
    let line = '';
    for (const character of display(value).replace(/\s+/g, ' ')) {
      if (line && context.measureText(line + character).width > maxWidth) {
        const space = line.lastIndexOf(' ');
        lines.push(space > 0 ? line.slice(0, space) : line);
        line = space > 0 ? line.slice(space + 1) : '';
      }
      line += character;
    }
    return [...lines, line];
  }

  function startPage() {
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#0f172a';
    context.font = 'bold 32px Arial, sans-serif';
    context.fillText('COMMERCIAL INVOICE', margin, 70);
    context.font = '18px Arial, sans-serif';
    context.fillText('Bản xuất từ dữ liệu đã lưu', margin, 102);
    y = 133;
  }

  function finishPage() {
    context.fillStyle = '#475569';
    context.font = '16px Arial, sans-serif';
    context.fillText(`Trang ${page}`, margin, canvas.height - margin);
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 297, undefined, 'FAST');
  }

  function nextPage() {
    finishPage();
    pdf.addPage();
    page++;
    startPage();
  }

  function writeLine(value, bold = false) {
    const font = `${bold ? 'bold ' : ''}18px Arial, sans-serif`;
    context.font = font;
    for (const line of wrap(value, width)) {
      if (y + lineHeight > bottom) nextPage();
      context.font = font;
      context.fillStyle = '#0f172a';
      context.fillText(line, margin, y);
      y += lineHeight;
    }
  }

  function drawRow(cells, height, heading = false) {
    let x = margin;
    context.fillStyle = heading ? '#e2e8f0' : '#fff';
    context.fillRect(x, y, width, height);
    context.font = `${heading ? 'bold ' : ''}16px Arial, sans-serif`;
    cells.forEach((lines, index) => {
      const cellWidth = columns[index][1];
      context.strokeStyle = '#cbd5e1';
      context.strokeRect(x, y, cellWidth, height);
      context.fillStyle = '#0f172a';
      lines.forEach((line, lineIndex) => context.fillText(line, x + 8, y + 21 + lineIndex * lineHeight));
      x += cellWidth;
    });
    y += height;
  }

  function drawTableHeader() {
    drawRow(columns.map(([label]) => [label]), 34, true);
  }

  startPage();
  writeLine(`Số Invoice: ${display(invoice.invoiceNo)} • Ngày hóa đơn: ${display(invoice.invoiceDate)}`, true);
  writeLine(`Số hợp đồng: ${display(invoice.contractNo)} • Tiền tệ: ${currency}`);
  writeLine(`Bên bán: ${display(invoice.sellerName)}`);
  if (invoice.sellerAddress) writeLine(invoice.sellerAddress);
  writeLine(`Bên mua: ${display(invoice.buyerName)}`);
  if (invoice.buyerAddress) writeLine(invoice.buyerAddress);
  writeLine(`Cảng đi: ${display(invoice.portOfLoading)} • Cảng đến: ${display(invoice.portOfDischarge)}`);
  y += 14;

  const items = invoice.items ?? [];
  if (items.length) {
    if (y + 68 > bottom) nextPage();
    drawTableHeader();
    items.forEach((item, index) => {
      const condition = { New: 'Đàn mới', Used: 'Đàn cũ' }[item.condition] ?? item.condition;
      const values = [
        item.no || index + 1, item.usedInstrument || item.type, condition, item.maker,
        item.modelNo, item.serialNo, item.quantity, item.year, item.origin, formatNumber(item.price),
      ];
      context.font = '16px Arial, sans-serif';
      const cells = values.map((value, column) => wrap(value, columns[column][1] - 16));
      const lineCount = Math.max(...cells.map((lines) => lines.length));
      let offset = 0;
      while (offset < lineCount) {
        if (y + lineCount * lineHeight + 10 > bottom && offset === 0) {
          nextPage();
          drawTableHeader();
        }
        const count = Math.min(lineCount - offset, Math.floor((bottom - y - 10) / lineHeight));
        drawRow(cells.map((lines) => lines.slice(offset, offset + count)), count * lineHeight + 10);
        offset += count;
        if (offset < lineCount) {
          nextPage();
          drawTableHeader();
        }
      }
    });
  } else {
    writeLine('Hóa đơn chưa có dòng hàng.');
  }
  y += 32;
  const totals = getImportItemTotals(items);
  writeLine(`Tổng số lượng: ${formatNumber(invoice.totalUnits ?? totals.totalUnits)}`, true);
  writeLine(`Tổng giá trị: ${formatNumber(invoice.totalAmount ?? totals.totalAmount)} ${currency}`, true);
  finishPage();
  return pdf.output('blob');
}
