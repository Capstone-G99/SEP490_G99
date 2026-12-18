import { findOcrGrid } from './pdfOcrGrid.js';
import { ocrWords } from './pdfOcrTable.js';
import { parseOcrPrice } from './pdfOcrPrice.js';
import { readOcrHeader } from './pdfOcrHeader.js';

const fields = [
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

// Count bands of ink in the number column independently of Tesseract's
// ability to read each number. Seek corroborating ink in the body columns.
export function findItemBands(pixels, width, grid) {
  const ink = (x, y) => pixels[(y * width + x) * 4 + 1] < 180;
  const bounds = grid.dividers.map(Math.round);
  function occupied(y, col) {
    for (let x = bounds[col] + 1; x < bounds[col + 1]; x++) {
      if (ink(x, y)) {
        return true;
      }
    }
    return false;
  }
  const bands = [];
  let top = -1;
  for (let y = grid.bottom + 1; y <= grid.end; y++) {
    if (bands.length && y < grid.end && y - bands.at(-1).bottom > grid.bottom - grid.top) {
      let dark = 0;
      for (let x = bounds[0]; x < bounds[9]; x += 4) {
        if (ink(x, y)) {
          dark++;
        }
      }
      if (dark * 4 > (bounds[9] - bounds[0]) * 0.8) {
        break;
      }
    }
    if (y < grid.end && occupied(y, 0)) {
      if (top < 0) {
        top = y;
      }
    } else if (top >= 0) {
      const h = y - top;
      const mid = Math.floor((top + y) / 2);
      if (
        h >= 3 &&
        h < grid.bottom - grid.top &&
        occupied(mid, 1) &&
        (occupied(mid, 5) || occupied(mid, 8))
      ) {
        bands.push({ top, bottom: y });
      }
      top = -1;
    }
  }
  return bands;
}

// For a low-resolution page scan, crop the original decoded bitmap before
// enlarging. Rendering the whole PDF to 216 DPI first can blur adjacent glyphs.
export async function readDenseScan(page, pdfjs, worker, modes, verifyHeader, options = {}) {
  if (page.rotate) {
    return null;
  }
  const ops = await page.getOperatorList();
  const images = ops.argsArray.filter((_, i) => ops.fnArray[i] === pdfjs.OPS.paintImageXObject);
  if (images.length !== 1) {
    return null;
  }
  const [, width, height] = images[0];
  if (!width || !height || width * height > 12000000) {
    return null;
  }
  let matrix = new DOMMatrix();
  const stack = [];
  for (let i = 0; i < ops.fnArray.length; i++) {
    const op = ops.fnArray[i];
    if (op === pdfjs.OPS.paintImageXObject) {
      break;
    }
    if (op === pdfjs.OPS.save) {
      stack.push(matrix);
    }
    if (op === pdfjs.OPS.restore) {
      matrix = stack.pop() || new DOMMatrix();
    }
    if (op === pdfjs.OPS.transform) {
      matrix = matrix.multiply(new DOMMatrix(ops.argsArray[i]));
    }
  }
  if (matrix.b || matrix.c || matrix.a <= 0 || matrix.d <= 0) {
    return null;
  }
  const viewport = page.getViewport({ scale: width / matrix.a });
  const [x, y] = viewport.convertToViewportPoint(matrix.e, matrix.f + matrix.d);
  const yScale = height / (matrix.d * viewport.scale);
  const native = document.createElement('canvas');
  const cell = document.createElement('canvas');
  try {
    native.width = width;
    native.height = height;
    const ctx = native.getContext('2d', { willReadFrequently: true });
    await worker.render({
      canvas: native,
      viewport,
      transform: [1, 0, 0, yScale, -x, -y * yScale],
    });
    const grid = findOcrGrid(native);
    if (!grid) {
      return null;
    }
    const pixels = ctx.getImageData(0, 0, native.width, native.height).data;
    const bands = findItemBands(pixels, native.width, grid);
    if (bands.length < 12) {
      return null;
    }
    // Recognize the heading at a legible scale too.
    const scale = 3;
    cell.width = native.width * scale;
    cell.height = (grid.bottom - grid.top) * scale;
    cell
      .getContext('2d')
      .drawImage(
        native,
        0,
        grid.top,
        native.width,
        grid.bottom - grid.top,
        0,
        0,
        cell.width,
        cell.height,
      );
    if (
      !(await verifyHeader(
        worker,
        cell,
        { top: 0, bottom: cell.height, dividers: grid.dividers.map((x) => x * scale) },
        modes.SPARSE_TEXT,
      ))
    ) {
      return null;
    }
    const rows = bands.map(({ top, bottom }, i) => ({
      sourceRow: i + 1,
      sourcePosition: (y + (top + bottom) / (2 * yScale)) / viewport.height,
      item: { condition: 'Used' },
      cells: {},
      reviewFields: ['modelNo', 'serialNo', 'quantity', 'price'],
    }));
    for (const [col, field] of fields.entries()) {
      const numeric = ['no', 'quantity', 'year'].includes(field);
      const mode = numeric ? modes.RAW_LINE : modes.SINGLE_LINE;
      // Read a column once, then locate each word against measured physical
      // bands. Sparse or ambiguous cells still use the independent cell reader.
      const candidates = bands.map(() => []);
      const leftEdge = Math.round(grid.dividers[col]),
        rightEdge = Math.round(grid.dividers[col + 1]);
      const pitch = bands.length > 1 ? (bands.at(-1).top - bands[0].top) / (bands.length - 1) : 16;
      const zoomCol = Math.min(5, 60 / Math.max(1, pitch));
      const yStart = Math.max(grid.bottom, bands[0].top - Math.ceil(pitch / 2));
      const yEnd = Math.min(height, bands.at(-1).bottom + Math.ceil(pitch / 2));
      if (options.batchColumns !== false) {
        cell.width = Math.ceil((rightEdge - leftEdge) * zoomCol) + 24;
        cell.height = Math.ceil((yEnd - yStart) * zoomCol) + 24;
        const c = cell.getContext('2d');
        c.fillStyle = 'white';
        c.fillRect(0, 0, cell.width, cell.height);
        c.imageSmoothingQuality = 'high';
        c.drawImage(
          native,
          leftEdge,
          yStart,
          rightEdge - leftEdge,
          yEnd - yStart,
          12,
          12,
          (rightEdge - leftEdge) * zoomCol,
          (yEnd - yStart) * zoomCol,
        );
        await worker.setParameters({
          tessedit_pageseg_mode: modes.SINGLE_BLOCK,
          tessedit_char_whitelist: numeric ? '0123456789' : '',
        });
        const { data } = await worker.recognize(cell, {}, { blocks: true, text: false });
        for (const word of ocrWords(data.blocks)) {
          const center = yStart + ((word.bbox.y0 + word.bbox.y1) / 2 - 12) / zoomCol;
          const i = bands.findIndex((b) => center >= b.top - 1 && center <= b.bottom + 1);
          if (i !== -1) {
            candidates[i].push(word);
          }
        }
      }
      await worker.setParameters({
        tessedit_pageseg_mode: mode,
        tessedit_char_whitelist: numeric
          ? '0123456789'
          : field === 'price'
            ? '¥￥$Y0123456789,.'
            : '',
      });
      for (const [index, band] of bands.entries()) {
        const h = band.bottom - band.top;
        const top = Math.max(
          Math.floor(band.top - h * 0.45),
          index ? Math.ceil((bands[index - 1].bottom + band.top) / 2) : grid.bottom,
        );
        const end = Math.min(
          Math.ceil(band.bottom + h * 0.45),
          bands[index + 1] ? Math.floor((band.bottom + bands[index + 1].top) / 2) : grid.end,
        );
        const left = Math.round(grid.dividers[col]),
          right = Math.round(grid.dividers[col + 1]);
        let x0 = right,
          x1 = left;
        for (let y = top; y < end; y++) {
          for (let x = left; x < right; x++) {
            if (pixels[(y * native.width + x) * 4 + 1] < 180) {
              x0 = Math.min(x0, x);
              x1 = Math.max(x1, x);
            }
          }
        }
        let text = '',
          confidence = null,
          alternative;
        const words = candidates[index].sort((a, b) => a.bbox.x0 - b.bbox.x0);
        const primary = words
          .map((w) => w.text)
          .join(' ')
          .trim();
        const score = words.length ? Math.min(...words.map((w) => w.confidence)) : 0;
        const safe =
          score >= 90 &&
          primary &&
          (numeric
            ? /^\d+$/.test(primary)
            : field === 'price'
              ? /^[¥￥$]\s*\d{1,3}(?:,\d{3})*$/.test(primary)
              : field === 'serialNo'
                ? !/[0O1Il5S8B]/.test(primary)
                : true);
        if (x1 >= x0 && safe) {
          text = primary;
          confidence = score;
        } else if (x1 >= x0) {
          const zoom = Math.min(6, 40 / h);
          const w = x1 - x0 + 1;
          cell.width = Math.ceil(w * zoom) + 28;
          cell.height = Math.ceil((end - top) * zoom) + 28;
          const c = cell.getContext('2d');
          c.fillStyle = 'white';
          c.fillRect(0, 0, cell.width, cell.height);
          c.imageSmoothingQuality = 'high';
          c.drawImage(native, x0, top, w, end - top, 14, 14, w * zoom, (end - top) * zoom);
          const { data } = await worker.recognize(cell, {}, { text: true });
          text = data.text.trim();
          confidence = data.confidence;
          if (['modelNo', 'serialNo', 'price'].includes(field)) {
            await worker.setParameters({ tessedit_pageseg_mode: modes.RAW_LINE });
            const reread = (await worker.recognize(cell, {}, { text: true })).data;
            await worker.setParameters({ tessedit_pageseg_mode: mode });
            const second = reread.text.trim();
            if (second && second !== text) {
              alternative = { text: second, confidence: reread.confidence };
              if (!text || reread.confidence > confidence) {
                alternative = { text, confidence };
                text = second;
                confidence = reread.confidence;
              }
            }
          }
        }
        const row = rows[index];
        row.cells[field] = {
          text,
          confidence,
          bbox: { x0: left, y0: top, x1: right, y1: end, width, height },
          ...(alternative && { alternative }),
        };
        let value = text;
        if (numeric) {
          value = /^\d+$/.test(text) ? Number(text) : null;
        }
        if (field === 'price') {
          value = parseOcrPrice(text, options.currency);
          const second = alternative && parseOcrPrice(alternative.text, options.currency);
          if (second != null && second !== value) {
            value = null;
          }
        }
        row.item[field] = value;
      }
    }
    const uncertain = rows.some(
      ({ item }, i) =>
        !item.no ||
        (i && item.no !== rows[i - 1].item.no + 1) ||
        !item.quantity ||
        item.price == null,
    );
    const header =
      page.pageNumber === 1
        ? await readOcrHeader(native, grid.bottom, worker, modes, grid)
        : undefined;
    return {
      rows,
      header,
      warning: uncertain
        ? 'Có dòng chưa đọc chắc chắn STT, số lượng hoặc đơn giá. Đối chiếu theo thứ tự trên ảnh.'
        : '',
    };
  } finally {
    native.width = native.height = cell.width = cell.height = 0;
  }
}
