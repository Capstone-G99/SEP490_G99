import { jsPDF } from 'jspdf';
import { recognizeImportDocument, recognizeImportPage } from '../src/services/pdfPageOcr.js';
import contractPages from '../src/services/__fixtures__/salesContractEP261003.json';
import invoicePages from '../src/services/__fixtures__/invoiceEP261003.json';

// Synthetic scans with independently specified expected rows. Include serial
// prefixes, an empty year and a legitimate zero price.
const samples = {
  'Sales Contract': [
    ['1', 'PIANO', 'KAWAI', 'CA93', '00172', '1', '', 'JPN', '15,000'],
    ['2', 'PIANO', 'YAMAHA', 'DUP7', '44706', '2', '2012', 'JPN', '13,000'],
  ],
  'Commercial Invoice': [
    ['1', 'PIANO', 'KAWAI', 'CA93', '00172', '1', '', 'JPN', '15,000'],
    ['2', 'PIANO', 'ROLAND', 'HP245', '0O172', '2', '2011', 'JPN', '0'],
    ['3', 'PIANO', 'KAWAI', 'CA95', 'E088208', '3', '', 'IND', '23,000'],
  ],
};
function scan(title, rows) {
  const c = document.createElement('canvas');
  c.width = 1800;
  c.height = 1050;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = 'black';
  ctx.font = '40px Arial';
  ctx.fillText(title, 100, 100);
  ctx.font = '26px Arial';
  ctx.textAlign = 'center';
  const columns = [80, 270, 487, 675, 883, 1094, 1270, 1455, 1660];
  [
    [
      'NO.',
      'INSTRUMENT',
      'MAKER',
      'MODEL NO.',
      'SERIAL NO.',
      'QUANTITY',
      'YEAR',
      'ORIGIN',
      'PRICE',
    ],
    ...rows,
  ].forEach((row, r) => row.forEach((value, i) => ctx.fillText(value, columns[i], 265 + 75 * r)));
  const pdf = new jsPDF({ unit: 'pt', orientation: 'landscape', format: [720, 420] });
  pdf.addImage(c, 'PNG', 0, 0, 720, 420);
  return pdf.output('blob');
}
async function benchmark() {
  const results = [];
  const cases = Object.entries(samples).map(([title, expected]) => ({
    title,
    expected,
    file: scan(title, expected),
  }));
  const reference = [
    ['1', '', '', '', 'E053570', '1', '', '', '15000'],
    ['2', '', '', '', 'E088208', '1', '', '', '23000'],
    ['3', '', '', '', '44706', '1', '', '', '13000'],
  ];
  for (const [name, page] of [
    ['Contract', contractPages[0]],
    ['Invoice', invoicePages[0]],
  ]) {
    // Reconstruct page-one headers and its first three rows at their recorded positions.
    const c = document.createElement('canvas');
    c.width = 1800;
    c.height = 600;
    const ctx = c.getContext('2d');
    ctx.scale(3, 3);
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 600, 200);
    ctx.fillStyle = 'black';
    ctx.font = '9px Arial';
    for (const word of page.slice(0, 38)) {
      ctx.save();
      ctx.translate(word.transform[4], 620 - word.transform[5]);
      ctx.scale(word.width / ctx.measureText(word.str).width, 1);
      ctx.fillText(word.str, 0, 0);
      ctx.restore();
    }
    const pdf = new jsPDF({ unit: 'pt', orientation: 'landscape', format: [600, 200] });
    pdf.addImage(c, 'PNG', 0, 0, 600, 200);
    cases.push({ title: name + ' EP-261003', file: pdf.output('blob'), expected: reference });
  }
  for (const { title, expected, file } of cases) {
    for (const dpi of [144, 216, 300]) {
      const start = performance.now();
      const { rows, warning } = await recognizeImportPage(file, 1, { dpi });
      const unmatched = [...rows];
      const stats = {
        title,
        dpi,
        missing: 0,
        extra: 0,
        exactSerial: 0,
        expected: expected.length,
        wrongQty: 0,
        wrongPrice: 0,
        serials: [],
        warning,
      };
      for (const e of expected) {
        const i = unmatched.findIndex((r) => r.item.no === Number(e[0]));
        const row = i < 0 ? null : unmatched.splice(i, 1)[0];
        if (!row) {
          stats.missing++;
        }
        if (row?.item.serialNo === e[4]) {
          stats.exactSerial++;
        }
        if (row?.item.quantity !== Number(e[5])) {
          stats.wrongQty++;
        }
        if (row?.item.price !== Number(e[8].replace(/,/g, ''))) {
          stats.wrongPrice++;
        }
        stats.serials.push([e[4], row?.item.serialNo, row?.cells.serialNo.confidence]);
      }
      stats.extra = unmatched.length;
      stats.seconds = +((performance.now() - start) / 1000).toFixed(2);
      results.push(stats);
    }
  }
  return results;
}
const output = document.querySelector('#result');
async function run(job) {
  const controls = document.querySelectorAll('button, input');
  controls.forEach((control) => (control.disabled = true));
  output.textContent = 'Đang nhận dạng…';
  try {
    output.textContent = JSON.stringify(await job(), null, 2);
  } catch (error) {
    output.textContent = String(error);
  } finally {
    controls.forEach((control) => (control.disabled = false));
  }
}
document.querySelector('#run').onclick = () => run(benchmark);
document.querySelector('#read').onclick = () =>
  run(() => {
    const f = document.querySelector('#file').files[0];
    if (!f) {
      throw new Error('Hãy chọn PDF.');
    }
    return recognizeImportPage(f, +document.querySelector('#page').value);
  });
document.querySelector('#read-all').onclick = () =>
  run(() => {
    const file = document.querySelector('#file').files[0];
    if (!file) {
      throw new Error('Hãy chọn PDF.');
    }
    return recognizeImportDocument(file, {
      onPage(page, count, rows) {
        output.textContent = `Đang nhận dạng trang ${page}/${count}. Đã trích xuất ${rows} dòng.`;
      },
    });
  });
