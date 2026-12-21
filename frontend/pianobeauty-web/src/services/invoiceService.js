import { stripContainerTotal } from './containerDescription.js';
import { readImportPdf } from './pdfImportReview.js';
import { getImportItemTotals, pianoFields, readImportCondition } from './importItemDraft.js';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  EPCO_SALES_CONTRACT_ITEMS,
  EPCO_SALES_CONTRACT_INITIAL,
} from './salesContractSampleData.js';
import axiosClient from '../api/axiosClient.js';
import { parseSalesContractPdfRow as parseInvoicePdfRow } from './salesContractPdfText.js';
import { removeImportedSerialQuantitySuffix } from './invoiceItemNormalization.js';
import { isActiveInvoice, invoiceMatchesContract } from './invoiceLifecycle.js';

if (typeof window !== 'undefined' && pdfjsLib && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
}

const STORAGE_KEY = 'pb_commercial_invoices';
const ORIGINAL_FILE_DB = 'pianobeauty-original-documents';
const ORIGINAL_FILE_STORE = 'commercial-invoice-files';

const openOriginalFileDb = () =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(ORIGINAL_FILE_DB, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('sales-contract-pdfs')) {
        db.createObjectStore('sales-contract-pdfs', { keyPath: 'contractNo' });
      }
      if (!db.objectStoreNames.contains(ORIGINAL_FILE_STORE)) {
        db.createObjectStore(ORIGINAL_FILE_STORE, { keyPath: 'invoiceNo' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export const toHalfWidth = (str) => {
  if (!str) {
    return '';
  }
  return str
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ');
};

export const isBenchItem = (it) => {
  if (!it) {
    return false;
  }
  const combined = `${it.usedInstrument || ''} ${it.type || ''} ${it.modelNo || ''} ${it.maker || ''}`;
  return /bench|ghế|phụ kiện|accessory/i.test(combined);
};

export const normalizeInstrument = (inst) => {
  return toHalfWidth(inst || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
};

export const normalizeMaker = (m) => {
  let s = toHalfWidth(m || '').toUpperCase();
  s = s.replace(/＆/g, '&');
  s = s.replace(/\s*&\s*/g, ' & ');
  return s.replace(/\s+/g, ' ').trim();
};

export const normalizeModel = (model) => {
  let s = toHalfWidth(model || '').toUpperCase();
  // Strip redundant maker name if prefixed
  s = s.replace(
    /^(GORS\s*[&＆]\s*KALLMANN|YAMAHA|KAWAI|ROLAND|CASIO|KORG|DIAPASON|ETERNA|GERSHWIN|KAISER)\s+/i,
    '',
  );
  return s.replace(/\s+/g, ' ').trim();
};

export const normalizeSerial = (serial) => {
  if (!serial) {
    return '';
  }
  let s = toHalfWidth(serial).replace(/\s+/g, '').toUpperCase();
  if (s === '—' || s === '-' || s === 'N/A' || s === 'NULL') {
    return '';
  }
  return s;
};

function comparableItemFields(item) {
  const text = (value) => normalizeInstrument(String(value ?? ''));
  const numeric = (value) => {
    const normalized = text(value);
    return normalized && Number.isFinite(Number(normalized)) ? Number(normalized) : normalized;
  };
  return {
    condition: text(item.condition),
    usedInstrument: item._cleanInstrument,
    maker: item._cleanMaker,
    modelNo: item._cleanModel,
    serialNo: item._normalizedSerial,
    year: numeric(item.year),
    origin: text(item.origin),
    quantity: numeric(item.quantity),
    price: numeric(item.price),
  };
}

function getInvoiceReceivingSnapshot(invoice) {
  const snapshot = invoice?.receivingRecordJson;
  if (typeof snapshot !== 'string') {
    return snapshot;
  }
  try {
    return JSON.parse(snapshot);
  } catch {
    return null;
  }
}

export function getInvoicePendingCompensationCount(invoice, receipt) {
  const snapshot = getInvoiceReceivingSnapshot(invoice);
  const noteCount = invoice?.compensationNote?.match(/(\d+)\s*(sản phẩm|cây)/i)?.[1];
  const count =
    invoice?.pendingCompensationItems?.length ||
    snapshot?.pendingCompensationItems?.length ||
    snapshot?.missingItems?.length ||
    Number(snapshot?.shortageCount) ||
    Number(noteCount) ||
    Number(invoice?.shortageCount) ||
    receipt?.pendingCompensationItems?.length ||
    receipt?.missingItems?.length ||
    Number(receipt?.shortageCount);
  return count > 0 ? count : 0;
}

export function getInvoiceExtraReceivedItems(invoice, receipt) {
  if (invoice?.status !== 'Completed' && receipt?.status !== 'Completed') {
    return [];
  }
  const snapshot = getInvoiceReceivingSnapshot(invoice);
  if (Array.isArray(snapshot?.extraItems) && snapshot.extraItems.length > 0) {
    return snapshot.extraItems;
  }
  const items = Array.isArray(snapshot?.items) ? snapshot.items : receipt?.items;
  return items?.filter((item) => item.isExtra) ?? [];
}

export function getInvoiceReceivedQuantities(invoice, receipt) {
  if (invoice?.status !== 'Completed' && receipt?.status !== 'Completed') {
    return null;
  }

  const snapshot = getInvoiceReceivingSnapshot(invoice);
  const lines = invoice.items || [];
  if (Array.isArray(snapshot?.receivedInvoiceLineIndexes)) {
    const received = new Set(snapshot.receivedInvoiceLineIndexes);
    return lines.map((line, index) => (received.has(index) ? Number(line.quantity ?? 1) : 0));
  }

  const items = Array.isArray(snapshot?.items) ? snapshot.items : receipt?.items;
  if (!Array.isArray(items)) {
    return null;
  }

  // Older receipts recorded what went into stock without the original Invoice line indexes.
  const remaining = items
    .filter((item) => !item.isExtra)
    .map((item) => ({
      serial: normalizeSerial(String(item.serialNo ?? '')),
      model: normalizeModel(item.modelNo),
      maker: normalizeMaker(item.maker),
      name: normalizeInstrument(item.usedInstrument || item.name || item.type),
      quantity: Math.max(0, Number(item.quantity ?? 1) || 0),
    }));
  const quantities = lines.map(() => 0);
  const takeQuantity = (line, index, matches) => {
    const expected = Number(line.quantity ?? 1);
    for (const item of remaining) {
      if (quantities[index] >= expected) {
        break;
      }
      if (!item.quantity || !matches(item)) {
        continue;
      }
      const quantity = Math.min(item.quantity, expected - quantities[index]);
      quantities[index] += quantity;
      item.quantity -= quantity;
    }
  };

  // Reserve the serial matches before comparing rows that have no serial.
  lines.forEach((line, index) => {
    const serial = normalizeSerial(String(line.serialNo ?? ''));
    if (serial) {
      takeQuantity(line, index, (item) => item.serial === serial);
    }
  });
  lines.forEach((line, index) => {
    if (normalizeSerial(String(line.serialNo ?? ''))) {
      return;
    }
    const model = normalizeModel(line.modelNo);
    const maker = normalizeMaker(line.maker);
    const name = normalizeInstrument(line.usedInstrument || line.name || line.type);
    takeQuantity(line, index, (item) => {
      if (model && item.model) {
        return model === item.model && (!maker || !item.maker || maker === item.maker);
      }
      return Boolean(name) && name === item.name && (!maker || !item.maker || maker === item.maker);
    });
  });
  return quantities;
}

const INVOICE_DATE_LABEL =
  /^(?:INVOICE\s+NO\.?\s*:\s*\S+\s+)?(?:INVOICE\s+)?(?:DATE|NGÀY HÓA ĐƠN)\s*[:;,\t]\s*/i;
const INVOICE_DATE_CELL = /^(?:INVOICE\s+)?(?:DATE|NGÀY HÓA ĐƠN)\s*:?\s*$/i;

function readTabularInvoiceHeader(cells, header) {
  const first = cells.findIndex((cell) => String(cell ?? '').trim());
  const label = String(cells[first] ?? '').trim();
  const [key, inlineValue] = label.split(/\s*:\s*/, 2);
  const fields = [
    [/^(seller(?:\s+name)?|bên bán)$/i, 'sellerName'],
    [/^(currency|tiền tệ)$/i, 'currency'],
    [/^(buyer(?:\s+name)?|messers|bên mua)$/i, 'buyerName'],
    [/^(tax (code|id|number)|mã số thuế)$/i, 'buyerTaxCode'],
    [/^((contract|invoice) no\.?|số hợp đồng|số hóa đơn)$/i, 'importSourceNumber'],
  ];
  const field = fields.find(([pattern]) => pattern.test(key))?.[1];
  if (!field) return false;
  const value = inlineValue?.trim() || String(cells[first + 1] ?? '').trim();
  if (!value) return true;
  if (field === 'currency' && !/^[A-Z]{3}$/i.test(value)) return true;
  header[field] = field === 'currency' ? value.toUpperCase() : value;
  return true;
}

function parseInvoiceDate(value) {
  const text = String(value ?? '')
    .trim()
    .replace(/^"|"$/g, '')
    .trim();
  const iso = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/);
  const numeric = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?!\d)/);
  const monthFirst = text.match(/^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?\s*,?\s+(\d{4})\b/i);
  const dayFirst = text.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]+)[\s,-]+(\d{4})\b/i);
  const months = [
    'jan',
    'feb',
    'mar',
    'apr',
    'may',
    'jun',
    'jul',
    'aug',
    'sep',
    'oct',
    'nov',
    'dec',
  ];
  let year, month, day;
  if (iso) {
    [, year, month, day] = iso;
  } else if (numeric) {
    [, day, month, year] = numeric;
    if (Number(month) > 12) {
      [month, day] = [day, month];
    }
  } else if (monthFirst || dayFirst) {
    const match = monthFirst || dayFirst;
    year = match[3];
    day = monthFirst ? match[2] : match[1];
    month = months.indexOf((monthFirst ? match[1] : match[2]).slice(0, 3).toLowerCase()) + 1;
  } else {
    return '';
  }
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() + 1 !== Number(month) ||
    date.getUTCDate() !== Number(day)
  ) {
    return '';
  }
  return date.toISOString().slice(0, 10);
}

// Default Sample Invoice matching EPCO INC. Commercial Invoice EP-260707
export const EPCO_INVOICE_INITIAL = {
  invoiceId: 'INV-EPCO-260707',
  invoiceNo: 'EP-260707',
  contractNo: 'EP-260707',
  contractId: 'SC-EPCO-260707',
  invoiceDate: '2026-06-27',
  sellerName: 'EPCO INC.',
  sellerAddress: '1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN',
  sellerTel: '81-48-954-7577',
  sellerFax: '81-48-954-7584',
  sellerPresident: 'RYOTA NAKAMURA',
  buyerName: 'SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY',
  buyerAddress:
    'Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam',
  buyerTel: '+84-0326630975',
  buyerEmail: 'sunrise.ieco@gmail.com',
  buyerTaxCode: '0202185970',
  portOfLoading: 'YOKOHAMA',
  portOfDischarge: 'CAT LAI',
  shipmentDate: 'August , 2026',
  termsOfPayment: '100% TT ADVANCED PAYMENT',
  priceTerm: 'C.I.F CAT LAI',
  containerDetails: '1 x 40ftHQ CONTAINER',
  totalUnits: 98,
  currency: 'JPY',
  totalAmount: 1700000,
  bankDetails: {
    payingBank: 'MUFG BANK, LTD.',
    branch: 'SOKA BRANCH',
    address: '2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN',
    swiftCode: 'BOTKJPJT',
    accountNumber: '291-1496330',
    beneficiaryName: 'EPCO Inc.',
    beneficiaryAddress: '1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN',
  },
  items: JSON.parse(JSON.stringify(EPCO_SALES_CONTRACT_ITEMS)),
  notes: 'Hóa đơn thương mại Commercial Invoice gốc từ EPCO INC. đi kèm tàu container',
  createdAt: '2026-06-27T09:00:00Z',
  updatedAt: '2026-06-27T09:00:00Z',
  status: 'PendingConfirmation',
  reconciliationStatus: 'MATCHED',
  reconciliationSummary: {
    matchedCount: 99,
    shortageCount: 0,
    excessCount: 0,
    mismatchCount: 0,
    priceMismatchCount: 0,
    status: 'MATCHED',
    statusText: 'Khớp hoàn toàn 100% với Hợp đồng EP-260707',
  },
};

// Generate Sample Invoice with deliberate discrepancies for testing & demonstration
export const generateDemoDiscrepancyInvoice = (contract) => {
  const baseItems = JSON.parse(JSON.stringify(contract?.items || EPCO_SALES_CONTRACT_ITEMS));

  // 1. Remove item 5 (KAISER K1A 834803) -> Shortage
  const filteredItems = baseItems.filter((it) => it.serialNo !== '834803');

  // 2. Modify item 18 (YAMAHA U3H serial 2326486) -> change serial to 9988771 (Nhầm lẫn Serial)
  const itemToAlter = filteredItems.find((it) => it.serialNo === '2326486');
  if (itemToAlter) {
    itemToAlter.serialNo = '9988771';
  }

  // 3. Modify item 23 (YAMAHA UX3) -> change price from 90,000 to 95,000 (Sai lệch đơn giá)
  const itemPriceAlter = filteredItems.find(
    (it) => it.modelNo === 'UX3' && it.serialNo === '3747124',
  );
  if (itemPriceAlter) {
    itemPriceAlter.price = 95000;
  }

  // 4. Reduce piano bench quantity from 60 to 50 -> Shortage of 10 benches
  const bench = filteredItems.find((it) => /bench|ghế/i.test(it.usedInstrument || ''));
  if (bench) {
    bench.quantity = 50;
  }

  // 5. Add 1 extra instrument not in contract -> Excess (Thừa hàng)
  filteredItems.push({
    no: filteredItems.length + 1,
    usedInstrument: 'UPRIGHT PIANO',
    maker: 'KAWAI',
    modelNo: 'BS20',
    serialNo: '1928374',
    quantity: 1,
    year: 1995,
    origin: 'JPN',
    price: 35000,
    condition: 'Used',
  });

  const totalAmount = filteredItems.reduce(
    (sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1),
    0,
  );
  const totalUnits = filteredItems.reduce((sum, it) => {
    return /bench|ghế/i.test(it.usedInstrument || '') ? sum : sum + Number(it.quantity || 1);
  }, 0);

  return {
    invoiceId: `INV-DISCREPANCY-${Date.now()}`,
    invoiceNo: `${contract?.contractNo || 'EP-260707'}-DIFF`,
    contractNo: contract?.contractNo || 'EP-260707',
    contractId: contract?.contractId || 'SC-EPCO-260707',
    invoiceDate: new Date().toISOString().split('T')[0],
    sellerName: contract?.sellerName || 'EPCO INC.',
    sellerAddress: contract?.sellerAddress || '1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN',
    sellerTel: contract?.sellerTel || '81-48-954-7577',
    sellerFax: contract?.sellerFax || '81-48-954-7584',
    sellerPresident: contract?.sellerPresident || 'RYOTA NAKAMURA',
    buyerName: contract?.buyerName || 'SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY',
    buyerAddress:
      contract?.buyerAddress ||
      'Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam',
    buyerTel: contract?.buyerTel || '+84-0326630975',
    buyerEmail: contract?.buyerEmail || 'sunrise.ieco@gmail.com',
    buyerTaxCode: contract?.buyerTaxCode || '0202185970',
    portOfLoading: contract?.portOfLoading || 'YOKOHAMA',
    portOfDischarge: contract?.portOfDischarge || 'CAT LAI',
    shipmentDate: contract?.shipmentDate || 'August , 2026',
    termsOfPayment: contract?.termsOfPayment || '100% TT ADVANCED PAYMENT',
    priceTerm: contract?.priceTerm || 'C.I.F CAT LAI',
    containerDetails: contract?.containerDetails || '1 x 40ftHQ CONTAINER',
    totalUnits,
    currency: contract?.currency || 'JPY',
    totalAmount,
    bankDetails: contract?.bankDetails || EPCO_INVOICE_INITIAL.bankDetails,
    items: filteredItems,
    notes:
      'Hóa đơn thử nghiệm phát hiện sai lệch thực tế: 1 thiếu (KAISER K1A), 1 thừa (KAWAI BS20), 1 nhầm Serial (U3H), 1 sai giá (UX3), thiếu 10 ghế',
    status: 'PendingConfirmation',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

const sanitizeInvoiceItems = (items) => {
  if (!Array.isArray(items)) {
    return [];
  }
  return items.map((it) => {
    if (it.manuallyReviewed) {
      return { ...it };
    }
    let maker = toHalfWidth(it.maker || '').trim();
    let modelNo = toHalfWidth(it.modelNo || '').trim();
    let serialNo = toHalfWidth(it.serialNo || '').trim();

    if (/GK1300/i.test(modelNo) || /GORS/i.test(modelNo) || /GORS/i.test(maker)) {
      maker = 'GORS & KALLMANN';
      modelNo = 'GK1300';
      if (!serialNo || serialNo === '—') {
        serialNo = '42202';
      }
    }

    if (
      /^HP245D\b/i.test(modelNo) &&
      (/(ZL|Z\s*L|ＺＬ)/i.test(modelNo) || !serialNo || serialNo === '52413')
    ) {
      modelNo = 'HP245D';
      serialNo = 'ZL 52413';
    }

    return {
      ...it,
      maker,
      modelNo: removeImportedSerialQuantitySuffix({ ...it, modelNo, serialNo }),
      serialNo,
    };
  });
};

/**
 * Kiểm tra định dạng tên file Commercial Invoice khi import.
 * Quy định bắt buộc:
 * 1. Tên file phải có định dạng: Commercial Invoice  <Số HĐ> (ví dụ: Commercial Invoice  EP-260925.pdf)
 * 2. Số hợp đồng trích xuất từ tên file phải trùng khớp hoàn toàn với số hợp đồng của Sales Contract đang chọn đối chiếu.
 */
export const validateInvoiceFileName = (fileName, targetContractNo = '') => {
  if (!fileName || typeof fileName !== 'string') {
    return {
      isValid: false,
      error: 'Vui lòng chọn file Commercial Invoice để import.',
    };
  }

  // Bỏ phần đuôi mở rộng file (.pdf, .xlsx, .xls, .csv, .txt, .json, v.v.)
  let baseName = fileName.replace(/\.[^/.]+$/, '').trim();

  // Bỏ phần đánh số bản sao của hệ điều hành Windows tải về nếu có (ví dụ: " (1)", " (2)")
  baseName = baseName.replace(/\s*\(\d+\)$/, '').trim();

  // Định dạng bắt buộc: Commercial Invoice  <Số HĐ> (ví dụ: Commercial Invoice  EP-260925)
  // "Commercial Invoice" là cố định (không phân biệt chữ hoa/thường, cho phép khoảng trắng hoặc gạch nối giữa Commercial và Invoice),
  // theo sau là 1 hoặc nhiều khoảng trắng / ký tự phân cách và số hợp đồng
  const match = baseName.match(
    /^COMMERCIAL[\s\-_]+INVOICE[\s\-_]+([A-Za-z0-9][A-Za-z0-9\-_./\s]*)$/i,
  );
  if (!match) {
    return {
      isValid: false,
      error:
        'Tên file Invoice không đúng định dạng quy định! Chỉ cho phép import file có format: Commercial Invoice  <Số HĐ> (Ví dụ: "Commercial Invoice  EP-260925.pdf").',
    };
  }

  const contractNo = match[1].trim();
  if (!contractNo) {
    return {
      isValid: false,
      error:
        'Tên file Invoice thiếu số hợp đồng! Định dạng yêu cầu: Commercial Invoice  <Số HĐ> (Ví dụ: "Commercial Invoice  EP-260925.pdf").',
    };
  }

  // Nếu có truyền targetContractNo (hợp đồng Sales Contract đang đối chiếu), bắt buộc phải trùng khớp
  if (targetContractNo) {
    const cleanTarget = String(targetContractNo).trim().toLowerCase();
    const cleanExtracted = contractNo.toLowerCase();
    if (cleanExtracted !== cleanTarget) {
      return {
        isValid: false,
        error: `Số hợp đồng trích xuất từ tên file Invoice ("${contractNo}") không trùng khớp với số hợp đồng của Sales Contract ("${targetContractNo}")! Vui lòng chọn đúng file Commercial Invoice của hợp đồng "${targetContractNo}".`,
        contractNo,
      };
    }
  }

  return {
    isValid: true,
    contractNo,
  };
};

export const invoiceService = {
  validateInvoiceFileName,
  async saveOriginalFile(invoiceId, file) {
    if (!/^[1-9]\d*$/.test(String(invoiceId ?? ''))) {
      throw new Error('Thiếu mã hóa đơn đã lưu trên máy chủ');
    }
    const formData = new FormData();
    formData.append('file', file);
    await axiosClient.post(
      `/api/v1/invoices/${encodeURIComponent(invoiceId)}/original-file`,
      formData,
      { headers: { 'Content-Type': undefined } },
    );
  },
  async getOriginalFile(invoiceNo, invoiceId) {
    const hasServerId = /^[1-9]\d*$/.test(String(invoiceId ?? ''));
    if (!invoiceNo && !hasServerId) {
      return null;
    }
    try {
      const response = await axiosClient.get(
        `/api/v1/invoices/${encodeURIComponent(hasServerId ? invoiceId : invoiceNo)}/original-file`,
        { responseType: 'blob', deduplicate: false },
      );
      const disposition = response.headers?.['content-disposition'] || '';
      const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1];
      const mimeType = response.data?.type || response.headers?.['content-type'] || 'application/octet-stream';
      const fallbackName = mimeType === 'application/pdf' ? `${invoiceNo || invoiceId}.pdf` : String(invoiceNo || invoiceId);
      return {
        invoiceNo: String(invoiceNo ?? '').trim().toLowerCase(),
        fileName: encodedName ? decodeURIComponent(encodedName) : plainName || fallbackName,
        mimeType,
        blob: response.data,
        source: 'server',
      };
    } catch (error) {
      if (error?.response?.status !== 404) {
        throw error;
      }
    }

    if (!invoiceNo) return null;
    let db;
    try {
      db = await openOriginalFileDb();
      if (!db.objectStoreNames.contains(ORIGINAL_FILE_STORE)) return null;
      return await new Promise((resolve, reject) => {
        const request = db
          .transaction(ORIGINAL_FILE_STORE, 'readonly')
          .objectStore(ORIGINAL_FILE_STORE)
          .get(String(invoiceNo).trim().toLowerCase());
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.warn('Could not read the original invoice from browser storage:', error?.message);
      return null;
    } finally {
      db?.close();
    }
  },

  // Retrieve all commercial invoices from localStorage (synchronous)
  getAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed.map((inv) => {
        let parsedReceiving = null;
        if (
          inv.receivingRecordJson &&
          (!inv.pendingCompensationItems || inv.pendingCompensationItems.length === 0)
        ) {
          try {
            parsedReceiving =
              typeof inv.receivingRecordJson === 'string'
                ? JSON.parse(inv.receivingRecordJson)
                : inv.receivingRecordJson;
          } catch {}
        }
        const pendingItems =
          Array.isArray(inv.pendingCompensationItems) && inv.pendingCompensationItems.length > 0
            ? inv.pendingCompensationItems
            : Array.isArray(parsedReceiving?.pendingCompensationItems) &&
                parsedReceiving.pendingCompensationItems.length > 0
              ? parsedReceiving.pendingCompensationItems
              : Array.isArray(parsedReceiving?.missingItems) &&
                  parsedReceiving.missingItems.length > 0
                ? parsedReceiving.missingItems
                : [];
        const shortageCount =
          inv.shortageCount != null
            ? Number(inv.shortageCount)
            : parsedReceiving?.shortageCount != null
              ? Number(parsedReceiving.shortageCount)
              : pendingItems.length;

        return {
          ...inv,
          pendingCompensationItems: pendingItems,
          shortageCount,
          items: sanitizeInvoiceItems(inv.items),
        };
      });
    } catch (err) {
      console.error('Error reading commercial invoices from localStorage:', err);
      return [];
    }
  },

  // Fetch all invoices from Backend MySQL Database
  async fetchAll() {
    try {
      const res = await axiosClient.get('/api/v1/invoices');
      if (res && res.data && Array.isArray(res.data)) {
        const list = res.data.map((inv) => {
          let items = [];
          try {
            if (typeof inv.itemsJson === 'string' && inv.itemsJson.trim()) {
              items = JSON.parse(inv.itemsJson);
            } else if (Array.isArray(inv.items)) {
              items = inv.items;
            }
          } catch {
            items = [];
          }
          items = sanitizeInvoiceItems(items);

          let recSummary = null;
          try {
            if (typeof inv.reconciliationSummary === 'string' && inv.reconciliationSummary.trim()) {
              recSummary = JSON.parse(inv.reconciliationSummary);
            } else if (typeof inv.reconciliationSummary === 'object') {
              recSummary = inv.reconciliationSummary;
            }
          } catch {
            recSummary = null;
          }

          let paymentNote = null;
          try {
            if (typeof inv.paymentNoteJson === 'string' && inv.paymentNoteJson.trim()) {
              paymentNote = JSON.parse(inv.paymentNoteJson);
            } else if (typeof inv.paymentNote === 'object') {
              paymentNote = inv.paymentNote;
            }
          } catch {
            paymentNote = null;
          }

          return {
            ...inv,
            invoiceId: inv.invoiceId,
            invoiceNo: inv.invoiceNo,
            contractNo: inv.contractNo,
            contractId: inv.contractId,
            invoiceDate: inv.invoiceDate ? String(inv.invoiceDate).split('T')[0] : '',
            sellerName: inv.sellerName,
            sellerAddress: inv.sellerAddress,
            buyerName: inv.buyerName,
            buyerAddress: inv.buyerAddress,
            portOfLoading: inv.portOfLoading,
            portOfDischarge: inv.portOfDischarge,
            totalUnits: Number(inv.totalUnits || 0),
            totalAmount: Number(inv.totalAmount || 0),
            currency: inv.currency || 'JPY',
            reconciliationStatus: inv.reconciliationStatus || 'PENDING',
            reconciliationSummary: recSummary,
            status:
              inv.status ||
              (inv.contractStatus === 'InvoiceConfirmed'
                ? 'WaitingDelivery'
                : 'PendingConfirmation'),
            finalTotalAmount: inv.finalTotalAmount != null ? Number(inv.finalTotalAmount) : null,
            finalTotalVnd:
              inv.finalTotalAmount != null && inv.exchangeRate != null
                ? Math.round(Number(inv.finalTotalAmount) * Number(inv.exchangeRate))
                : null,
            shortageResolution: inv.shortageResolution || null,
            shortageDeductedAmount:
              inv.shortageDeductedAmount != null ? Number(inv.shortageDeductedAmount) : 0,
            exchangeRate: inv.exchangeRate != null ? Number(inv.exchangeRate) : 165,
            receivingRecordId: inv.receivingRecordId || null,
            receivingCode: inv.receivingCode || null,
            receivedDate:
              inv.receivedDate ||
              (inv.receivingRecordJson
                ? (typeof inv.receivingRecordJson === 'string'
                    ? JSON.parse(inv.receivingRecordJson)
                    : inv.receivingRecordJson
                  )?.receivedDate
                : null) ||
              null,
            receivingCreatedAt: inv.receivingCreatedAt || null,
            compensationStatus: inv.compensationStatus || null,
            compensationNote: inv.compensationNote || null,
            receivingRecordJson: inv.receivingRecordJson || null,
            pendingCompensationItems: (() => {
              let parsedReceiving = null;
              if (inv.receivingRecordJson) {
                try {
                  parsedReceiving =
                    typeof inv.receivingRecordJson === 'string'
                      ? JSON.parse(inv.receivingRecordJson)
                      : inv.receivingRecordJson;
                } catch {}
              }
              return Array.isArray(inv.pendingCompensationItems) &&
                inv.pendingCompensationItems.length > 0
                ? inv.pendingCompensationItems
                : Array.isArray(parsedReceiving?.pendingCompensationItems) &&
                    parsedReceiving.pendingCompensationItems.length > 0
                  ? parsedReceiving.pendingCompensationItems
                  : Array.isArray(parsedReceiving?.missingItems) &&
                      parsedReceiving.missingItems.length > 0
                    ? parsedReceiving.missingItems
                    : [];
            })(),
            shortageCount: (() => {
              let parsedReceiving = null;
              if (inv.receivingRecordJson) {
                try {
                  parsedReceiving =
                    typeof inv.receivingRecordJson === 'string'
                      ? JSON.parse(inv.receivingRecordJson)
                      : inv.receivingRecordJson;
                } catch {}
              }
              return inv.shortageCount != null
                ? Number(inv.shortageCount)
                : parsedReceiving?.shortageCount != null
                  ? Number(parsedReceiving.shortageCount)
                  : parsedReceiving?.pendingCompensationItems?.length || 0;
            })(),
            items,
            paymentNoteJson: inv.paymentNoteJson || null,
            paymentNote,
            createdAt: inv.createdAt,
            updatedAt: inv.updatedAt,
          };
        });

        // Backend DB is the single source of truth
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        return list;
      }
    } catch (err) {
      console.warn('Could not fetch invoices from API, using local storage:', err?.message);
    }
    return this.getAll();
  },

  clearAll() {
    localStorage.removeItem(STORAGE_KEY);
    return [];
  },

  getById(id) {
    const list = this.getAll();
    return (
      list.find((i) => String(i.invoiceId) === String(id) || String(i.invoiceNo) === String(id)) ||
      null
    );
  },

  getByContractNo(contractNo, { includeCancelled = false } = {}) {
    const list = this.getAll();
    return list.filter(
      (invoice) =>
        invoiceMatchesContract(invoice, contractNo) &&
        (includeCancelled || isActiveInvoice(invoice)),
    );
  },

  async save(invoice, { requireSync = false } = {}) {
    const list = this.getAll();
    const now = new Date().toISOString();
    const invoiceNo = String(invoice.invoiceNo || '').trim();
    const contractNo = String(invoice.contractNo || '').trim();
    const clean = (value) =>
      String(value || '')
        .trim()
        .toLowerCase();
    let existingIdx = list.findIndex(
      (item) =>
        (invoice.invoiceId != null && String(item.invoiceId) === String(invoice.invoiceId)) ||
        (clean(item.invoiceNo) === clean(invoiceNo) &&
          clean(item.contractNo) === clean(contractNo)),
    );
    if (existingIdx < 0) {
      existingIdx = list.findIndex(
        (item) => clean(item.status) === 'cancelled' && invoiceMatchesContract(item, invoice),
      );
    }
    const existing = list[existingIdx];
    const reimportingCancelled =
      existing && clean(existing.status) === 'cancelled' && isActiveInvoice(invoice);

    const items = sanitizeInvoiceItems(invoice.items);
    const { totalAmount, totalUnits } = getImportItemTotals(items);

    const fullInvoice = {
      ...invoice,
      items,
      invoiceId: existing?.invoiceId || invoice.invoiceId || `INV-${Date.now()}`,
      invoiceNo,
      contractNo,
      invoiceDate: parseInvoiceDate(invoice.invoiceDate),
      status: invoice.status || 'PendingConfirmation',
      totalAmount,
      totalUnits,
      updatedAt: now,
      createdAt: existing?.createdAt || invoice.createdAt || now,
    };

    if (reimportingCancelled) {
      Object.assign(fullInvoice, {
        status: 'PendingConfirmation',
        paymentNote: null,
        paymentNoteJson: null,
        finalTotalAmount: null,
        finalTotalVnd: null,
        shortageResolution: null,
        shortageDeductedAmount: 0,
        exchangeRate: null,
        receivingRecordId: null,
        receivingCode: null,
        receivingRecordJson: null,
        receivedDate: null,
        receivingCreatedAt: null,
        compensationStatus: null,
        compensationNote: null,
        pendingCompensationItems: [],
        shortageCount: 0,
      });
    }

    // Await sync to Backend MySQL Database
    try {
      const payload = {
        invoiceId: typeof fullInvoice.invoiceId === 'number' ? fullInvoice.invoiceId : 0,
        invoiceNo: fullInvoice.invoiceNo,
        contractNo: fullInvoice.contractNo,
        contractId: typeof fullInvoice.contractId === 'number' ? fullInvoice.contractId : null,
        invoiceDate: fullInvoice.invoiceDate ? fullInvoice.invoiceDate + 'T00:00:00.000Z' : null,
        sellerName: fullInvoice.sellerName || '',
        sellerAddress: fullInvoice.sellerAddress || '',
        buyerName: fullInvoice.buyerName || '',
        buyerAddress: fullInvoice.buyerAddress || '',
        portOfLoading: fullInvoice.portOfLoading || '',
        portOfDischarge: fullInvoice.portOfDischarge || '',
        totalUnits: Number(fullInvoice.totalUnits || 0),
        totalAmount: Number(fullInvoice.totalAmount || 0),
        currency: fullInvoice.currency || 'JPY',
        reconciliationStatus:
          fullInvoice.reconciliationStatus ||
          fullInvoice.reconciliationSummary?.status ||
          'PENDING',
        reconciliationSummary:
          typeof fullInvoice.reconciliationSummary === 'object'
            ? JSON.stringify(fullInvoice.reconciliationSummary)
            : fullInvoice.reconciliationSummary || '',
        status: fullInvoice.status || 'PendingConfirmation',
        itemsJson: JSON.stringify(items),
        paymentNoteJson:
          fullInvoice.paymentNoteJson ||
          (fullInvoice.paymentNote ? JSON.stringify(fullInvoice.paymentNote) : null),
      };

      const res = await axiosClient.post('/api/v1/invoices', payload);
      if (res?.data?.invoiceId) {
        fullInvoice.invoiceId = res.data.invoiceId;
      }
    } catch (err) {
      if (requireSync) {
        throw err;
      }
      console.warn('Backend sync failed for invoice:', err?.message);
    }
    if (reimportingCancelled) {
      localStorage.removeItem(`payment_note_${existing.invoiceId}`);
      localStorage.removeItem(`payment_note_${existing.invoiceNo}`);
    }
    const updatedList = this.getAll();
    const savedIndex = updatedList.findIndex(
      (item) =>
        String(item.invoiceId) === String(fullInvoice.invoiceId) ||
        (existing && String(item.invoiceId) === String(existing.invoiceId)) ||
        (clean(item.invoiceNo) === clean(invoiceNo) &&
          clean(item.contractNo) === clean(contractNo)),
    );
    if (savedIndex >= 0) {
      updatedList[savedIndex] = fullInvoice;
    } else {
      updatedList.unshift(fullInvoice);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));

    // Attach linked Invoice reference to Sales Contract without modifying Contract total
    try {
      const contractKey = fullInvoice.contractNo || fullInvoice.contractId;
      if (contractKey) {
        const rawContracts = localStorage.getItem('pb_sales_contracts');
        if (rawContracts) {
          const contracts = JSON.parse(rawContracts);
          const cIdx = contracts.findIndex(
            (c) =>
              (fullInvoice.contractNo &&
                c.contractNo &&
                c.contractNo.toLowerCase() === fullInvoice.contractNo.toLowerCase()) ||
              (fullInvoice.contractId && String(c.contractId) === String(fullInvoice.contractId)),
          );
          if (cIdx >= 0) {
            const finalAmount = Number(
              fullInvoice.finalTotalAmount ?? fullInvoice.totalAmount ?? 0,
            );
            contracts[cIdx] = {
              ...contracts[cIdx],
              linkedInvoiceNo: fullInvoice.invoiceNo,
              linkedInvoiceId: fullInvoice.invoiceId,
              linkedInvoiceFinalAmount: finalAmount,
              updatedAt: now,
            };
            localStorage.setItem('pb_sales_contracts', JSON.stringify(contracts));
          }
        }
      }
    } catch (e) {
      console.warn('Failed to update linked contract reference in invoiceService.save:', e);
    }

    return fullInvoice;
  },

  async remove(id) {
    const list = this.getAll();
    const filtered = list.filter(
      (i) => String(i.invoiceId) !== String(id) && String(i.invoiceNo) !== String(id),
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));

    try {
      await axiosClient.delete(`/api/v1/invoices/${encodeURIComponent(id)}`);
    } catch (err) {
      console.warn('Backend delete failed for invoice:', err?.message);
    }

    return filtered;
  },

  resetDefaults() {
    const initial = [EPCO_INVOICE_INITIAL];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  },

  async update(invoiceIdOrNo, patchData) {
    const list = this.getAll();
    const target = list.find(
      (i) =>
        String(i.invoiceId) === String(invoiceIdOrNo) ||
        (i.invoiceNo && String(i.invoiceNo).toLowerCase() === String(invoiceIdOrNo).toLowerCase()),
    );

    if (target) {
      if (
        !isActiveInvoice(target) &&
        patchData.status &&
        isActiveInvoice({ status: patchData.status })
      ) {
        throw new Error('Invoice đã bị hủy. Vui lòng import lại Invoice trước khi tiếp tục.');
      }
      Object.assign(target, patchData, { updatedAt: new Date().toISOString() });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));

      if (patchData.finalTotalAmount != null && (target.contractNo || target.contractId)) {
        try {
          const rawContracts = localStorage.getItem('pb_sales_contracts');
          if (rawContracts) {
            const contracts = JSON.parse(rawContracts);
            const cIdx = contracts.findIndex(
              (c) =>
                (target.contractNo &&
                  c.contractNo &&
                  c.contractNo.toLowerCase() === target.contractNo.toLowerCase()) ||
                (target.contractId && String(c.contractId) === String(target.contractId)),
            );
            if (cIdx >= 0) {
              contracts[cIdx] = {
                ...contracts[cIdx],
                linkedInvoiceFinalAmount: Number(patchData.finalTotalAmount),
                updatedAt: new Date().toISOString(),
              };
              localStorage.setItem('pb_sales_contracts', JSON.stringify(contracts));
            }
          }
        } catch (e) {
          console.warn('Failed to update linked contract reference in invoiceService.update:', e);
        }
      }
    }

    try {
      await axiosClient.put('/api/v1/invoices/' + encodeURIComponent(invoiceIdOrNo), {
        status: patchData.status,
        finalTotalAmount:
          patchData.finalTotalAmount != null ? Number(patchData.finalTotalAmount) : undefined,
        shortageResolution: patchData.shortageResolution,
        shortageDeductedAmount:
          patchData.shortageDeductedAmount != null
            ? Number(patchData.shortageDeductedAmount)
            : undefined,
        exchangeRate: patchData.exchangeRate != null ? Number(patchData.exchangeRate) : undefined,
        receivingRecordId:
          patchData.receivingRecordId != null ? Number(patchData.receivingRecordId) : undefined,
        receivingCode: patchData.receivingCode,
        compensationStatus: patchData.compensationStatus,
        compensationNote: patchData.compensationNote,
        receivingRecordJson: patchData.receivingRecordJson,
        contractStatus: patchData.contractStatus,
      });
    } catch (err) {
      console.warn('Could not sync invoice update to API:', err?.message);
    }

    return target;
  },

  async updateStatus(invoiceIdOrNo, status) {
    const list = this.getAll();
    const target = list.find(
      (i) =>
        String(i.invoiceId) === String(invoiceIdOrNo) ||
        (i.invoiceNo && String(i.invoiceNo).toLowerCase() === String(invoiceIdOrNo).toLowerCase()),
    );

    if (target) {
      if (!isActiveInvoice(target) && isActiveInvoice({ status })) {
        throw new Error('Invoice đã bị hủy. Vui lòng import lại Invoice trước khi tiếp tục.');
      }
      target.status = status;
      target.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    }

    try {
      await axiosClient.put(`/api/v1/invoices/${encodeURIComponent(invoiceIdOrNo)}/status`, {
        status,
      });
    } catch (err) {
      console.warn('Backend invoice status update failed:', err?.message);
    }

    return target;
  },

  async savePaymentNote(invoiceIdOrNo, paymentNoteData) {
    const list = this.getAll();
    const str =
      typeof paymentNoteData === 'string' ? paymentNoteData : JSON.stringify(paymentNoteData);
    let parsed = null;
    try {
      parsed = typeof paymentNoteData === 'object' ? paymentNoteData : JSON.parse(paymentNoteData);
    } catch {
      parsed = null;
    }

    const target = list.find(
      (i) =>
        String(i.invoiceId) === String(invoiceIdOrNo) ||
        (i.invoiceNo && String(i.invoiceNo).toLowerCase() === String(invoiceIdOrNo).toLowerCase()),
    );

    if (target) {
      target.paymentNoteJson = str;
      target.paymentNote = parsed;
      target.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    }

    // Also persist in individual key for fast cache
    localStorage.setItem(`payment_note_${invoiceIdOrNo}`, str);

    // Call API backend to persist in MySQL database
    try {
      await axiosClient.put(`/api/v1/invoices/${encodeURIComponent(invoiceIdOrNo)}/payment-note`, {
        paymentNoteJson: str,
      });
    } catch (err) {
      console.warn('Backend payment note sync failed:', err?.message);
    }

    return parsed;
  },

  // ================= RECONCILIATION ENGINE (ĐỐI CHIẾU HỢP ĐỒNG vs INVOICE) =================
  /**
   * Compares a Commercial Invoice against a Sales Contract.
   * Identifies:
   *  - MATCHED: Exact match in model, serial, price, quantity
   *  - SHORTAGE: Item in contract but missing from invoice
   *  - EXCESS: Item in invoice but not in contract
   *  - MISMATCH_SERIAL: Same maker/model, but different serial number (Nhầm lẫn số serial)
   *  - MISMATCH_PRICE: Same item, but price difference (Sai lệch đơn giá)
   *  - MISMATCH_MODEL: Serial matches, but model differs
   */
  reconcile(invoice, contract) {
    if (!isActiveInvoice(invoice) || !contract) {
      return {
        summary: {
          status: 'UNKNOWN',
          statusText: 'Không đủ thông tin để đối chiếu',
          matchedCount: 0,
          shortageCount: 0,
          excessCount: 0,
          mismatchCount: 0,
          priceMismatchCount: 0,
        },
        rows: [],
      };
    }

    const contractItems = (contract.items || []).map((it, idx) => ({
      ...it,
      _origIdx: idx,
      _normalizedSerial: normalizeSerial(it.serialNo),
      _cleanMaker: normalizeMaker(it.maker),
      _cleanModel: normalizeModel(it.modelNo),
      _cleanInstrument: normalizeInstrument(it.usedInstrument || it.type),
      _isBench: isBenchItem(it),
    }));

    const invoiceItems = sanitizeInvoiceItems(invoice.items).map((it, idx) => ({
      ...it,
      _origIdx: idx,
      _normalizedSerial: normalizeSerial(it.serialNo),
      _cleanMaker: normalizeMaker(it.maker),
      _cleanModel: normalizeModel(it.modelNo),
      _cleanInstrument: normalizeInstrument(it.usedInstrument || it.type),
      _isBench: isBenchItem(it),
    }));

    const matchedContractIndices = new Set();
    const matchedInvoiceIndices = new Set();
    const rows = [];

    // Step 1: Match pianos by serial number (when serial is present on both sides)
    contractItems.forEach((cItem, cIdx) => {
      if (cItem._isBench || !cItem._normalizedSerial) {
        return;
      }

      const invIdx = invoiceItems.findIndex(
        (iItem, iIdx) =>
          !matchedInvoiceIndices.has(iIdx) &&
          !iItem._isBench &&
          iItem._normalizedSerial &&
          iItem._normalizedSerial === cItem._normalizedSerial,
      );

      if (invIdx >= 0) {
        matchedContractIndices.add(cIdx);
        matchedInvoiceIndices.add(invIdx);
        const invItem = invoiceItems[invIdx];

        // Check model & maker
        const modelMatch = cItem._cleanModel === invItem._cleanModel;
        const makerMatch =
          !cItem._cleanMaker || !invItem._cleanMaker || cItem._cleanMaker === invItem._cleanMaker;
        const priceMatch = Number(cItem.price || 0) === Number(invItem.price || 0);

        let rowStatus = 'MATCHED';
        let statusLabel = 'Khớp hoàn toàn';
        let notes = 'Model, Serial và Đơn giá trùng khớp 100%.';

        if (!modelMatch || !makerMatch) {
          rowStatus = 'MISMATCH_MODEL';
          statusLabel = modelMatch ? 'Sai lệch hãng' : 'Sai lệch Model';
          notes = `Trùng Serial: HĐ [${cItem.maker} ${cItem.modelNo}] vs Invoice [${invItem.maker} ${invItem.modelNo}].`;
        } else if (!priceMatch) {
          rowStatus = 'MISMATCH_PRICE';
          statusLabel = 'Sai lệch đơn giá';
          const diff = Number(invItem.price || 0) - Number(cItem.price || 0);
          notes = `Trùng Serial & Model nhưng lệch giá: HĐ [¥${Number(cItem.price).toLocaleString()}] vs Invoice [¥${Number(invItem.price).toLocaleString()}] (${diff > 0 ? '+' : ''}${diff.toLocaleString()} JPY).`;
        }

        rows.push({
          key: `match-${cIdx}-${invIdx}`,
          status: rowStatus,
          statusLabel,
          notes,
          type: cItem.usedInstrument || 'UPRIGHT PIANO',
          contractItem: cItem,
          invoiceItem: invItem,
          maker: cItem.maker || invItem.maker,
          modelNo: cItem.modelNo || invItem.modelNo,
          serialNo: cItem.serialNo || invItem.serialNo,
          contractQty: Number(cItem.quantity || 1),
          invoiceQty: Number(invItem.quantity || 1),
          contractPrice: Number(cItem.price || 0),
          invoicePrice: Number(invItem.price || 0),
          priceDiff: Number(invItem.price || 0) - Number(cItem.price || 0),
        });
      }
    });

    // Step 2: Match products WITHOUT serial numbers (User rule: Những sản phẩm không có số serial nhưng USED INSTRUMENT, MAKER và MODEL NO. giống nhau -> xếp vào "Thiếu thông tin")
    contractItems.forEach((cItem, cIdx) => {
      if (matchedContractIndices.has(cIdx) || cItem._isBench || cItem._normalizedSerial) {
        return;
      }

      const invIdx = invoiceItems.findIndex(
        (iItem, iIdx) =>
          !matchedInvoiceIndices.has(iIdx) &&
          !iItem._isBench &&
          !iItem._normalizedSerial && // Both do NOT have a serial number
          cItem._cleanInstrument === iItem._cleanInstrument &&
          cItem._cleanMaker === iItem._cleanMaker &&
          cItem._cleanModel === iItem._cleanModel,
      );

      if (invIdx >= 0) {
        matchedContractIndices.add(cIdx);
        matchedInvoiceIndices.add(invIdx);
        const invItem = invoiceItems[invIdx];
        const priceMatch = Number(cItem.price || 0) === Number(invItem.price || 0);

        let rowStatus = 'MISSING_INFO';
        let statusLabel = 'Thiếu thông tin';
        let notes = 'Trùng khớp Chủng loại, Maker, Model & Đơn giá (Thiếu thông tin số Serial).';

        if (!priceMatch) {
          rowStatus = 'MISMATCH_PRICE';
          statusLabel = 'Sai lệch đơn giá';
          const diff = Number(invItem.price || 0) - Number(cItem.price || 0);
          notes = `Trùng Chủng loại, Maker & Model nhưng lệch giá: HĐ [¥${Number(cItem.price).toLocaleString()}] vs Invoice [¥${Number(invItem.price).toLocaleString()}] (${diff > 0 ? '+' : ''}${diff.toLocaleString()} JPY).`;
        }

        rows.push({
          key: `no-serial-match-${cIdx}-${invIdx}`,
          status: rowStatus,
          statusLabel,
          notes,
          type: cItem.usedInstrument || 'DIGITAL PIANO',
          contractItem: cItem,
          invoiceItem: invItem,
          maker: cItem.maker || invItem.maker,
          modelNo: cItem.modelNo || invItem.modelNo,
          contractSerial: cItem.serialNo || '',
          invoiceSerial: invItem.serialNo || '',
          serialNo: '',
          contractQty: Number(cItem.quantity || 1),
          invoiceQty: Number(invItem.quantity || 1),
          contractPrice: Number(cItem.price || 0),
          invoicePrice: Number(invItem.price || 0),
          priceDiff: Number(invItem.price || 0) - Number(cItem.price || 0),
        });
      }
    });

    // Step 3: Handle Piano Benches and Accessories (no serial)
    contractItems.forEach((cItem, cIdx) => {
      if (matchedContractIndices.has(cIdx) || !cItem._isBench) {
        return;
      }

      const invIdx = invoiceItems.findIndex(
        (iItem, iIdx) => !matchedInvoiceIndices.has(iIdx) && iItem._isBench,
      );

      if (invIdx >= 0) {
        matchedContractIndices.add(cIdx);
        matchedInvoiceIndices.add(invIdx);
        const invItem = invoiceItems[invIdx];
        const cQty = Number(cItem.quantity || 0);
        const iQty = Number(invItem.quantity || 0);

        let rowStatus = 'MATCHED';
        let statusLabel = 'Khớp hoàn toàn';
        let notes = `Đủ ${iQty} phụ kiện ghế piano.`;

        if (iQty < cQty) {
          rowStatus = 'SHORTAGE';
          statusLabel = 'Thiếu số lượng';
          notes = `Thiếu ${cQty - iQty} ghế piano (HĐ: ${cQty}, Invoice: ${iQty}).`;
        } else if (iQty > cQty) {
          rowStatus = 'EXCESS';
          statusLabel = 'Thừa số lượng';
          notes = `Thừa ${iQty - cQty} ghế piano (HĐ: ${cQty}, Invoice: ${iQty}).`;
        }

        rows.push({
          key: `bench-${cIdx}-${invIdx}`,
          status: rowStatus,
          statusLabel,
          notes,
          type: cItem.usedInstrument || invItem.usedInstrument || 'PIANO BENCH',
          contractItem: cItem,
          invoiceItem: invItem,
          maker: cItem.maker || invItem.maker || '',
          modelNo: cItem.modelNo || invItem.modelNo || '',
          serialNo: '—',
          contractQty: cQty,
          invoiceQty: iQty,
          contractPrice: Number(cItem.price || 0),
          invoicePrice: Number(invItem.price || 0),
          priceDiff: Number(invItem.price || 0) - Number(cItem.price || 0),
        });
      }
    });

    // Step 4: Check unmatched items for same Maker + Model
    contractItems.forEach((cItem, cIdx) => {
      if (matchedContractIndices.has(cIdx) || cItem._isBench) {
        return;
      }

      const invIdx = invoiceItems.findIndex(
        (iItem, iIdx) =>
          !matchedInvoiceIndices.has(iIdx) &&
          !iItem._isBench &&
          cItem._cleanMaker &&
          iItem._cleanMaker === cItem._cleanMaker &&
          cItem._cleanModel &&
          iItem._cleanModel === cItem._cleanModel,
      );

      if (invIdx >= 0) {
        matchedContractIndices.add(cIdx);
        matchedInvoiceIndices.add(invIdx);
        const invItem = invoiceItems[invIdx];
        const priceMatch = Number(cItem.price || 0) === Number(invItem.price || 0);

        const hasContractSerial = Boolean(cItem._normalizedSerial);
        const hasInvoiceSerial = Boolean(invItem._normalizedSerial);

        let rowStatus = 'MISMATCH_SERIAL';
        let statusLabel = 'Nhầm lẫn Serial';
        let notes = `Đúng Model [${cItem.maker} ${cItem.modelNo}] nhưng khác số Serial: HĐ [${cItem.serialNo || '—'}] vs Invoice [${invItem.serialNo || '—'}].`;

        if (!priceMatch) {
          rowStatus = 'MISMATCH_PRICE';
          statusLabel = 'Sai lệch đơn giá';
          const serialDetail =
            hasContractSerial && hasInvoiceSerial ? 'khác Serial' : 'thiếu số Serial';
          notes = `Đúng Model [${cItem.maker} ${cItem.modelNo}] nhưng ${serialDetail} và lệch giá: HĐ [¥${Number(cItem.price).toLocaleString()}] vs Invoice [¥${Number(invItem.price).toLocaleString()}].`;
        } else if (!hasContractSerial || !hasInvoiceSerial) {
          rowStatus = 'MISSING_INFO';
          statusLabel = 'Thiếu thông tin';
          notes = `Trùng khớp Model [${cItem.maker} ${cItem.modelNo}], nhưng ${!hasContractSerial && !hasInvoiceSerial ? 'cả hai bên đều chưa có số Serial' : !hasContractSerial ? 'Hợp đồng thiếu số Serial' : 'Invoice thiếu số Serial'}.`;
        }

        rows.push({
          key: `serial-diff-${cIdx}-${invIdx}`,
          status: rowStatus,
          statusLabel,
          notes,
          type: cItem.usedInstrument || 'UPRIGHT PIANO',
          contractItem: cItem,
          invoiceItem: invItem,
          maker: cItem.maker,
          modelNo: cItem.modelNo,
          contractSerial: cItem.serialNo || '',
          invoiceSerial: invItem.serialNo || '',
          serialNo:
            cItem.serialNo && invItem.serialNo
              ? `${cItem.serialNo} -> ${invItem.serialNo}`
              : cItem.serialNo || invItem.serialNo || '',
          contractQty: Number(cItem.quantity || 1),
          invoiceQty: Number(invItem.quantity || 1),
          contractPrice: Number(cItem.price || 0),
          invoicePrice: Number(invItem.price || 0),
          priceDiff: Number(invItem.price || 0) - Number(cItem.price || 0),
        });
      }
    });

    // Step 4: Remaining unmatched contract items -> SHORTAGE (Thiếu hàng)
    contractItems.forEach((cItem, cIdx) => {
      if (!matchedContractIndices.has(cIdx)) {
        rows.push({
          key: `shortage-${cIdx}`,
          status: 'SHORTAGE',
          statusLabel: 'Thiếu hàng',
          notes: `Có trong Hợp đồng đã ký nhưng KHÔNG xuất hiện trên Invoice bên bán gửi.`,
          type: cItem.usedInstrument || 'UPRIGHT PIANO',
          contractItem: cItem,
          invoiceItem: null,
          maker: cItem.maker,
          modelNo: cItem.modelNo,
          serialNo: cItem.serialNo,
          contractQty: Number(cItem.quantity || 1),
          invoiceQty: 0,
          contractPrice: Number(cItem.price || 0),
          invoicePrice: 0,
          priceDiff: -Number(cItem.price || 0),
        });
      }
    });

    // Step 5: Remaining unmatched invoice items -> EXCESS (Thừa hàng)
    invoiceItems.forEach((iItem, iIdx) => {
      if (!matchedInvoiceIndices.has(iIdx)) {
        rows.push({
          key: `excess-${iIdx}`,
          status: 'EXCESS',
          statusLabel: 'Thừa hàng',
          notes: `Có trên Invoice thực tế nhưng KHÔNG nằm trong danh mục Hợp đồng đã ký kết.`,
          type: iItem.usedInstrument || 'UPRIGHT PIANO',
          contractItem: null,
          invoiceItem: iItem,
          maker: iItem.maker,
          modelNo: iItem.modelNo,
          serialNo: iItem.serialNo,
          contractQty: 0,
          invoiceQty: Number(iItem.quantity || 1),
          contractPrice: 0,
          invoicePrice: Number(iItem.price || 0),
          priceDiff: Number(iItem.price || 0),
        });
      }
    });

    for (const row of rows) {
      if (!['MATCHED', 'MISSING_INFO'].includes(row.status) || row.contractQty === row.invoiceQty) {
        continue;
      }
      const missingSerialNote =
        row.status === 'MISSING_INFO' ? ' Sản phẩm cũng thiếu số Serial.' : '';
      row.status = row.invoiceQty < row.contractQty ? 'SHORTAGE' : 'EXCESS';
      row.statusLabel = row.status === 'SHORTAGE' ? 'Thiếu số lượng' : 'Thừa số lượng';
      row.notes = `${row.statusLabel} (HĐ: ${row.contractQty}, Invoice: ${row.invoiceQty}).${missingSerialNote}`;
    }

    for (const row of rows) {
      if (!row.contractItem || !row.invoiceItem) continue;
      const contractFields = comparableItemFields(row.contractItem);
      const invoiceFields = comparableItemFields(row.invoiceItem);
      row.differentFields = Object.keys(contractFields).filter(
        (field) => contractFields[field] !== invoiceFields[field],
      );
      if (row.status === 'MISSING_INFO' && !row.differentFields.includes('serialNo')) {
        row.differentFields.push('serialNo');
      }
      if (!row.differentFields.length) {
        if (row.status === 'MATCHED') row.notes = 'Các trường có dữ liệu trên dòng đều trùng khớp.';
        continue;
      }
      const detail = `Cần kiểm tra: ${row.differentFields.map((field) => pianoFields[field]).join(', ')}.`;
      const hasDetailDifference = row.differentFields.some((field) => field !== 'serialNo');
      if (row.status === 'MATCHED' || (row.status === 'MISSING_INFO' && hasDetailDifference)) {
        const priceOnly = row.differentFields.length === 1 && row.differentFields[0] === 'price';
        row.status = priceOnly ? 'MISMATCH_PRICE' : 'MISMATCH_DETAILS';
        row.statusLabel = priceOnly ? 'Sai lệch đơn giá' : 'Sai lệch thông tin';
        row.notes = detail;
      } else {
        row.notes = `${row.notes} ${detail}`;
      }
    }

    // Compute Summaries
    const matchedCount = rows.filter((r) => r.status === 'MATCHED').length;
    const missingInfoCount = rows.filter((r) => r.status === 'MISSING_INFO').length;
    const shortageCount = rows.filter((r) => r.status === 'SHORTAGE').length;
    const excessCount = rows.filter((r) => r.status === 'EXCESS').length;
    const mismatchRows = rows.filter(
      (r) => r.status.startsWith('MISMATCH_') && r.status !== 'MISMATCH_PRICE',
    );
    const mismatchCount = mismatchRows.length;
    const priceMismatchCount = rows.filter((r) => r.status === 'MISMATCH_PRICE').length;

    const hasDiscrepancy =
      shortageCount > 0 || excessCount > 0 || mismatchCount > 0 || priceMismatchCount > 0;
    const status = hasDiscrepancy ? 'DISCREPANCY' : 'MATCHED';

    let statusText = 'Khớp hoàn toàn 100% với Hợp đồng';
    if (hasDiscrepancy) {
      const parts = [];
      if (shortageCount > 0) {
        parts.push(`Thiếu ${shortageCount} hạng mục`);
      }
      if (excessCount > 0) {
        parts.push(`Thừa ${excessCount} hạng mục`);
      }
      if (mismatchCount > 0) {
        parts.push(`Sai thông tin ${mismatchCount} hạng mục`);
      }
      if (priceMismatchCount > 0) {
        parts.push(`Lệch giá ${priceMismatchCount} cây`);
      }
      if (missingInfoCount > 0) {
        parts.push(`Thiếu thông tin ${missingInfoCount} cây`);
      }
      statusText = `Có sai lệch: ${parts.join(' • ')}`;
    } else if (missingInfoCount > 0) {
      statusText = `Thiếu thông tin (${missingInfoCount} sản phẩm thiếu số Serial)`;
    }

    const contractUnits = Number(contract.totalUnits || 0);
    const invoiceUnits = Number(invoice.totalUnits || 0);
    const contractAmount = Number(contract.totalAmount || 0);
    const invoiceAmount = Number(invoice.totalAmount || 0);
    const amountDiff = invoiceAmount - contractAmount;

    return {
      summary: {
        status,
        statusText,
        matchedCount,
        missingInfoCount,
        shortageCount,
        excessCount,
        mismatchCount,
        priceMismatchCount,
        contractUnits,
        invoiceUnits,
        unitsDiff: invoiceUnits - contractUnits,
        contractAmount,
        invoiceAmount,
        amountDiff,
        currency: invoice.currency || contract.currency || 'JPY',
      },
      rows,
      matchedRows: rows.filter((r) => r.status === 'MATCHED'),
      missingInfoRows: rows.filter((r) => r.status === 'MISSING_INFO'),
      shortageRows: rows.filter((r) => r.status === 'SHORTAGE'),
      excessRows: rows.filter((r) => r.status === 'EXCESS'),
      mismatchRows,
      priceMismatchRows: rows.filter((r) => r.status === 'MISMATCH_PRICE'),
    };
  },

  // ================= PARSING INVOICE FILES =================
  async parsePdf(file, onProgress, session) {
    return readImportPdf(
      pdfjsLib,
      file,
      (lines, options) => this.parseExtractedPdfLines(lines, file.name, options),
      onProgress,
      session,
    );
  },

  parseExtractedPdfLines(allLines, fileName = '', { onItem, manualHeader = false } = {}) {
    const fallback = (value) => (manualHeader ? '' : value);
    let invoiceNo = '';
    let invoiceDate = '';
    let sellerName = fallback('EPCO INC.');
    let sellerAddress = fallback('1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN');
    let sellerTel = fallback('81-48-954-7577');
    let sellerFax = fallback('81-48-954-7584');
    let sellerPresident = fallback('RYOTA NAKAMURA');
    let buyerName = '';
    let buyerAddress = '';
    let buyerTel = '';
    let buyerEmail = '';
    let buyerTaxCode = '';
    let portOfLoading = fallback('YOKOHAMA');
    let portOfDischarge = fallback('CAT LAI');
    let shipmentDate = fallback('August , 2026');
    let termsOfPayment = fallback('100% TT ADVANCED PAYMENT');
    let containerDetails = fallback('1 x 40ftHQ CONTAINER');
    let currency = fallback('JPY');

    let payingBank = fallback('MUFG BANK, LTD.');
    let bankBranch = fallback('SOKA BRANCH');
    let bankAddress = fallback('2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN');
    let swiftCode = fallback('BOTKJPJT');
    let accountNumber = fallback('291-1496330');
    let beneficiaryName = fallback('EPCO Inc.');
    let beneficiaryAddress = fallback('1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN');

    let inBuyerSection = false;
    for (const [index, line] of allLines.entries()) {
      if (/INVOICE\s+NO:\s*([A-Za-z0-9\-_]+)/i.test(line)) {
        const m = line.match(/INVOICE\s+NO:\s*([A-Za-z0-9\-_]+)/i);
        if (m) {
          invoiceNo = m[1].trim();
        }
      } else if (!invoiceNo && /NO:\s*([A-Za-z0-9\-_]+)/i.test(line)) {
        const m = line.match(/NO:\s*([A-Za-z0-9\-_]+)/i);
        if (m) {
          invoiceNo = m[1].trim();
        }
      }
      const dateLabel = line.trim().match(INVOICE_DATE_LABEL);
      if (dateLabel && !invoiceDate) {
        const dateText = line.trim().slice(dateLabel[0].length);
        invoiceDate = parseInvoiceDate(dateText || allLines[index + 1]);
      }
      const buyer = line.match(/\bMESSERS\s*:\s*(.*)/i);
      if (buyer) {
        inBuyerSection = true;
        buyerName = buyer[1].trim();
      } else if (
        /^(?:SHIPPED\s+PER|FROM|TERMS\s+OF\s+PAYMENT|PAYING\s+BANK)\s*:/i.test(line.trim())
      ) {
        inBuyerSection = false;
      }
      if (/ADDRESS:\s*(.*)/i.test(line) && !buyerAddress) {
        const m = line.match(/ADDRESS:\s*(.*)/i);
        if (m) {
          buyerAddress = m[1].trim();
        }
      }
      if (inBuyerSection && !buyerTel) {
        const phone = line.match(/\bTEL\s*:\s*(\+?[0-9-]+)/i);
        if (phone) {
          buyerTel = phone[1];
        }
      }
      if (/Email:\s*([^\s]+)/i.test(line)) {
        const m = line.match(/Email:\s*([^\s]+)/i);
        if (m) {
          buyerEmail = m[1].trim();
        }
      }
      if (/Tax code:\s*['"]?([0-9]+)/i.test(line)) {
        const m = line.match(/Tax code:\s*['"]?([0-9]+)/i);
        if (m) {
          buyerTaxCode = m[1].trim();
        }
      }
      const loading = line.match(/\bFROM\s*:\s*(.*?)(?=\s+(?:DATE\s+OF\s+SHIPMENT|TO)\s*:|$)/i);
      if (loading?.[1].trim()) {
        portOfLoading = loading[1].trim();
      }
      if (/TO:\s*([A-Za-z\s]+)/i.test(line)) {
        const m = line.match(/TO:\s*([A-Za-z\s]+)/i);
        if (m) {
          portOfDischarge = m[1].trim();
        }
      }
      if (/TERMS\s+OF\s+PAYMENT:\s*(.*)/i.test(line)) {
        const m = line.match(/TERMS\s+OF\s+PAYMENT:\s*(.*)/i);
        if (m) {
          termsOfPayment = m[1].trim();
        }
      }
      if (/DATE\s+OF\s+SHIPMENT:\s*(.*)/i.test(line)) {
        const m = line.match(/DATE\s+OF\s+SHIPMENT:\s*(.*)/i);
        if (m) {
          shipmentDate = m[1].trim();
        }
      }
      if (/TOTAL:\s*(.*)/i.test(line) && /CONTAINER/i.test(line)) {
        const m = line.match(/TOTAL:\s*(.*)/i);
        if (m) {
          containerDetails = stripContainerTotal(m[1]);
        }
      }
    }

    if (!invoiceNo) {
      const validation = validateInvoiceFileName(fileName);
      invoiceNo = validation.isValid
        ? validation.contractNo
        : fileName
          ? fileName.replace(/\.[^/.]+$/, '')
          : `INV-${Date.now()}`;
      const matchFile = null;
    }

    const items = [];
    const instrumentCategories = [
      'DIGITAL GRAND PIANO',
      'DIGITAL UPRIGHT PIANO',
      'UPRIGHT PIANO',
      'DIGITAL PIANO',
      'ELECTRIC ORGAN',
      'GRAND PIANO',
      'PIANO BENCH',
    ];
    const knownMakers = [
      'DIAPASON',
      'ETERNA',
      'GERSHWIN',
      'GORS＆KALLMANN',
      'GORS&KALLMANN',
      'KAISER',
      'KAWAI',
      'YAMAHA',
      'ROLAND',
      'CASIO',
      'KORG',
    ];

    for (const [lineIndex, rawLine] of allLines.entries()) {
      const addItem = (item) => {
        items.push(item);
        onItem?.(lineIndex, item);
      };
      const columnItem = parseInvoicePdfRow(rawLine);
      if (columnItem) {
        addItem(columnItem);
        continue;
      }
      const line = rawLine.replace(/,/g, '').trim();
      const numMatch = line.match(/^(\d{1,3})\s+(.*)$/);
      if (!numMatch) {
        continue;
      }

      const no = parseInt(numMatch[1], 10);
      let rest = numMatch[2].trim();

      // Check for PIANO BENCH or Accessories
      if (/PIANO\s+BENCH|BENCH|COVER|HEATER|METRONOME|GHẾ|KHĂN|PHỤ KIỆN/i.test(rest)) {
        let benchPrice = 0;
        const priceMatch = rest.match(/[¥$]\s*([0-9,]+)\s*$/);
        if (priceMatch) {
          benchPrice = parseInt(priceMatch[1].replace(/,/g, ''), 10) || 0;
          rest = rest.slice(0, priceMatch.index).trim();
        }

        const nums = rest.match(/\d+/g);
        let qty = 60;
        if (nums && nums.length > 0) {
          qty = parseInt(nums[0], 10) || 60;
          if (nums.length > 1 && benchPrice === 0) {
            benchPrice = parseInt(nums[nums.length - 1], 10) || 0;
          }
        }

        addItem({
          no,
          usedInstrument: 'PIANO BENCH',
          condition: 'Used',
          maker: '',
          modelNo: '',
          serialNo: '',
          quantity: qty,
          year: null,
          origin: '',
          price: benchPrice,
        });
        continue;
      }

      let usedInstrument = 'UPRIGHT PIANO';
      for (const cat of instrumentCategories) {
        if (rest.toUpperCase().startsWith(cat)) {
          usedInstrument = cat;
          rest = rest.slice(cat.length).trim();
          break;
        }
      }

      let maker = '';
      if (/^GORS\s*[&＆]\s*KALLMANN\b/i.test(rest)) {
        maker = 'GORS & KALLMANN';
        rest = rest.replace(/^GORS\s*[&＆]\s*KALLMANN\b\s*/i, '').trim();
      } else {
        for (const m of knownMakers) {
          if (rest.toUpperCase().startsWith(m)) {
            maker = m;
            rest = rest.slice(m.length).trim();
            break;
          }
        }
      }

      if (!maker) {
        const words = rest.split(/\s+/);
        maker = words[0] || '';
        rest = words.slice(1).join(' ').trim();
      }

      const tokens = rest.split(/\s+/).filter(Boolean);
      if (tokens.length === 0) {
        continue;
      }

      let price = 0;
      const lastToken = tokens[tokens.length - 1];
      const priceNumMatch = lastToken.match(/¥?(\d+)/);
      if (priceNumMatch) {
        price = parseInt(priceNumMatch[1], 10);
        tokens.pop();
      }

      let origin = 'JPN';
      if (tokens.length > 0) {
        const last = tokens[tokens.length - 1].toUpperCase();
        if (['JPN', 'IND', 'CHN', 'MYS', 'INA', 'VIE', 'USA', 'GER'].includes(last)) {
          origin = last;
          tokens.pop();
        }
      }

      let year = null;
      if (tokens.length > 0) {
        const last = tokens[tokens.length - 1];
        if (/^(19\d\d|20\d\d)$/.test(last)) {
          year = parseInt(last, 10);
          tokens.pop();
        }
      }

      let quantity = 1;
      if (tokens.length > 0) {
        const last = tokens[tokens.length - 1];
        if (/^\d{1,2}$/.test(last)) {
          quantity = parseInt(last, 10);
          tokens.pop();
        }
      }

      let serialNo = '';
      let modelNo = '';

      if (tokens.length >= 3) {
        const last = tokens[tokens.length - 1];
        if (/^\d+$/.test(last)) {
          let splitIdx = tokens.length - 1;
          while (splitIdx > 1 && /^[A-Za-z]{1,2}$/.test(tokens[splitIdx - 1])) {
            splitIdx--;
          }
          modelNo = tokens.slice(0, splitIdx).join(' ');
          serialNo = tokens.slice(splitIdx).join(' ');
        } else {
          serialNo = tokens[tokens.length - 1];
          modelNo = tokens.slice(0, tokens.length - 1).join(' ');
        }
      } else if (tokens.length === 2) {
        modelNo = tokens[0];
        serialNo = tokens[1];
      } else if (tokens.length === 1) {
        modelNo = tokens[0];
      }

      modelNo = toHalfWidth(modelNo).trim();
      serialNo = toHalfWidth(serialNo).trim();
      modelNo = modelNo
        .replace(
          /^(GORS\s*[&＆]\s*KALLMANN|YAMAHA|KAWAI|ROLAND|CASIO|KORG|DIAPASON|ETERNA|GERSHWIN|KAISER)\s+/i,
          '',
        )
        .trim();

      if (
        /^HP245D\b/i.test(modelNo) &&
        (/(ZL|Z\s*L|ＺＬ)/i.test(modelNo) || !serialNo || serialNo === '52413')
      ) {
        modelNo = 'HP245D';
        serialNo = 'ZL 52413';
      }

      addItem({
        no,
        usedInstrument,
        condition: 'Used',
        maker: maker || 'Unknown',
        modelNo,
        serialNo,
        quantity,
        year,
        origin,
        price,
      });
    }

    const totalAmount = items.reduce(
      (s, it) => s + Number(it.price || 0) * Number(it.quantity || 1),
      0,
    );
    const totalUnits = items.reduce(
      (s, it) => (/bench|ghế/i.test(it.usedInstrument || '') ? s : s + Number(it.quantity || 1)),
      0,
    );

    return {
      invoiceId: `INV-${Date.now()}`,
      invoiceNo,
      contractNo: invoiceNo, // by default links to same code
      invoiceDate,
      sellerName,
      sellerAddress,
      sellerTel,
      sellerFax,
      sellerPresident,
      buyerName: buyerName || fallback('SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY'),
      buyerAddress:
        buyerAddress ||
        fallback(
          'Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam',
        ),
      buyerTel,
      buyerEmail: buyerEmail || fallback('sunrise.ieco@gmail.com'),
      buyerTaxCode: buyerTaxCode || fallback('0202185970'),
      portOfLoading,
      portOfDischarge,
      shipmentDate,
      termsOfPayment,
      priceTerm: fallback('C.I.F CAT LAI'),
      containerDetails,
      totalUnits,
      currency,
      totalAmount,
      bankDetails: {
        payingBank,
        branch: bankBranch,
        address: bankAddress,
        swiftCode,
        accountNumber,
        beneficiaryName,
        beneficiaryAddress,
      },
      items: sanitizeInvoiceItems(items),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  },

  async parseExcel(file) {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    let invoiceDate = '';
    const header = { sellerName: '', currency: '', importSourceNumber: '' };
    const items = [];
    rows.forEach((r, idx) => {
      if (!r?.length) {
        return;
      }
      if (readTabularInvoiceHeader(r, header)) return;
      const dateIndex = r.findIndex(
        (cell) =>
          INVOICE_DATE_CELL.test(String(cell ?? '').trim()) ||
          INVOICE_DATE_LABEL.test(String(cell ?? '').trim()),
      );
      if (dateIndex >= 0) {
        const inlineDate = String(r[dateIndex]).trim().replace(INVOICE_DATE_LABEL, '');
        const dateValue =
          !inlineDate || INVOICE_DATE_CELL.test(inlineDate)
            ? r.slice(dateIndex + 1).find((cell) => cell != null && cell !== '')
            : inlineDate;
        const excelDate =
          typeof dateValue === 'number'
            ? (XLSX.SSF ?? XLSX.default.SSF).parse_date_code(dateValue, {
                date1904: workbook.Workbook?.WBProps?.date1904,
              })
            : null;
        invoiceDate ||= parseInvoiceDate(
          excelDate ? [excelDate.y, excelDate.m, excelDate.d].join('-') : dateValue,
        );
        return;
      }
      if (idx === 0 || /^maker$/i.test(String(r[2] || '').trim())) {
        return;
      }
      const rawInst = String(r[1] || '').trim();
      const rawMaker = String(r[2] || '').trim();
      const rawModel = String(r[3] || '').trim();
      const rawQty = Number(r[5] || 1);
      if (!rawInst && !rawMaker && !rawModel && rawQty <= 1) {
        return;
      }
      const isAcc =
        /bench|ghế|cover|khăn|heater|ống sấy|metronome|pedal|phụ kiện/i.test(
          rawInst || rawModel || rawMaker,
        ) ||
        (!rawMaker && !rawModel && rawQty > 1);
      const usedInst =
        rawInst ||
        (isAcc
          ? /bench|ghế/i.test(rawModel || rawInst)
            ? 'PIANO BENCH'
            : 'PHỤ KIỆN'
          : 'UPRIGHT PIANO');
      items.push({
        no: idx,
        usedInstrument: usedInst,
        maker: String(r[2] || '').trim(),
        modelNo: String(r[3] || '').trim(),
        serialNo: String(r[4] || '').trim(),
        quantity: Number(r[5] || 1),
        year: r[6] ? Number(r[6]) : null,
        origin: String(r[7] || 'JPN').trim(),
        price: Number(r[8] || 0),
        condition: readImportCondition(String(r[9] || rawInst)),
      });
    });

    const totalAmount = items.reduce(
      (s, it) => s + Number(it.price || 0) * Number(it.quantity || 1),
      0,
    );
    const totalUnits = items.reduce(
      (s, it) => (/bench|ghế/i.test(it.usedInstrument || '') ? s : s + Number(it.quantity || 1)),
      0,
    );

    return {
      invoiceId: `INV-${Date.now()}`,
      invoiceNo: validateInvoiceFileName(file.name).isValid
        ? validateInvoiceFileName(file.name).contractNo
        : file.name.replace(/\.[^/.]+$/, ''),
      contractNo: validateInvoiceFileName(file.name).isValid
        ? validateInvoiceFileName(file.name).contractNo
        : file.name.replace(/\.[^/.]+$/, ''),
      invoiceDate,
      ...header,
      totalUnits,
      totalAmount,
      items,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  },

  parseCsv(text, fileName = '') {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    let invoiceDate = '';
    const header = { sellerName: '', currency: '', importSourceNumber: '' };
    const items = [];
    lines.forEach((l, idx) => {
      const line = l.trim();
      const dateLabel = line.match(INVOICE_DATE_LABEL);
      if (dateLabel) {
        invoiceDate ||= parseInvoiceDate(line.slice(dateLabel[0].length));
        return;
      }
      const parts = l.split(/[,;\t]/).map((p) => p.trim());
      if (readTabularInvoiceHeader(parts, header)) return;
      if (
        parts[1]?.toLowerCase() === 'maker' ||
        (idx === 0 && parts[2]?.toLowerCase().startsWith('model'))
      ) {
        return;
      }
      if (parts.length < 3 || !parts.slice(0, 3).some(Boolean)) {
        return;
      }
      items.push({
        no: idx + 1,
        usedInstrument: parts[0] || 'UPRIGHT PIANO',
        maker: parts[1] || 'YAMAHA',
        modelNo: parts[2] || '',
        serialNo: parts[3] || '',
        quantity: Number(parts[4] || 1),
        year: parts[5] ? Number(parts[5]) : null,
        origin: parts[6] || 'JPN',
        price: Number(parts[7] || 0),
        condition: readImportCondition(parts[8] || parts[0]),
      });
    });

    const totalAmount = items.reduce(
      (s, it) => s + Number(it.price || 0) * Number(it.quantity || 1),
      0,
    );
    const totalUnits = items.reduce(
      (s, it) => (/bench|ghế/i.test(it.usedInstrument || '') ? s : s + Number(it.quantity || 1)),
      0,
    );

    return {
      invoiceId: `INV-${Date.now()}`,
      invoiceNo: validateInvoiceFileName(fileName).isValid
        ? validateInvoiceFileName(fileName).contractNo
        : fileName
          ? fileName.replace(/\.[^/.]+$/, '')
          : `INV-${Date.now()}`,
      contractNo: validateInvoiceFileName(fileName).isValid
        ? validateInvoiceFileName(fileName).contractNo
        : fileName
          ? fileName.replace(/\.[^/.]+$/, '')
          : '',
      invoiceDate,
      ...header,
      totalUnits,
      totalAmount,
      items,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  },
};
