const keys = [
  'no',
  'usedInstrument',
  'maker',
  'modelNo',
  'serialNo',
  'quantity',
  'year',
  'origin',
  'price',
];
import { parseOcrPrice } from './pdfOcrPrice.js';
const labels = [
  'NO',
  'INSTRUMENT',
  'MAKER',
  'MODEL',
  'SERIAL',
  'QUANTITY',
  'YEAR',
  'ORIGIN',
  'PRICE',
];
const label = (word) => word.text.toUpperCase().replace(/[^A-Z]/g, '');

export function ocrWords(blocks) {
  return (blocks ?? []).flatMap((b) =>
    b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)),
  );
}

function positionedWords(blocks) {
  return ocrWords(blocks)
    .filter((w) => w.text.trim() && w.bbox.y1 > w.bbox.y0)
    .map((w) => ({ ...w, x: (w.bbox.x0 + w.bbox.x1) / 2, y: (w.bbox.y0 + w.bbox.y1) / 2 }));
}

export function hasGridHeadings(blocks, grid) {
  const matched = new Set();
  for (const word of positionedWords(blocks)) {
    if (word.y < grid.top || word.y > grid.bottom) {
      continue;
    }
    const i = grid.dividers.findIndex((x) => x > word.x) - 1;
    if (i >= 0 && label(word).includes(labels[i])) {
      matched.add(i);
    }
  }
  return matched.size >= 3;
}

export function readOcrTable(blocks, headerBlocks = blocks, grid = null, currency) {
  const words = positionedWords(blocks);
  const headerWords = headerBlocks === blocks ? words : positionedWords(headerBlocks);
  const heights = words.map((w) => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b);
  const height = heights[Math.floor(heights.length / 2)] || 1;
  const rows = [];
  let centers, bottom;
  for (const anchor of headerWords.filter((w) => label(w) === 'MAKER')) {
    const band = headerWords
      .filter((w) => Math.abs(w.y - anchor.y) <= height * 2)
      .sort((a, b) => a.x - b.x);
    const headers = [];
    for (const name of labels) {
      const word = band.find((w) => w.x > (headers.at(-1)?.x ?? -Infinity) && label(w) === name);
      if (!word) {
        break;
      }
      headers.push(word);
    }
    if (headers.length !== keys.length) {
      continue;
    }
    centers = headers.map((w, i) => {
      if (i !== 3 && i !== 4) {
        return w.x;
      }
      const suffix = band.find((v) => v.x > w.x && v.x < headers[i + 1].x && label(v) === 'NO');
      return suffix ? (w.bbox.x0 + suffix.bbox.x1) / 2 : w.x;
    });
    bottom = Math.max(...headers.map((w) => w.bbox.y1));
    break;
  }
  if (!centers && !grid) {
    return { rows, warning: 'Chưa nhận diện được tiêu đề chín cột.' };
  }
  const boundaries =
    grid?.dividers.slice(1, -1) ?? centers.slice(1).map((v, i) => (v + centers[i]) / 2);
  if (grid) {
    bottom = 0;
  } // Body crop starts immediately below the boxed heading.
  const lines = [];
  for (const w of words.filter((w) => w.y > bottom).sort((a, b) => a.y - b.y)) {
    let line = lines.at(-1);
    if (!line || w.y - line.y > height * 0.7) {
      line = { y: w.y, words: [] };
      lines.push(line);
    }
    line.words.push(w);
  }
  for (const line of lines) {
    const cells = keys.map(() => []);
    for (const w of line.words.sort((a, b) => a.x - b.x)) {
      const col = boundaries.findIndex((limit) => w.x < limit);
      cells[col < 0 ? keys.length - 1 : col].push(w);
    }
    const raw = cells.map((c) =>
      c
        .map((w) => w.text)
        .join(' ')
        .trim(),
    );
    if (!/^\d+$/.test(raw[0])) {
      continue;
    }
    const item = Object.fromEntries(keys.map((key, i) => [key, raw[i]]));
    item.no = Number(item.no);
    item.quantity =
      /^\d+$/.test(item.quantity) && Number(item.quantity) > 0 ? Number(item.quantity) : null;
    item.price = parseOcrPrice(item.price, currency);
    item.year =
      /^(19|20)\d{2}$/.test(item.year) && item.year !== item.serialNo ? Number(item.year) : null;
    item.condition = 'Used';
    const reviewFields = grid
      ? ['modelNo', 'serialNo', 'quantity', 'origin', 'price']
      : ['serialNo', 'quantity', 'price'];
    rows.push({
      item,
      rowY: line.y,
      reviewFields,
      cells: Object.fromEntries(
        keys.map((key, i) => [
          key,
          {
            text: raw[i],
            confidence: cells[i].length ? Math.min(...cells[i].map((w) => w.confidence)) : null,
          },
        ]),
      ),
    });
  }
  if (!rows.length) {
    return { rows, warning: 'Chưa nhận diện được dòng hàng.' };
  }
  const gap = rows.some(({ item }, i) => i > 0 && item.no !== rows[i - 1].item.no + 1);
  return {
    rows,
    warning: gap ? 'Số thứ tự không liên tục. Kiểm tra dòng bị thiếu hoặc đọc trùng.' : '',
  };
}
