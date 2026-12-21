import { createPdfSession, processOcrQueue } from './pdfOcrBatchProcessor.js';
import { hasGridHeadings, ocrWords, readOcrTable } from './pdfOcrTable.js';
import { findOcrGrid } from './pdfOcrGrid.js';
import { readDenseScan } from './pdfOcrDense.js';
import { suggestOcrModels } from './pdfOcrModels.js';
import { readOcrHeader } from './pdfOcrHeader.js';

const columnCharacters = [
  '',
  '',
  '',
  '',
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-/.',
  '0123456789',
  '0123456789',
  '',
  '¥￥$0123456789,.',
];

// Use row numbers as independent vertical anchors. The extra margins and
// single-line segmentation let the recognizer inspect an entire identifier.
async function refineGridCells(worker, source, grid, table, anchors, singleLine) {
  const crop = document.createElement('canvas');
  try {
    await worker.setParameters({ tessedit_pageseg_mode: singleLine, tessedit_char_whitelist: '' });
    for (const row of table.rows) {
      const matches = anchors.filter((w) => w.text.trim() === String(row.item.no));
      if (matches.length !== 1) {
        continue;
      }
      const { y0, y1 } = matches[0].bbox;
      const center = (y0 + y1) / 2;
      const gap = Math.min(
        ...anchors
          .filter((w) => w !== matches[0] && /^\d+$/.test(w.text.trim()))
          .map((w) => Math.abs((w.bbox.y0 + w.bbox.y1) / 2 - center)),
      );
      const halfHeight = Math.min((y1 - y0) * 1.05, gap * 0.48);
      if (halfHeight < 4) {
        continue;
      }
      for (const [field, col] of [
        ['modelNo', 3],
        ['origin', 7],
      ]) {
        const left = Math.ceil(grid.dividers[col]);
        const width = Math.floor(grid.dividers[col + 1]) - left;
        const height = Math.ceil(halfHeight * 2);
        const scale = Math.min(4, 40 / (y1 - y0));
        crop.width = Math.ceil(width * scale) + 32;
        crop.height = Math.ceil(height * scale) + 32;
        const ctx = crop.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, crop.width, crop.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(
          source.canvas,
          left * source.xScale,
          (center - halfHeight + source.offset) * source.yScale,
          width * source.xScale,
          height * source.yScale,
          16,
          16,
          width * scale,
          height * scale,
        );
        const { data } = await worker.recognize(crop, {}, { text: true });
        const candidate = data.text.trim();
        const cell = row.cells[field];
        if (!candidate || candidate === cell.text) {
          continue;
        }
        const reread = { text: candidate, confidence: data.confidence };
        if (data.confidence > cell.confidence && data.confidence >= 80) {
          row.cells[field] = { ...reread, alternative: cell };
          row.item[field] = candidate;
        } else {
          cell.alternative = reread;
        }
      }
    }
    return table;
  } finally {
    crop.width = crop.height = 0;
  }
}

async function checkGridHeader(worker, canvas, grid, psm) {
  const header = document.createElement('canvas');
  header.width = canvas.width;
  header.height = grid.bottom - grid.top;
  try {
    const ctx = header.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, header.width, header.height);
    const margin = Math.max(2, Math.round(header.height * 0.08));
    for (let i = 0; i < 9; i++) {
      const x = Math.ceil(grid.dividers[i]) + margin;
      const width = Math.floor(grid.dividers[i + 1]) - x - margin;
      const height = header.height - margin * 2;
      if (width > 0 && height > 0) {
        ctx.drawImage(canvas, x, grid.top + margin, width, height, x, margin, width, height);
      }
    }
    await worker.setParameters({ tessedit_pageseg_mode: psm });
    const { data } = await worker.recognize(header, {}, { blocks: true, text: false });
    return hasGridHeadings(data.blocks, { ...grid, top: 0, bottom: header.height });
  } finally {
    header.width = header.height = 0;
  }
}

// OCR the columns independently. This keeps the language model from treating
// serials as prices, and stops touching letters in adjacent cells merging.
async function readGridColumns(worker, body, grid, modes, source, currency) {
  const psm = modes.SINGLE_BLOCK;
  await worker.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: '' });
  const { data: dense } = await worker.recognize(body, {}, { blocks: true, text: false });
  const words = ocrWords(dense.blocks).filter(
    (w) => (w.bbox.x0 + w.bbox.x1) / 2 < grid.dividers[1],
  );
  const anchors = [...words];
  const pad = 12;
  const strip = document.createElement('canvas');
  try {
    for (let i = 1; i < 9; i++) {
      const left = Math.round(grid.dividers[i]);
      const right = i === 8 ? body.width : Math.round(grid.dividers[i + 1]);
      strip.width = right - left + pad * 2;
      strip.height = body.height + pad * 2;
      const ctx = strip.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, strip.width, strip.height);
      ctx.drawImage(body, left, 0, right - left, body.height, pad, pad, right - left, body.height);
      await worker.setParameters({
        tessedit_pageseg_mode: psm,
        tessedit_char_whitelist: columnCharacters[i],
      });
      const { data } = await worker.recognize(strip, {}, { blocks: true, text: false });
      for (const w of ocrWords(data.blocks)) {
        const { x0, x1, y0, y1 } = w.bbox;
        words.push({
          ...w,
          bbox: { x0: x0 + left - pad, x1: x1 + left - pad, y0: y0 - pad, y1: y1 - pad },
        });
      }
    }
    const table = readOcrTable([{ paragraphs: [{ lines: [{ words }] }] }], [], grid, currency);
    return await refineGridCells(worker, source, grid, table, anchors, modes.SINGLE_LINE);
  } finally {
    strip.width = strip.height = 0;
  }
}

// One PDF.js document and one local language worker per run, including batch OCR.
async function recognizePages(file, number, options = {}) {
  const {
    dpi = 216,
    onProgress,
    onPage,
    pageNumbers,
    onResult,
    signal,
    session,
    concurrency = 1,
  } = options;
  const [{ createWorker, OEM, PSM }, pdfjs, { default: pdfWorker }] = await Promise.all([
    import('tesseract.js'),
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;
  const owned = session ?? createPdfSession(file);
  const started = performance.now();
  const metrics = { workers: 0, workerInitMs: 0, recognizeCalls: 0, renderMs: 0, pages: [] };
  try {
    const doc = await owned.open(pdfjs);
    signal?.throwIfAborted();
    const selected = [
      ...new Set(
        number !== null
          ? [number]
          : (pageNumbers ?? Array.from({ length: doc.numPages }, (_, i) => i + 1)),
      ),
    ].sort((a, b) => a - b);
    if (selected.some((n) => !Number.isInteger(n) || n < 1 || n > doc.numPages)) {
      throw new Error(`Chọn số trang từ 1 đến ${doc.numPages}.`);
    }
    const assets = new URL(import.meta.env.BASE_URL + 'ocr-assets/', location.origin).href;
    let totalRows = 0;
    const pages = await processOcrQueue(selected, concurrency, async (take) => {
      let worker;
      try {
        for (let job = take(); job; job = take()) {
          signal?.throwIfAborted();
          const n = job.number;
          onPage?.(n, doc.numPages, totalRows);
          let page, result;
          const stat = { page: n, calls: 0, renderMs: 0 };
          const begin = performance.now();
          try {
            page = await doc.getPage(n);
            if (!worker) {
              const init = performance.now();
              worker = await createWorker('eng', OEM.LSTM_ONLY, {
                workerPath: assets + 'worker.min.js',
                corePath: assets + 'tesseract-core-lstm.wasm.js',
                langPath: assets,
                cacheMethod: 'none',
                ...(onProgress && { logger: onProgress }),
              });
              metrics.workers++;
              metrics.workerInitMs += performance.now() - init;
            }
            const invoke = (operation) => (signal ? abortable(signal, operation) : operation());
            const engine = {
              setParameters: (...args) => invoke(() => worker.setParameters(...args)),
              recognize: (...args) => {
                stat.calls++;
                return invoke(() => worker.recognize(...args));
              },
              render: async (args) => {
                const from = performance.now();
                const render = page.render(args);
                const cancel = () => render.cancel();
                signal?.addEventListener('abort', cancel, { once: true });
                try {
                  await render.promise;
                } finally {
                  signal?.removeEventListener('abort', cancel);
                  stat.renderMs += performance.now() - from;
                }
              },
            };
            result = await recognizePage(page, engine, PSM, pdfjs, dpi, options);
            suggestOcrModels(result.rows, options.brands, options.models);
            signal?.throwIfAborted();
          } catch (error) {
            if (number !== null || signal?.aborted) {
              throw error;
            }
            await worker?.terminate();
            worker = null;
            result = { rows: [], warning: `Lỗi khi đọc trang: ${error.message || error}` };
          } finally {
            page?.cleanup?.();
          }
          metrics.recognizeCalls += stat.calls;
          metrics.renderMs += stat.renderMs;
          metrics.pages.push({ ...stat, elapsedMs: performance.now() - begin });
          const value = { page: n, ...result };
          totalRows += result.rows.length;
          job.complete(value);
          onResult?.(value);
        }
      } finally {
        await worker?.terminate();
      }
    });
    metrics.elapsedMs = performance.now() - started;
    if (number !== null) {
      return { ...pages[0], metrics };
    }
    return {
      totalPages: doc.numPages,
      totalRows,
      pagesToReview: pages.filter((p) => p.warning).map((p) => p.page),
      pages,
      metrics,
    };
  } finally {
    if (!session) {
      await owned.dispose();
    }
  }
}

async function abortable(signal, operation) {
  signal.throwIfAborted();
  let abort;
  const interrupted = new Promise((_, reject) => {
    abort = () => reject(signal.reason);
  });
  signal.addEventListener('abort', abort, { once: true });
  try {
    return await Promise.race([interrupted, operation()]);
  } finally {
    signal.removeEventListener('abort', abort);
  }
}

export function recognizeImportPage(file, number, options) {
  return recognizePages(file, Number(number), options);
}

export function recognizeImportDocument(file, options) {
  return recognizePages(file, null, options);
}

export async function loadImportOcrCatalog() {
  const { brandService, instrumentModelService } = await import('../api/masterDataService.js');
  const [brands, models] = await Promise.allSettled([
    brandService.getAll(),
    instrumentModelService.getAll(),
  ]);
  return {
    brands: brands.status === 'fulfilled' && Array.isArray(brands.value) ? brands.value : [],
    models: models.status === 'fulfilled' && Array.isArray(models.value) ? models.value : [],
    incomplete: brands.status === 'rejected' || models.status === 'rejected',
  };
}

async function recognizePage(page, worker, PSM, pdfjs, dpi, options) {
  const canvas = document.createElement('canvas');
  try {
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(dpi / 72, Math.sqrt(12_000_000 / (base.width * base.height)));
    const viewport = page.getViewport({ scale });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      tessedit_char_whitelist: '',
    });
    const dense = await readDenseScan(page, pdfjs, worker, PSM, checkGridHeader, options);
    if (dense) {
      return dense;
    }
    await worker.render({ canvas, viewport });
    const headerGrid = page.pageNumber === 1 ? findOcrGrid(canvas) : null;
    const header =
      page.pageNumber === 1
        ? await readOcrHeader(
            canvas,
            headerGrid?.bottom ?? canvas.height * 0.45,
            worker,
            PSM,
            headerGrid,
          )
        : undefined;
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      tessedit_char_whitelist: '',
    });
    const { data } = await worker.recognize(
      canvas,
      { rotateAuto: true },
      { blocks: true, text: false },
    );
    const table = readOcrTable(data.blocks, data.blocks, null, options.currency);
    if (table.rows.length) {
      return {
        ...table,
        header,
        rows: table.rows.map((row) => ({
          ...row,
          sourcePosition:
            Math.abs(data.rotateRadians || 0) < 0.02 ? row.rowY / canvas.height : undefined,
        })),
      };
    }
    // Sparse segmentation separates split headings better, but often drops
    // isolated row numbers. Reuse the dense pass for the table body.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const sparse = await worker.recognize(
      canvas,
      { rotateRadians: data.rotateRadians },
      { blocks: true, text: false },
    );
    const sparseTable = readOcrTable(data.blocks, sparse.data.blocks, null, options.currency);
    if (sparseTable.rows.length) {
      return {
        ...sparseTable,
        header,
        rows: sparseTable.rows.map((row) => ({
          ...row,
          sourcePosition:
            Math.abs(data.rotateRadians || 0) < 0.02 ? row.rowY / canvas.height : undefined,
        })),
      };
    }
    const grid = findOcrGrid(canvas);
    if (!grid || !(await checkGridHeader(worker, canvas, grid, PSM.SPARSE_TEXT))) {
      return { ...sparseTable, header };
    }
    const body = document.createElement('canvas');
    const native = document.createElement('canvas');
    body.width = canvas.width;
    body.height = grid.end - grid.bottom;
    try {
      body.getContext('2d').drawImage(canvas, 0, -grid.bottom);
      let source = { canvas: body, xScale: 1, yScale: 1, offset: 0 };
      // A small, full-page scan can be resampled twice at OCR resolution.
      // Render it at its original size for an independent cell reading.
      const ops = await page.getOperatorList();
      const images = ops.argsArray.filter((_, i) => ops.fnArray[i] === pdfjs.OPS.paintImageXObject);
      if (images.length === 1) {
        const [, w, h] = images[0];
        const ratio = w / canvas.width;
        if (ratio > 0 && ratio < 0.95 && Math.abs(h / canvas.height / ratio - 1) < 0.015) {
          const view = page.getViewport({ scale: w / base.width });
          native.width = w;
          native.height = Math.round(view.height);
          await worker.render({ canvas: native, viewport: view });
          source = {
            canvas: native,
            xScale: ratio,
            yScale: native.height / canvas.height,
            offset: grid.bottom,
          };
        }
      }
      const table = await readGridColumns(worker, body, grid, PSM, source, options.currency);
      return {
        ...table,
        header,
        rows: table.rows.map((row) => ({
          ...row,
          sourcePosition: (grid.bottom + row.rowY) / canvas.height,
        })),
      };
    } finally {
      body.width = body.height = native.width = native.height = 0;
    }
  } finally {
    canvas.width = canvas.height = 0;
  }
}
