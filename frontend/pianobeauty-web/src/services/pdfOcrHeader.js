import { ocrWords } from './pdfOcrTable.js';

export function documentDate(text) {
  const months = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ];
  // OCR may insert vertical strokes ("I 11") before a comma-delimited day.
  const named = text.match(/([A-Za-z]+)\s+(\d{1,2})\s*,?\s*(\d{4})\b/) ??
    text.match(/\b([A-Za-z]+)\s+(?:[Iil|1]{1,3}\s+){1,3}(\d{1,2})\s*,\s*(\d{4})\b/);
  const iso = text.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?=\b|T\d{2}:)/);
  let year, month, day;
  if (named) {
    year = Number(named[3]);
    month = months.findIndex((m) => m === named[1].toLowerCase()) + 1;
    day = Number(named[2]);
  } else if (iso) {
    [, year, month, day] = iso.map(Number);
  } else {
    return '';
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    !month ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return '';
  }
  return date.toISOString().slice(0, 10);
}

export function parseOcrHeader(lines) {
  const title = lines.findIndex((line) => /SALES\s+CONTRACT|COMMERCIAL\s+INVOICE/i.test(line));
  const sellerName =
    lines
      .slice(0, title < 0 ? 4 : title)
      .find(
        (line) =>
          /\b(?:INC\.?|LTD\.?|LIMITED|CORPORATION|COMPANY)\b/i.test(line) &&
          !/ADDRESS|TEL|FAX/i.test(line),
      ) || '';
  const dateLine =
    lines.find((line) => /\bDATE\s*[:.]/i.test(line) && !/DATE\s+OF\s+SHIPMENT/i.test(line)) || '';
  const date = documentDate(dateLine.split(/\bDATE\s*[:.]/i)[1] || '');
  const buyerIndex = lines.findIndex((line) => /\b(?:MESS[ER]*S|BUYER)\s*[:.]/i.test(line));
  let buyerName = '';
  if (buyerIndex >= 0) {
    buyerName = lines[buyerIndex].replace(/^.*?\b(?:MESS[ER]*S|BUYER)\s*[:.]\s*/i, '');
    for (const line of lines.slice(buyerIndex + 1, buyerIndex + 4)) {
      if (/ADDRESS|TEL|FAX|EMAIL|TAX|SHIPPED|TERMS|FROM|\bDATE\b/i.test(line) || /[:]/.test(line)) {
        break;
      }
      buyerName += ' ' + line;
    }
  }
  const text = lines.join('\n');
  const yen = /\b(?:JPY|YEN|JP\s*YEN|JAPANESE\s+YEN)\b|[¥￥]/i.test(text);
  const dollar = /\b(?:USD|US\s*DOLLARS?)\b|\$/i.test(text);
  return {
    date,
    sellerName: sellerName.trim(),
    buyerName: buyerName.trim(),
    currency: yen !== dollar ? (yen ? 'JPY' : 'USD') : '',
    text,
  };
}

export async function readOcrHeader(canvas, bottom, worker, modes, grid) {
  const crop = document.createElement('canvas');
  const scale = Math.min(3, 2400 / canvas.width);
  crop.width = Math.ceil(canvas.width * scale);
  crop.height = Math.ceil(bottom * scale);
  try {
    crop
      .getContext('2d')
      .drawImage(canvas, 0, 0, canvas.width, bottom, 0, 0, crop.width, crop.height);
    await worker.setParameters({
      tessedit_pageseg_mode: modes.SPARSE_TEXT,
      tessedit_char_whitelist: '',
    });
    const { data } = await worker.recognize(crop, {}, { blocks: true, text: false });
    const words = ocrWords(data.blocks).sort((a, b) => a.bbox.y0 - b.bbox.y0);
    const lines = [];
    for (const word of words) {
      const y = (word.bbox.y0 + word.bbox.y1) / 2;
      const height = word.bbox.y1 - word.bbox.y0;
      let line = lines.find((line) => Math.abs(line.y - y) < Math.max(height, line.height) * 0.5);
      if (!line) {
        line = { y, height, words: [] };
        lines.push(line);
      }
      line.words.push(word);
    }
    const textLines = lines
      .sort((a, b) => a.y - b.y)
      .map((line) =>
        line.words
          .sort((a, b) => a.bbox.x0 - b.bbox.x0)
          .map((w) => w.text)
          .join(' '),
      );
    if (grid) {
      const margin = Math.max(2, Math.round((grid.bottom - grid.top) * 0.08));
      const left = grid.dividers[8] + margin;
      const width = grid.dividers[9] - left - margin;
      const height = grid.bottom - grid.top - margin * 2;
      crop.width = Math.ceil(width * 4);
      crop.height = Math.ceil(height * 4);
      crop
        .getContext('2d')
        .drawImage(canvas, left, grid.top + margin, width, height, 0, 0, crop.width, crop.height);
      await worker.setParameters({
        tessedit_pageseg_mode: modes.SINGLE_BLOCK,
        tessedit_char_whitelist: '',
      });
      const label = await worker.recognize(crop, {}, { text: true });
      textLines.push(label.data.text);
    }
    return parseOcrHeader(textLines);
  } finally {
    crop.width = crop.height = 0;
  }
}
