import { extractSalesContractPdfRows, parseSalesContractPdfRow } from './salesContractPdfText.js';
import { parseOcrHeader } from './pdfOcrHeader.js';
import {
  getImportItemCondition,
  getImportItemTotals,
  isImportPiano,
  manualImportRequiredFields,
  markImportChanges,
  normalizeDetectedImportItem,
  parseItemEdit,
  pianoFields,
  readImportCondition,
} from './importItemDraft.js';

// Keep PDF page/row identities in a session-only sidecar. Business items retain
// the shape used by reconciliation, API payloads and historical documents.
export async function readImportPdf(pdfjs, file, parseLines, onProgress, session) {
  const task = session
    ? null
    : pdfjs.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        isEvalSupported: false,
        useSystemFonts: true,
      });
  try {
    const doc = await (session ? session.open(pdfjs) : task.promise);
    const lines = [],
      origins = [],
      pages = [],
      rows = [];
    let hasTable = false;
    for (let number = 1; number <= doc.numPages; number++) {
      if (onProgress?.(number, doc.numPages) === false) {
        throw new Error('Đã hủy phiên nhập PDF.');
      }
      const result = { number, reason: '', status: 'read', classification: 'NATIVE_TEXT_USABLE' };
      let page;
      try {
        page = await doc.getPage(number);
        const viewport = page.getViewport?.({ scale: 1 });
        if (viewport?.width && viewport.height) {
          result.aspect = viewport.width / viewport.height;
        }
        const pageRows = extractSalesContractPdfRows((await page.getTextContent()).items);
        let previousNo = null;
        for (const { line, x, y, height } of pageRows) {
          if (/^\d+[\t ]/.test(line)) {
            try {
              const item = parseSalesContractPdfRow(line);
              if (!item) {
                result.reason = 'Có dòng chưa xác định được đầy đủ các cột.';
              } else {
                hasTable = true;
                if (previousNo != null && item.no !== previousNo + 1) {
                  result.reason = 'Số thứ tự của các dòng không liên tục.';
                }
                previousNo = item.no;
              }
            } catch {
              result.reason =
                'Có dòng chưa đọc được số lượng hoặc đơn giá. Kiểm tra và bổ sung dòng này.';
              continue;
            }
          }
          lines.push(line);
          // PDF text coordinates refer to the baseline, not the center of the printed line.
          const point = viewport?.convertToViewportPoint(x, y + height * 0.35);
          origins.push({
            page: number,
            sourcePosition: point
              ? Math.max(0, Math.min(1, point[1] / viewport.height))
              : undefined,
          });
        }
        if (!pageRows.length) {
          result.reason = 'Trang không có lớp chữ đọc được.';
          result.classification = 'NO_TEXT';
        }
        if ((!pageRows.length || !result.reason) && page.getOperatorList) {
          const { fnArray, argsArray } = await page.getOperatorList();
          const imageOps = [
            pdfjs.OPS.paintImageXObject,
            pdfjs.OPS.paintInlineImageXObject,
            pdfjs.OPS.paintImageXObjectRepeat,
            pdfjs.OPS.paintImageMaskXObject,
          ].filter(Number.isInteger);
          const hasImage = fnArray.some((op) => imageOps.includes(op));
          if (!pageRows.length && hasImage) {
            result.classification = 'SCAN_NO_TEXT';
          }
          let largeImage = false;
          if (session && previousNo !== null && argsArray && hasImage) {
            const view = page.getViewport({ scale: 1 });
            const stack = [];
            let area = 1;
            for (const [i, op] of fnArray.entries()) {
              if (op === pdfjs.OPS.save) {
                stack.push(area);
              }
              if (op === pdfjs.OPS.restore) {
                area = stack.pop() ?? 1;
              }
              if (op === pdfjs.OPS.transform) {
                const [a, b, c, d] = argsArray[i];
                area *= Math.abs(a * d - b * c);
              }
              if (imageOps.includes(op) && area > view.width * view.height * 0.15) {
                largeImage = true;
              }
            }
          }
          if (pageRows.length && hasImage && (!session || previousNo === null || largeImage)) {
            result.reason = 'Trang có hình ảnh. Kiểm tra phần bảng có thể chưa được đọc.';
          }
          if (
            session &&
            previousNo === null &&
            !result.reason &&
            /terms and conditions|điều khoản|bank details/i.test(
              pageRows.map((row) => row.line).join(' '),
            )
          ) {
            result.nonGoods = true;
          }
        }
      } catch {
        result.classification = 'ANALYSIS_FAILED';
        result.reason = 'Không thể đọc hết nội dung trang.';
      } finally {
        page?.cleanup?.();
      }
      pages.push(result);
    }
    const manualHeader = !hasTable || !origins.some((origin) => origin.page === 1);
    const draft = parseLines(lines, {
      manualHeader,
      onItem: (index, item) => {
        if (!lines[index].includes('\t')) {
          // The legacy text parser guesses quantity and price for unaligned columns.
          item.quantity = null;
          const price = lines[index].match(/[¥￥$]\s*([\d,]+(?:\.\d+)?)\s*$/);
          item.price = price ? Number(price[1].replace(/,/g, '')) : null;
        }
        rows.push({ ...origins[index], id: rows.length + 1, method: 'text' });
      },
    });
    const populated = new Set(rows.map((row) => row.page));
    for (const page of pages) {
      if (!populated.has(page.number) && !page.nonGoods) {
        page.reason ||= 'Chưa đọc được bảng hàng trên trang.';
      }
      if (page.reason && page.classification === 'NATIVE_TEXT_USABLE') {
        page.classification = 'TEXT_LAYER_INCOMPLETE';
      }
      if (page.reason) {
        page.status = 'pending';
      }
    }
    // Use an explicit document amount in the same currency; a subtotal or page
    // carry-forward cannot serve as the expected amount for the entire document.
    const totals = lines
      .filter((line) => /^(?:GRAND\s+)?TOTAL\s*:/i.test(line))
      .map((line) => line.match(/([¥￥$])\s*([\d,]+(?:\.\d+)?)\s*$/))
      .filter(Boolean);
    const total = totals.length === 1 ? totals[0] : null;
    const printedAmount =
      total && draft.currency === (total[1] === '$' ? 'USD' : 'JPY')
        ? Number(total[2].replace(/,/g, ''))
        : null;
    const firstPageLines = lines.filter((_, index) => origins[index].page === 1);
    const { number, date, sellerName, currency, buyerName, buyerTaxCode } =
      parseOcrHeader(firstPageLines);
    const defaultItemCondition = readDocumentItemCondition(firstPageLines);
    return {
      ...draft,
      ...getImportItemTotals(draft.items),
      pdfReview: {
        pages,
        rows,
        nextId: rows.length + 1,
        manualHeader,
        headerTextFields: { number, date, sellerName, currency, buyerName, buyerTaxCode },
        defaultItemCondition,
        printedAmount,
        confirmOnSave: Boolean(session?.confirmOnSave),
      },
    };
  } catch (error) {
    if (error.name === 'PasswordException') {
      throw new Error('PDF cần mật khẩu. Hãy chọn bản PDF đã mở khóa.');
    }
    if (error.name === 'InvalidPDFException') {
      throw new Error('PDF bị hỏng hoặc không đúng định dạng. Hãy chọn lại file.');
    }
    throw error;
  } finally {
    await task?.destroy?.();
  }
}

export function invalidImportFields(item, row) {
  const manual = row?.method === 'manual';
  const required = manual && isImportPiano(item) ? manualImportRequiredFields : ['usedInstrument'];
  const fields = required.filter(
    (field) => parseItemEdit(field, String(item[field] ?? ''), manual).error,
  );
  if (!Number.isSafeInteger(Number(item.quantity)) || Number(item.quantity) < 1) {
    fields.push('quantity');
  }
  if (
    item.price == null ||
    String(item.price).trim() === '' ||
    !Number.isFinite(Number(item.price)) ||
    Number(item.price) < 0
  ) {
    fields.push('price');
  }
  return fields;
}

export function needsPageReview(page, review) {
  return page.status === 'pending' && !(review.confirmOnSave && page.ocrComplete);
}

function pendingImportPages(draft) {
  const review = draft?.pdfReview;
  if (!review) return [];
  const pagesWithAdditions = new Set(
    review.rows.filter((row) => row.pendingAddition).map((row) => row.page),
  );
  return review.pages.filter((page) =>
    pagesWithAdditions.has(page.number) ||
    (draft.importChangesPending ? page.status === 'pending' : needsPageReview(page, review)),
  );
}

export function hasUnconfirmedImportChanges(draft) {
  return Boolean(draft?.importChangesPending || pendingImportPages(draft).length);
}

export function importRecognitionError(draft) {
  const invoice = 'invoiceNo' in draft;
  const numberField = invoice ? 'invoiceNo' : 'contractNo';
  const dateField = invoice ? 'invoiceDate' : 'contractDate';
  const review = draft.pdfReview;
  const headerFields = [
    [numberField, 'number', invoice ? 'số hóa đơn hoặc số hợp đồng' : 'số hợp đồng'],
    [dateField, 'date', invoice ? 'ngày hóa đơn' : 'ngày ký'],
    ['sellerName', 'sellerName', 'bên bán'],
    ['currency', 'currency', 'tiền tệ'],
    ['buyerName', 'buyerName', 'bên mua'],
    ['buyerTaxCode', 'buyerTaxCode', 'mã số thuế'],
  ];
  const hasRecognizedHeader = headerFields.some(([field, key]) => {
    if (review?.headerTextFields) {
      return Boolean(review.headerTextFields[key] || review.headerOcr?.[key]);
    }
    const value = key === 'number' && 'importSourceNumber' in draft
      ? draft.importSourceNumber
      : draft[field];
    return Boolean(String(value ?? '').trim());
  });
  const missing = [];
  if (!hasRecognizedHeader) {
    missing.push(`toàn bộ thông tin phần đầu (${headerFields.map(([, , label]) => label).join(', ')})`);
  }
  if (!draft.items?.length) missing.push('danh sách hàng hóa');
  if (!missing.length) return '';
  const document = invoice ? 'Commercial Invoice' : 'Sales Contract';
  return `Chưa nhận dạng được ${missing.join(' và ')}. Vui lòng kiểm tra lại file ${document}.`;
}

function readDocumentItemCondition(lines) {
  const heading = lines.find(
    (line) => /\b(?:NEW|USED)\s+INSTRUMENT\b/i.test(line) || /^(?:NEW|USED)(?:\s+PRICE)?$/i.test(line.trim()),
  );
  return readImportCondition(heading);
}

export async function requireRecognizedImport(draft, session, onProgress) {
  let error = importRecognitionError(draft);
  const pages = session?.autoOcr && error ? getAutomaticOcrPages(draft) : [];
  if (pages.length) {
    const { loadImportOcrCatalog, recognizeImportDocument } = await import('./pdfPageOcr.js');
    const { brands, models } = await loadImportOcrCatalog();
    const { signal } = session;
    signal.throwIfAborted();
    await recognizeImportDocument(session.file, {
      session,
      signal,
      pageNumbers: pages,
      brands,
      models,
      currency: draft.currency,
      onPage: onProgress,
      onResult(result) {
        draft = mergeImportOcrPage(draft, result.page, result);
      },
    });
    error = importRecognitionError(draft);
  }
  if (error) throw new Error(error);
  const review = draft.pdfReview;
  const conditionFromPdf = review &&
    (review.defaultItemCondition || readDocumentItemCondition(review.headerOcr?.text?.split('\n') || []));
  const items = draft.items.map((item) => normalizeDetectedImportItem(
    item,
    review ? readImportCondition(item.usedInstrument) || conditionFromPdf : item.condition,
  ));
  return {
    ...draft,
    items,
    ...getImportItemTotals(items),
    ...('condition' in draft && { condition: getImportItemCondition(items) }),
  };
}

export function importReviewIssue(draft, { ignoreConfirmation = false } = {}) {
  if (!draft) {
    return '';
  }
  if (!draft.items?.length) {
    return 'Cần ít nhất một dòng hàng để lưu chứng từ.';
  }
  if (!draft.pdfReview) {
    return !ignoreConfirmation && draft.importChangesPending
      ? 'Cần xác nhận thay đổi trước khi lưu.'
      : '';
  }
  const { rows } = draft.pdfReview;
  const number = 'invoiceNo' in draft ? draft.invoiceNo : draft.contractNo;
  if (('invoiceNo' in draft || 'contractNo' in draft) && !number?.trim()) {
    return 'Điền số chứng từ theo bản gốc.';
  }
  if (
    !draft.sellerName?.trim() ||
    !draft.currency?.trim() ||
    !(draft.contractDate || draft.invoiceDate)
  ) {
    return 'Điền bên bán, ngày chứng từ và tiền tệ theo PDF gốc.';
  }
  for (const [index, item] of draft.items.entries()) {
    const fields = invalidImportFields(item, rows[index]);
    if (fields.length) {
      const labels = fields.map((field) => pianoFields[field].toLowerCase()).join(', ');
      return `Trang ${rows[index].page}, dòng ${index + 1}: kiểm tra ${labels}.`;
    }
  }
  if (ignoreConfirmation) return '';
  const pending = pendingImportPages(draft);
  if (pending.length) {
    return `Cần rà soát trang ${pending.map((page) => page.number).join(', ')} trước khi lưu.`;
  }
  return draft.importChangesPending ? 'Cần xác nhận thay đổi trước khi lưu.' : '';
}

export function confirmImportChanges(draft) {
  if (!draft || importReviewIssue(draft, { ignoreConfirmation: true })) return draft;
  const { importChangesPending, ...confirmed } = draft;
  if (!draft.pdfReview) return confirmed;
  const pagesWithItems = new Set(draft.pdfReview.rows.map((row) => row.page));
  const pagesToConfirm = new Set(pendingImportPages(draft).map((page) => page.number));
  if ('condition' in draft && draft.pdfReview.rows.some((row) => row.pendingAddition)) {
    confirmed.condition = getImportItemCondition(draft.items);
  }
  return {
    ...confirmed,
    pdfReview: {
      ...draft.pdfReview,
      pages: draft.pdfReview.pages.map((page) =>
        page.status === 'pending' || pagesToConfirm.has(page.number)
          ? { ...page, status: pagesWithItems.has(page.number) ? 'reviewed' : 'empty' }
          : page,
      ),
      rows: draft.pdfReview.rows.map((row) => {
        if (!row.pendingAddition) return row;
        const { pendingAddition, ...confirmedRow } = row;
        return confirmedRow;
      }),
    },
  };
}

export function getImportRowNumbers(draft) {
  const rows = draft.pdfReview?.rows ?? [];
  let originalCount = 0;
  let maxNumber = 0;
  draft.items.forEach((item, index) => {
    if (rows[index]?.method === 'manual') return;
    originalCount++;
    const number = Number(item.no);
    if (Number.isSafeInteger(number)) maxNumber = Math.max(maxNumber, number);
  });
  let nextNumber = Math.max(maxNumber, originalCount) + 1;
  return draft.items.map((item, index) =>
    rows[index]?.method === 'manual' ? nextNumber++ : item.no,
  );
}

export function withoutPdfReview(draft) {
  const { pdfReview, importChangesPending, importSourceNumber, ...document } = draft;
  if (pdfReview?.rows.some((row) => row.method === 'manual')) {
    const numbers = getImportRowNumbers(draft);
    document.items = document.items.map((item, index) =>
      pdfReview.rows[index]?.method === 'manual' ? { ...item, no: numbers[index] } : item,
    );
  }
  return document;
}

export function changeImportRow(draft, number, removeIndex) {
  const isAdding = removeIndex == null;
  const isDiscardingAddition = !isAdding && draft.pdfReview.rows[removeIndex].pendingAddition;
  const next = isAdding || isDiscardingAddition ? draft : markImportChanges(draft, number);
  let review = next.pdfReview;
  const rows = [...review.rows],
    items = [...next.items];
  if (isAdding) {
    const after = rows.findIndex((row) => row.page > number);
    const index = after < 0 ? rows.length : after;
    rows.splice(index, 0, { page: number, id: review.nextId, method: 'manual', pendingAddition: true });
    items.splice(index, 0, {
      usedInstrument: '',
      maker: '',
      modelNo: '',
      serialNo: '',
      condition: '',
      category: 'ACCESSORY',
      year: null,
      origin: '',
      quantity: null,
      price: null,
      manuallyReviewed: true,
    });
  } else {
    if (!isDiscardingAddition) {
      const removed = {
        key: rows[removeIndex].ocrKey,
        no: items[removeIndex].no,
        serial: items[removeIndex].serialNo,
      };
      review = {
        ...review,
        pages: review.pages.map((page) =>
          page.number === number ? { ...page, removedRows: [...(page.removedRows || []), removed] } : page,
        ),
      };
    }
    rows.splice(removeIndex, 1);
    items.splice(removeIndex, 1);
  }
  return {
    ...next,
    items,
    ...getImportItemTotals(items),
    pdfReview: { ...review, rows, nextId: isAdding ? review.nextId + 1 : review.nextId },
  };
}

export function mergeImportOcrPage(draft, number, result) {
  if (number === 1 && result.header) {
    const dateField = 'invoiceDate' in draft ? 'invoiceDate' : 'contractDate';
    const values = { ...result.header, [dateField]: result.header.date };
    const updates = {};
    for (const field of [dateField, 'sellerName', 'buyerName', 'buyerTaxCode', 'currency']) {
      if (!draft[field] && values[field] && !draft.pdfReview.headerEdited?.[field]) {
        updates[field] = values[field];
      }
    }
    draft = { ...draft, ...updates, pdfReview: { ...draft.pdfReview, headerOcr: result.header } };
  }
  const review = draft.pdfReview;
  const page = review.pages.find((p) => p.number === number);
  if (!page) {
    return draft;
  }
  const entries = review.rows.map((meta, i) => ({ meta, item: draft.items[i] }));
  const local = entries.filter((e) => e.meta.page === number);
  const matched = new Set();
  const occurrences = new Map();
  let nextId = review.nextId;
  const conditionFromPdf = review.defaultItemCondition ||
    readDocumentItemCondition(review.headerOcr?.text?.split('\n') || []);
  for (const row of result.rows) {
    const item = normalizeDetectedImportItem(
      row.item,
      readImportCondition(row.item.usedInstrument) || conditionFromPdf,
    );
    const occurrence = occurrences.get(item.no) || 0;
    occurrences.set(item.no, occurrence + 1);
    const key = row.sourceRow != null ? 'row/' + row.sourceRow : item.no + '/' + occurrence;
    if (
      page.removedRows?.some((r) =>
        r.key
          ? r.key === key
          : (r.no != null && r.no === item.no) || (r.serial && r.serial === item.serialNo),
      )
    ) {
      continue;
    }
    const available = local.filter((e) => !matched.has(e));
    let entry = available.find((e) => e.meta.ocrKey === key);
    entry ||= available.find((e) => item.serialNo && e.item.serialNo === item.serialNo);
    entry ||= available.find((e) => !e.meta.ocrKey && e.item.no === item.no);
    if (!entry) {
      entry = { meta: { id: nextId++, page: number, method: 'ocr' }, item };
      local.push(entry);
    } else if (!entry.item.manuallyReviewed && entry.meta.method !== 'manual') {
      if (entry.meta.method === 'ocr') {
        entry.item = item;
      } else {
        const merged = { ...entry.item };
        for (const [field, value] of Object.entries(item)) {
          if (merged[field] == null || merged[field] === '') {
            merged[field] = value;
          }
        }
        entry.item = merged;
      }
    }
    entry.meta = {
      ...entry.meta,
      ocrKey: key,
      sourceRow: row.sourceRow,
      sourcePosition: entry.meta.sourcePosition ?? row.sourcePosition,
      cells: row.cells,
      reviewFields: row.reviewFields,
    };
    matched.add(entry);
  }
  if (local.every((e) => e.meta.sourceRow != null)) {
    local.sort((a, b) => a.meta.sourceRow - b.meta.sourceRow);
  } else if (!local.some((e) => e.meta.sourceRow != null)) {
    local.sort((a, b) => (a.item.no ?? Infinity) - (b.item.no ?? Infinity));
  }
  const ordered = [
    ...entries.filter((e) => e.meta.page < number),
    ...local,
    ...entries.filter((e) => e.meta.page > number),
  ];
  const items = ordered.map((e) => e.item);
  const pages = review.pages.map((p) =>
    p.number === number
      ? {
          ...p,
          status: 'pending',
          ocrAttempted: true,
          ocrComplete:
            result.rows.length > 0 &&
            !result.warning &&
            local.every(
              (e) =>
                e.item.quantity > 0 &&
                e.item.price != null &&
                !Object.values(e.meta.cells || {}).some(
                  (c) => c.alternative || c.suggestions?.length,
                ),
            ),
          reason: result.warning || 'Đã nhận dạng. Đối chiếu với PDF gốc trước khi xác nhận.',
        }
      : p,
  );
  return {
    ...draft,
    items,
    ...getImportItemTotals(items),
    pdfReview: { ...review, nextId, pages, rows: ordered.map((e) => e.meta) },
  };
}

export function hasScannedPdfContent(review) {
  return Boolean(
    review &&
    (review.manualHeader ||
      review.headerOcr ||
      review.pages?.some((page) => page.classification === 'SCAN_NO_TEXT' || page.ocrAttempted) ||
      review.rows?.some((row) => row.method === 'ocr')),
  );
}

export function getOcrPages(draft) {
  return (draft?.pdfReview?.pages || []).filter(
    (page) => page.classification === 'SCAN_NO_TEXT' && !page.nonGoods,
  );
}

export function getAutomaticOcrPages(draft) {
  return getOcrPages(draft)
    .filter((page) => !page.ocrAttempted)
    .map((page) => page.number);
}
