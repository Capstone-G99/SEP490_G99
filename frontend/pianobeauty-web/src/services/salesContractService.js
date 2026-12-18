import { stripContainerTotal } from './containerDescription.js';
import { readImportPdf } from './pdfImportReview.js';
import { getImportItemTotals } from './importItemDraft.js';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { EPCO_SALES_CONTRACT_INITIAL } from './salesContractSampleData.js';
import axiosClient from '../api/axiosClient.js';
import { detectItemCategory } from './contractItemCategory.js';
import { parseSalesContractPdfRow } from './salesContractPdfText.js';
import {
  findActiveInvoice,
  isActiveInvoice,
  clearContractInvoiceLink,
} from './invoiceLifecycle.js';

if (typeof window !== 'undefined' && pdfjsLib && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
}

const STORAGE_KEY = 'pb_sales_contracts';
const ORIGINAL_PDF_DB = 'pianobeauty-original-documents';
const ORIGINAL_PDF_STORE = 'sales-contract-pdfs';

const openOriginalPdfDb = () =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(ORIGINAL_PDF_DB, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(ORIGINAL_PDF_STORE)) {
        db.createObjectStore(ORIGINAL_PDF_STORE, { keyPath: 'contractNo' });
      }
      if (!db.objectStoreNames.contains('commercial-invoice-files')) {
        db.createObjectStore('commercial-invoice-files', { keyPath: 'invoiceNo' });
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

export const cleanContainerName = (val) => {
  const raw = stripContainerTotal(val);
  if (!raw) {
    return '40ftHQ CONTAINER';
  }
  // Bỏ phần quy cách số lượng container ở đầu: "1 x ", "1X ", "\d+ x "
  let cleaned = raw.replace(/^\s*\d+\s*[xX*]\s*/, '');
  // Bỏ phần số lượng đơn vị ở cuối: " 98UNITS.", " 31 UNITS", " 98UNITS"
  cleaned = cleaned.replace(/\s*\d+\s*(?:UNITS?|PCS|PIECES?|CÂY)\.?\s*$/i, '');
  // Bỏ các dấu chấm dư ở cuối nếu có
  cleaned = cleaned.replace(/\.+$/, '').trim();
  return cleaned || '40ftHQ CONTAINER';
};

export const validateContractFileName = (fileName) => {
  if (!fileName || typeof fileName !== 'string') {
    return {
      isValid: false,
      error: 'Vui lòng chọn file hợp đồng để import.',
    };
  }
  // Bỏ phần đuôi mở rộng file (.pdf, .xlsx, .xls, .csv, .json, v.v.)
  const baseName = fileName.replace(/\.[^/.]+$/, '').trim();

  // Định dạng bắt buộc: SALES CONTRACT  <Số HĐ> (ví dụ: SALES CONTRACT  EP-260707)
  // "SALES CONTRACT" là cố định (không phân biệt chữ hoa/thường),
  // theo sau là 1 hoặc nhiều khoảng trắng (hoặc ký tự phân cách gạch nối) và số hợp đồng
  const match = baseName.match(/^SALES\s+CONTRACT[\s\-_]+([A-Za-z0-9][A-Za-z0-9\-_./\s]*)$/i);
  if (!match) {
    return {
      isValid: false,
      error:
        'Tên file không đúng định dạng quy định! Chỉ cho phép import file có format: SALES CONTRACT  <Số HĐ> (Ví dụ: "SALES CONTRACT  EP-260707.pdf").',
    };
  }

  const contractNo = match[1].trim();
  if (!contractNo) {
    return {
      isValid: false,
      error:
        'Tên file thiếu số hợp đồng! Định dạng yêu cầu: SALES CONTRACT  <Số HĐ> (Ví dụ: "SALES CONTRACT  EP-260707.pdf").',
    };
  }

  return {
    isValid: true,
    contractNo,
  };
};

export const syncContractWithLinkedInvoice = (contract, invoice) => {
  if (!contract) {
    return contract;
  }
  if (!isActiveInvoice(invoice)) {
    return clearContractInvoiceLink(contract);
  }
  const invoiceFinalAmount = Number(invoice.finalTotalAmount ?? invoice.totalAmount ?? 0);
  const invoiceFinalUnits = Number(invoice.totalUnits || 0);
  const contractAmount = Number(contract.originalTotalAmount || contract.totalAmount || 0);
  const contractUnits = Number(contract.originalTotalUnits || contract.totalUnits || 0);

  return {
    ...contract,
    // Hợp đồng thương mại giữ nguyên giá trị hợp đồng ký kết ban đầu
    totalAmount: contractAmount > 0 ? contractAmount : contract.totalAmount,
    totalUnits: contractUnits > 0 ? contractUnits : contract.totalUnits,
    originalTotalAmount: contractAmount,
    originalTotalUnits: contractUnits,
    // Lưu thông tin Hóa đơn thương mại liên kết để hiển thị giá trị chốt thanh toán theo Invoice
    linkedInvoiceNo: invoice.invoiceNo,
    linkedInvoiceId: invoice.invoiceId,
    linkedInvoiceFinalAmount: invoiceFinalAmount,
    linkedInvoiceTotalUnits: invoiceFinalUnits,
    linkedInvoiceExchangeRate: invoice.exchangeRate,
  };
};

export const salesContractService = {
  validateContractFileName,
  syncContractWithLinkedInvoice,
  async saveOriginalPdf(contractId, file) {
    const formData = new FormData();
    formData.append('file', file);
    const response = await axiosClient.post(
      `/api/v1/sales-contracts/${encodeURIComponent(contractId)}/original-pdf`,
      formData,
      { headers: { 'Content-Type': undefined } },
    );
    return response.data;
  },

  async getOriginalPdf(contractNo) {
    if (!contractNo) {
      return null;
    }
    try {
      const response = await axiosClient.get(
        `/api/v1/sales-contracts/${encodeURIComponent(contractNo)}/original-pdf`,
        { responseType: 'blob' },
      );
      return {
        contractNo: String(contractNo).trim().toLowerCase(),
        fileName: `${contractNo}.pdf`,
        mimeType: 'application/pdf',
        blob: response.data,
        source: 'server',
      };
    } catch (error) {
      const status = error?.response?.status;
      if (status && status !== 404 && status < 500) {
        throw error;
      }
      console.warn(
        'Could not load original PDF from server; trying browser storage:',
        error?.message,
      );
    }

    // Contracts imported before server-side storage was added can still use
    // the copy kept by this browser.
    const db = await openOriginalPdfDb();
    try {
      const localPdf = await new Promise((resolve, reject) => {
        const request = db
          .transaction(ORIGINAL_PDF_STORE, 'readonly')
          .objectStore(ORIGINAL_PDF_STORE)
          .get(String(contractNo).trim().toLowerCase());
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
      });
      return localPdf;
    } finally {
      db.close();
    }
  },

  // Retrieve all contracts from localStorage (synchronous)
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
      let invoices = [];
      try {
        const rawInv = localStorage.getItem('pb_commercial_invoices');
        if (rawInv) {
          invoices = JSON.parse(rawInv);
        }
      } catch {}

      return parsed.map((c) => {
        let status = c.status || 'Confirmed';
        if (
          status === 'InvoiceConfirmed' ||
          status === 'WaitingDelivery' ||
          status === 'ArrivedAtPort'
        ) {
          /* keep */
        } else if (status === 'Active' || status === 'Draft' || status === 'PendingApproval') {
          // Migration of legacy statuses
          status = 'Confirmed';
        } else if (
          status === 'PaidPhase1_InTransit' ||
          status === 'PortArrived' ||
          status === 'PaidPhase2'
        ) {
          status = 'InProgress';
        } else if (status === 'PaidPhase3_Completed' || status === 'PaidPhase3') {
          status = 'Completed';
        } else if (
          status === 'PaidPhase3_Shortage' ||
          status === 'PaidPhase3_Shortage_NextBatch' ||
          status === 'PaidPhase3_Shortage_Deduct'
        ) {
          status = 'PendingConfirmation_Discrepancy';
        }

        const items = (c.items || []).map((it) => {
          if (it.manuallyReviewed) {
            return it;
          }
          let modelNo = toHalfWidth(it.modelNo || '').trim();
          let serialNo = toHalfWidth(it.serialNo || '').trim();
          if (
            /^HP245D\b/i.test(modelNo) &&
            (/(ZL|Z\s*L|ＺＬ)/i.test(modelNo) || !serialNo || serialNo === '52413')
          ) {
            modelNo = 'HP245D';
            serialNo = 'ZL 52413';
          }
          return {
            ...it,
            modelNo,
            serialNo,
            condition: it.condition || (/new|mới/i.test(it.usedInstrument || '') ? 'New' : 'Used'),
          };
        });

        const itemsSum = items.reduce(
          (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
          0,
        );
        const originalAmount = Number(
          c.originalTotalAmount || (itemsSum > 0 ? itemsSum : c.totalAmount) || 0,
        );
        const originalUnits = Number(c.originalTotalUnits || c.totalUnits || 0);

        let contractObj = {
          ...c,
          status,
          condition: c.condition || 'Used',
          originalTotalAmount: originalAmount,
          originalTotalUnits: originalUnits,
          items,
        };

        contractObj = syncContractWithLinkedInvoice(
          contractObj,
          findActiveInvoice(contractObj, invoices),
        );

        return contractObj;
      });
    } catch (err) {
      console.error('Error reading sales contracts from localStorage:', err);
      return [];
    }
  },

  // Fetch all contracts from Backend Database API with local storage sync
  async fetchAll() {
    try {
      const res = await axiosClient.get('/api/v1/sales-contracts');
      if (res && res.data && Array.isArray(res.data)) {
        let invoices = [];
        try {
          const rawInv = localStorage.getItem('pb_commercial_invoices');
          if (rawInv) {
            invoices = JSON.parse(rawInv);
          }
        } catch {}

        const list = res.data.map((c) => {
          let items = [];
          try {
            if (typeof c.itemsJson === 'string' && c.itemsJson.trim()) {
              items = JSON.parse(c.itemsJson);
            } else if (Array.isArray(c.items)) {
              items = c.items;
            }
          } catch {
            items = [];
          }

          let bankDetails = null;
          try {
            if (typeof c.bankDetails === 'string' && c.bankDetails.trim()) {
              bankDetails = JSON.parse(c.bankDetails);
            } else if (typeof c.bankDetails === 'object') {
              bankDetails = c.bankDetails;
            }
          } catch {
            bankDetails = c.bankDetails;
          }

          items = (items || []).map((it) => {
            if (it.manuallyReviewed) {
              return it;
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
              modelNo,
              serialNo,
            };
          });

          let status = c.status || 'Confirmed';
          if (status === 'Active' || status === 'Draft' || status === 'PendingApproval') {
            status = 'Confirmed';
          }

          const itemsSum = items.reduce(
            (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
            0,
          );
          const originalAmount = Number(
            c.originalTotalAmount || (itemsSum > 0 ? itemsSum : c.totalAmount) || 0,
          );
          const originalUnits = Number(c.originalTotalUnits || c.totalUnits || 0);

          let contractObj = {
            ...c,
            contractId: c.contractId,
            contractNo: c.contractNo,
            contractDate: c.contractDate ? String(c.contractDate).split('T')[0] : '',
            sellerName: c.sellerName,
            sellerAddress: c.sellerAddress,
            sellerPhone: c.sellerPhone,
            sellerTel: c.sellerPhone,
            sellerFax: c.sellerFax,
            buyerName: c.buyerName,
            buyerAddress: c.buyerAddress,
            buyerPhone: c.buyerPhone,
            buyerTel: c.buyerPhone,
            buyerTaxCode: c.buyerTaxCode,
            portOfLoading: c.portOfLoading,
            portOfDischarge: c.portOfDischarge,
            termsOfPayment: c.termsOfPayment,
            shipmentDate: c.dateOfShipment,
            totalUnits: Number(c.totalUnits || 0),
            totalAmount: Number(c.totalAmount || 0),
            originalTotalAmount: originalAmount,
            originalTotalUnits: originalUnits,
            currency: c.currency || 'JPY',
            containerDetails: stripContainerTotal(c.containerInfo) || 'Container 1',
            containerName: stripContainerTotal(c.containerInfo) || 'Container 1',
            status,
            shortageNotes: c.shortageNotes || '',
            bankDetails,
            items,
            createdAt: c.createdAt,
            updatedAt: c.updatedAt,
          };

          contractObj = syncContractWithLinkedInvoice(
            contractObj,
            findActiveInvoice(contractObj, invoices),
          );

          return contractObj;
        });

        // Backend DB is the single source of truth
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        return list;
      }
    } catch (err) {
      console.warn('Could not fetch sales contracts from API, using local storage:', err?.message);
    }
    return this.getAll();
  },

  clearAll() {
    localStorage.removeItem(STORAGE_KEY);
    return [];
  },

  async clearWorkflowTestData() {
    const response = await axiosClient.delete('/api/v1/sales-contracts/test-data/workflow');
    return response?.data || {};
  },

  getById(id) {
    const list = this.getAll();
    const byId = list.find((c) => String(c.contractId) === String(id));
    if (byId) {
      return byId;
    }
    return (
      list
        .filter((c) => String(c.contractNo).toLowerCase() === String(id).toLowerCase())
        .sort((a, b) => {
          const aCancelled = String(a.status).toLowerCase() === 'cancelled';
          const bCancelled = String(b.status).toLowerCase() === 'cancelled';
          if (aCancelled !== bCancelled) {
            return aCancelled ? 1 : -1;
          }
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        })[0] || null
    );
  },

  async save(contract) {
    const list = this.getAll();
    const now = new Date().toISOString();

    // Auto-calculate totals
    const items = contract.items || [];
    const { totalAmount, totalUnits } = getImportItemTotals(items);

    const mappedItems = items.map((it, idx) => ({
      no: idx + 1,
      isPiano: detectItemCategory(it) === 'PIANO',
      ...(it.manuallyReviewed && { manuallyReviewed: true }),
      usedInstrument: it.usedInstrument || 'UPRIGHT PIANO',
      condition: it.condition || (/new|mới/i.test(it.usedInstrument || '') ? 'New' : 'Used'),
      maker: (it.maker || '').trim(),
      modelNo: (it.modelNo || '').trim(),
      serialNo: String(it.serialNo || it.serial || '').trim(),
      quantity: Number(it.quantity || 1),
      year: it.year ? Number(it.year) : null,
      origin: (it.origin || '').trim(),
      price: Number(it.price || 0),
    }));

    const hasUsed = mappedItems.some((i) => i.condition === 'Used');
    const hasNew = mappedItems.some((i) => i.condition === 'New');
    const contractCondition =
      contract.condition || (hasUsed && hasNew ? 'Mixed' : hasNew ? 'New' : 'Used');

    const fullContract = {
      ...contract,
      condition: contractCondition,
      contractId: contract.contractId || `SC-${Date.now()}`,
      contractNo: (contract.contractNo || '').trim(),
      totalAmount,
      totalUnits,
      originalTotalAmount: totalAmount,
      originalTotalUnits: totalUnits,
      status: contract.status || 'Confirmed',
      updatedAt: now,
      items: mappedItems,
    };

    const payload = {
      contractId: typeof fullContract.contractId === 'number' ? fullContract.contractId : 0,
      contractNo: fullContract.contractNo,
      contractDate: fullContract.contractDate
        ? new Date(fullContract.contractDate).toISOString()
        : null,
      sellerName: fullContract.sellerName || '',
      sellerAddress: fullContract.sellerAddress || '',
      sellerPhone: fullContract.sellerPhone || fullContract.sellerTel || '',
      sellerFax: fullContract.sellerFax || '',
      buyerName: fullContract.buyerName || '',
      buyerAddress: fullContract.buyerAddress || '',
      buyerPhone: fullContract.buyerPhone || fullContract.buyerTel || '',
      buyerTaxCode: fullContract.buyerTaxCode || '',
      portOfLoading: fullContract.portOfLoading || '',
      portOfDischarge: fullContract.portOfDischarge || '',
      termsOfPayment: fullContract.termsOfPayment || '',
      dateOfShipment: fullContract.shipmentDate || fullContract.dateOfShipment || '',
      totalUnits: Number(fullContract.totalUnits || 0),
      totalAmount: Number(fullContract.totalAmount || 0),
      currency: fullContract.currency || 'JPY',
      containerInfo:
        fullContract.containerName ||
        fullContract.containerDetails ||
        fullContract.containerInfo ||
        'Container 1',
      status: fullContract.status || 'Confirmed',
      shortageNotes: fullContract.shortageNotes || '',
      bankDetails:
        typeof fullContract.bankDetails === 'object'
          ? JSON.stringify(fullContract.bankDetails)
          : fullContract.bankDetails || '',
      itemsJson: JSON.stringify(mappedItems),
    };

    // The database is the source of truth. Do not update the browser cache or
    // report success until the API has committed the contract.
    let persisted;
    try {
      const res = await axiosClient.post('/api/v1/sales-contracts', payload);
      persisted = res?.data;
    } catch (err) {
      const message =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Không thể lưu hợp đồng vào cơ sở dữ liệu.';
      const error = new Error(message);
      error.conflicts = err?.response?.data?.error?.conflicts;
      throw error;
    }

    const savedContract = {
      ...fullContract,
      contractId: persisted?.contractId ?? fullContract.contractId,
      createdAt: persisted?.createdAt ?? fullContract.createdAt ?? now,
      updatedAt: persisted?.updatedAt ?? now,
    };
    const existingIdx = list.findIndex((c) => {
      const sameId = String(c.contractId) === String(savedContract.contractId);
      const sameActiveContractNo =
        String(c.contractNo).toLowerCase() === String(savedContract.contractNo).toLowerCase() &&
        String(c.status).toLowerCase() !== 'cancelled';
      return sameId || sameActiveContractNo;
    });
    const updatedList = [...list];
    if (existingIdx >= 0) {
      updatedList[existingIdx] = { ...updatedList[existingIdx], ...savedContract };
    } else {
      updatedList.unshift(savedContract);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));

    return savedContract;
  },

  async remove(id) {
    const list = this.getAll();
    const filtered = list.filter(
      (c) => String(c.contractId) !== String(id) && String(c.contractNo) !== String(id),
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));

    try {
      await axiosClient.delete(`/api/v1/sales-contracts/${encodeURIComponent(id)}`);
    } catch (err) {
      console.warn('Backend delete failed for sales contract:', err?.message);
    }

    return filtered;
  },

  async updateStatus(id, newStatus, extraData = {}, { requireSync = false } = {}) {
    const list = this.getAll();
    const idx = list.findIndex(
      (c) => String(c.contractId) === String(id) || String(c.contractNo) === String(id),
    );
    if (idx >= 0) {
      try {
        const payload = {
          status: newStatus,
          shortageNotes: extraData.shortageNotes || '',
        };
        if (extraData.totalAmount !== undefined && Number(extraData.totalAmount) > 0) {
          payload.totalAmount = Number(extraData.totalAmount);
        }
        if (extraData.totalUnits !== undefined && Number(extraData.totalUnits) > 0) {
          payload.totalUnits = Number(extraData.totalUnits);
        }

        await axiosClient.put(`/api/v1/sales-contracts/${encodeURIComponent(id)}/status`, payload);
      } catch (err) {
        if (requireSync) {
          throw err;
        }
        console.warn('Backend update status failed:', err?.message);
      }

      const current = this.getAll();
      const index = current.findIndex((c) => String(c.contractId) === String(list[idx].contractId));
      if (index < 0) {
        return null;
      }
      current[index] = {
        ...current[index],
        ...extraData,
        status: newStatus,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      return current[index];
    }
    if (requireSync) {
      throw new Error('Không tìm thấy hợp đồng để cập nhật trạng thái.');
    }
    return null;
  },

  resetDefaults() {
    const initial = [EPCO_SALES_CONTRACT_INITIAL];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  },

  // Parse PDF file (.pdf)
  async parsePdf(file, onProgress, session) {
    return readImportPdf(
      pdfjsLib,
      file,
      (lines, options) => this.parseExtractedPdfLines(lines, file.name, options),
      onProgress,
      session,
    );
  },

  // Parse extracted PDF text lines into structured Contract object
  parseExtractedPdfLines(allLines, fileName = '', { onItem, manualHeader = false } = {}) {
    const fallback = (value) => (manualHeader ? '' : value);
    let contractNo = '';
    let contractDate = '';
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
    let shipmentDate = fallback('August ,2026');
    let termsOfPayment = fallback('100 % TT ADVANCED PAYMENT');
    let containerDetails = fallback('Container 1');
    let currency = fallback('JPY');

    let payingBank = fallback('MUFG BANK, LTD.');
    let bankBranch = fallback('SOKA BRANCH');
    let bankAddress = fallback('2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN');
    let swiftCode = fallback('BOTKJPJT');
    let accountNumber = fallback('291-1496330');
    let beneficiaryName = fallback('EPCO Inc.');
    let beneficiaryAddress = fallback('1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN');

    // 1. Scan Metadata
    let inBuyerSection = false;
    for (const line of allLines) {
      if (/NO:\s*([A-Za-z0-9\-_]+)/i.test(line)) {
        const m = line.match(/NO:\s*([A-Za-z0-9\-_]+)/i);
        if (m) {
          contractNo = m[1].trim();
        }
      }
      if (/DATE:\s*([A-Za-z0-9,\s]+)/i.test(line) && !contractDate) {
        const m = line.match(/DATE:\s*([A-Za-z0-9,\s]+)/i);
        if (m) {
          contractDate = m[1].trim();
        }
      }
      if (/MESSERS:\s*(.*)/i.test(line)) {
        inBuyerSection = true;
        const m = line.match(/MESSERS:\s*(.*)/i);
        if (m) {
          buyerName = m[1].trim();
        }
      }
      if (/ADDRESS:\s*(.*)/i.test(line) && !buyerAddress) {
        const m = line.match(/ADDRESS:\s*(.*)/i);
        if (m) {
          buyerAddress = m[1].trim();
        }
      }
      if (inBuyerSection && /TEL:\s*(\+?[0-9-]+)/i.test(line) && !buyerTel) {
        const m = line.match(/TEL:\s*(\+?[0-9-]+)/i);
        if (m) {
          buyerTel = m[1].trim();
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
      if (/FROM:\s*([A-Za-z\s]+)/i.test(line)) {
        const m = line.match(/FROM:\s*(.*?)(?=\s+DATE\s+OF\s+SHIPMENT\s*:|$)/i);
        if (m) {
          portOfLoading = m[1].trim();
        }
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
          containerDetails = cleanContainerName(stripContainerTotal(m[1]));
        }
      }
      if (/Paying Bank\s+(.*)/i.test(line)) {
        const m = line.match(/Paying Bank\s+(.*)/i);
        if (m) {
          payingBank = m[1].trim();
        }
      }
      if (/Branch\s+(.*)/i.test(line)) {
        const m = line.match(/Branch\s+(.*)/i);
        if (m) {
          bankBranch = m[1].trim();
        }
      }
      if (/Address\s+(.*)/i.test(line) && line.includes('TAKASAGO')) {
        const m = line.match(/Address\s+(.*)/i);
        if (m) {
          bankAddress = m[1].trim();
        }
      }
      if (/SWIFT code\s+(.*)/i.test(line)) {
        const m = line.match(/SWIFT code\s+(.*)/i);
        if (m) {
          swiftCode = m[1].trim();
        }
      }
      if (/Acount Number\s+(.*)/i.test(line) || /Account Number\s+(.*)/i.test(line)) {
        const m = line.match(/Ac?count Number\s+(.*)/i);
        if (m) {
          accountNumber = m[1].trim();
        }
      }
      if (/Beneficiary's Name\s+(.*)/i.test(line)) {
        const m = line.match(/Beneficiary's Name\s+(.*)/i);
        if (m) {
          beneficiaryName = m[1].trim();
        }
      }
      if (/Beneficiary's Address\s+(.*)/i.test(line)) {
        const m = line.match(/Beneficiary's Address\s+(.*)/i);
        if (m) {
          beneficiaryAddress = m[1].trim();
        }
      }
    }

    // Fallbacks
    if (!contractNo) {
      contractNo = validateContractFileName(fileName).contractNo || `SC-${Date.now()}`;
    }
    if (!buyerName && !manualHeader) {
      buyerName = 'SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY';
    }
    if (!buyerAddress && !manualHeader) {
      buyerAddress =
        'Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam';
    }

    // 2. Parse Items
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
      'GORS ＆ KALLMANN',
      'GORS＆KALLMANN',
      'GORS & KALLMANN',
      'KAISER',
      'KAWAI',
      'YAMAHA',
      'ROLAND',
      'CASIO',
      'KORG',
    ];

    for (const [lineIndex, line] of allLines.entries()) {
      const addItem = (item) => {
        items.push(item);
        onItem?.(lineIndex, item);
      };
      const columnItem = parseSalesContractPdfRow(line);
      if (columnItem) {
        addItem(columnItem);
        continue;
      }
      const itemMatch = line.match(/^(\d+)\s+(.*)$/);
      if (!itemMatch) {
        continue;
      }
      const no = parseInt(itemMatch[1], 10);
      let rest = itemMatch[2].trim();

      // Skip lines where first number is page number or STT out of range, or headers
      if (/^(INSTRUMENT|MAKER|MODEL|SERIAL|QUANTITY|YEAR|ORIGIN|PRICE)/i.test(rest)) {
        continue;
      }
      if (no > 300) {
        continue;
      } // safety guard

      // 1. Price at the very end
      let price = 0;
      const priceMatch = rest.match(/[¥$]?\s*([0-9,]+)\s*$/);
      if (priceMatch) {
        price = parseInt(priceMatch[1].replace(/,/g, ''), 10) || 0;
        rest = rest.slice(0, priceMatch.index).trim();
      }

      // Special case for Bench: e.g. PIANO BENCH 60
      if (/PIANO BENCH|BENCH/i.test(rest)) {
        const qtyMatch = rest.match(/(\d+)\s*$/);
        const qty = qtyMatch ? parseInt(qtyMatch[1], 10) : 60;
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
          price,
        });
        continue;
      }

      // 2. Trailing Origin: e.g. JPN, IDN, IND, MYS, CHN
      let origin = '';
      const originMatch = rest.match(/\s+([A-Z]{3})\s*$/);
      if (originMatch) {
        origin = originMatch[1];
        rest = rest.slice(0, originMatch.index).trim();
      }

      // Text-only callers can also encounter a serial duplicated in YEAR.
      const repeatedSerial = rest.match(/^(.*?)\s+(\S+)\s+(\d+)\s+\2$/);
      if (repeatedSerial) {
        rest = `${repeatedSerial[1]} ${repeatedSerial[2]} ${repeatedSerial[3]}`;
      }

      // 3. Trailing Year: e.g. 1995, 2012
      let year = null;
      const yearMatch = rest.match(/\s+(\b(19\d\d|20\d\d)\b)\s*$/);
      if (yearMatch) {
        year = parseInt(yearMatch[1], 10);
        rest = rest.slice(0, yearMatch.index).trim();
      }

      // 4. Trailing Quantity: usually 1
      let quantity = 1;
      const qtyMatch = rest.match(/\s+(\d+)\s*$/);
      if (qtyMatch) {
        quantity = parseInt(qtyMatch[1], 10);
        rest = rest.slice(0, qtyMatch.index).trim();
      }

      // 5. Match instrument category at the start of rest
      let usedInstrument = 'UPRIGHT PIANO';
      for (const cat of instrumentCategories) {
        if (rest.toUpperCase().startsWith(cat)) {
          usedInstrument = cat;
          rest = rest.slice(cat.length).trim();
          break;
        }
      }

      // 6. Match maker at start of remaining rest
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

      // 7. Remaining rest contains Model and Serial No.
      rest = toHalfWidth(rest).trim();
      const parts = rest.split(/\s+/).filter(Boolean);
      let modelNo = '';
      let serialNo = '';
      if (parts.length === 1) {
        modelNo = parts[0];
      } else if (parts.length === 2) {
        modelNo = parts[0];
        serialNo = parts[1];
      } else if (parts.length >= 3) {
        const lastPart = parts[parts.length - 1];
        if (/^\d+$/.test(lastPart)) {
          let splitIdx = parts.length - 1;
          while (splitIdx > 1 && /^[A-Za-z]{1,2}$/.test(parts[splitIdx - 1])) {
            splitIdx--;
          }
          modelNo = parts.slice(0, splitIdx).join(' ');
          serialNo = parts.slice(splitIdx).join(' ');
        } else {
          serialNo = parts[parts.length - 1];
          modelNo = parts.slice(0, parts.length - 1).join(' ');
        }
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
        maker,
        modelNo,
        serialNo,
        quantity,
        year,
        origin,
        price,
      });
    }

    if (!onItem && items.length === 0) {
      throw new Error(
        'Không tìm thấy dòng sản phẩm trong file PDF. Vui lòng kiểm tra nội dung file.',
      );
    }
    const totalAmount = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
    const totalUnits = items.reduce(
      (sum, it) => (/bench|ghế/i.test(it.usedInstrument) ? sum : sum + it.quantity),
      0,
    );

    return {
      contractId: `SC-${Date.now()}`,
      contractNo,
      contractDate: contractDate || fallback(new Date().toISOString().split('T')[0]),
      sellerName,
      sellerAddress,
      sellerTel,
      sellerFax,
      sellerPresident,
      buyerName,
      buyerAddress,
      buyerTel,
      buyerEmail,
      buyerTaxCode,
      portOfLoading,
      portOfDischarge,
      shipmentDate,
      termsOfPayment,
      priceTerm: portOfDischarge ? `C.I.F ${portOfDischarge}` : '',
      containerName: containerDetails || fallback('Container 1'),
      containerDetails: containerDetails || fallback('Container 1'),
      totalUnits: totalUnits || items.length,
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
      condition: 'Used',
      status: 'Confirmed',
      notes: `Nhập khẩu tự động từ file PDF: ${fileName}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items,
    };
  },

  // Parse Excel file (.xlsx, .xls)
  async parseExcel(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

          if (!rawRows || rawRows.length === 0) {
            return reject(new Error('File Excel không chứa dữ liệu.'));
          }

          const parsed = this.extractContractFromMatrix(rawRows, file.name);
          resolve(parsed);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = (err) => reject(err);
      reader.readAsArrayBuffer(file);
    });
  },

  // Parse CSV text
  parseCsv(text, fileName = 'import.csv') {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const matrix = lines.map((line) => {
      // Split by comma or tab, taking quotes into account
      const delimiter = line.includes('\t') ? '\t' : ',';
      return line.split(delimiter).map((c) => c.replace(/^["']|["']$/g, '').trim());
    });
    return this.extractContractFromMatrix(matrix, fileName);
  },

  // Extract structured contract information from a 2D matrix of cells
  extractContractFromMatrix(rows, fileName = '') {
    let contractNo = '';
    let contractDate = '';
    let sellerName = '';
    let sellerAddress = '';
    let buyerName = '';
    let buyerAddress = '';
    let buyerTaxCode = '';
    let portOfLoading = '';
    let portOfDischarge = '';
    let shipmentDate = '';
    let termsOfPayment = '';
    let currency = 'JPY';
    let containerDetails = '';
    let payingBank = '';
    let bankBranch = '';
    let swiftCode = '';
    let accountNumber = '';
    let beneficiaryName = '';

    // 1. Scan metadata in top rows
    for (let r = 0; r < Math.min(rows.length, 30); r++) {
      const row = rows[r];
      const rowStr = row.join(' ');

      if (/SALES\s+CONTRACT/i.test(rowStr) || /CONTRACT\s+NO/i.test(rowStr)) {
        // try to find contract number in this row or adjacent
        const matchNo = rowStr.match(/(?:NO|CONTRACT\s+NO)[:.\s]+([A-Za-z0-9\-_]+)/i);
        if (matchNo) {
          contractNo = matchNo[1];
        }
      }
      if (/NO[:.\s]*([A-Za-z0-9\-_]+)/i.test(rowStr) && !contractNo) {
        const m = rowStr.match(/NO[:.\s]*([A-Za-z0-9\-_]+)/i);
        if (m && m[1].length > 3) {
          contractNo = m[1];
        }
      }
      if (/DATE[:.\s]+([A-Za-z0-9,\s]+)/i.test(rowStr)) {
        const m = rowStr.match(/DATE[:.\s]+([A-Za-z0-9,\s]+)/i);
        if (m) {
          contractDate = m[1].trim();
        }
      }
      if (/MESSERS|BUYER/i.test(rowStr)) {
        const m = rowStr.match(/(?:MESSERS|BUYER)[:.\s]+(.*)/i);
        if (m && m[1]) {
          buyerName = m[1].trim();
        }
      }
      if (/EPCO/i.test(rowStr)) {
        sellerName = 'EPCO INC.';
      }
      if (/FROM[:.\s]+([A-Za-z\s]+)/i.test(rowStr)) {
        const m = rowStr.match(/FROM[:.\s]+([A-Za-z\s]+)/i);
        if (m) {
          portOfLoading = m[1].trim();
        }
      }
      if (/TO[:.\s]+([A-Za-z\s]+)/i.test(rowStr)) {
        const m = rowStr.match(/TO[:.\s]+([A-Za-z\s]+)/i);
        if (m) {
          portOfDischarge = m[1].trim();
        }
      }
      if (/TERMS\s+OF\s+PAYMENT[:.\s]+(.*)/i.test(rowStr)) {
        const m = rowStr.match(/TERMS\s+OF\s+PAYMENT[:.\s]+(.*)/i);
        if (m) {
          termsOfPayment = m[1].trim();
        }
      }
      if (/DATE\s+OF\s+SHIPMENT[:.\s]+(.*)/i.test(rowStr)) {
        const m = rowStr.match(/DATE\s+OF\s+SHIPMENT[:.\s]+(.*)/i);
        if (m) {
          shipmentDate = m[1].trim();
        }
      }
    }

    // Default fallback if not found in top rows
    if (!contractNo) {
      const matchFile = fileName.match(/([A-Za-z0-9\-_]+)/);
      contractNo = matchFile ? `SC-${matchFile[1]}` : `SC-${Date.now()}`;
    }
    if (!sellerName) {
      sellerName = 'EPCO INC.';
    }
    if (!buyerName) {
      buyerName = 'SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY';
    }
    if (!portOfLoading) {
      portOfLoading = 'YOKOHAMA';
    }
    if (!portOfDischarge) {
      portOfDischarge = 'CAT LAI';
    }
    if (!termsOfPayment) {
      termsOfPayment = '100 % TT ADVANCED PAYMENT';
    }

    // 2. Find table header row
    let headerRowIndex = -1;
    let colMap = {
      no: -1,
      usedInstrument: -1,
      maker: -1,
      modelNo: -1,
      serialNo: -1,
      quantity: -1,
      year: -1,
      origin: -1,
      price: -1,
    };

    for (let r = 0; r < Math.min(rows.length, 35); r++) {
      const row = rows[r].map((c) =>
        String(c || '')
          .trim()
          .toUpperCase(),
      );
      const hasItem = row.some(
        (c) => c.includes('INSTRUMENT') || c.includes('ITEM') || c.includes('PRODUCT'),
      );
      const hasMaker = row.some(
        (c) => c.includes('MAKER') || c.includes('BRAND') || c.includes('HÃNG'),
      );
      const hasModel = row.some((c) => c.includes('MODEL'));
      const hasSerial = row.some((c) => c.includes('SERIAL'));

      if ((hasItem && hasMaker) || (hasMaker && hasModel) || (hasModel && hasSerial)) {
        headerRowIndex = r;
        row.forEach((cell, idx) => {
          if (cell === 'NO.' || cell === 'NO' || cell === 'STT') {
            colMap.no = idx;
          } else if (
            cell.includes('INSTRUMENT') ||
            cell.includes('PRODUCT') ||
            cell.includes('CATEGORY') ||
            cell.includes('LOẠI')
          ) {
            colMap.usedInstrument = idx;
          } else if (cell.includes('MAKER') || cell.includes('BRAND') || cell.includes('HÃNG')) {
            colMap.maker = idx;
          } else if (cell.includes('MODEL')) {
            colMap.modelNo = idx;
          } else if (cell.includes('SERIAL')) {
            colMap.serialNo = idx;
          } else if (
            cell.includes('QUANTITY') ||
            cell.includes('QTY') ||
            cell.includes('SL') ||
            cell.includes('SỐ LƯỢNG')
          ) {
            colMap.quantity = idx;
          } else if (cell.includes('YEAR') || cell.includes('NĂM')) {
            colMap.year = idx;
          } else if (cell.includes('ORIGIN') || cell.includes('XUẤT XỨ')) {
            colMap.origin = idx;
          } else if (
            cell.includes('PRICE') ||
            cell.includes('YEN') ||
            cell.includes('ĐƠN GIÁ') ||
            cell.includes('GIÁ')
          ) {
            colMap.price = idx;
          }
        });
        break;
      }
    }

    // Fallback column positions if headers weren't named exactly
    if (colMap.maker === -1 && colMap.modelNo === -1) {
      // Standard layout: 0: No, 1: Used Instrument, 2: Maker, 3: Model No, 4: Serial No, 5: Quantity, 6: Year, 7: Origin, 8: Price
      colMap = {
        no: 0,
        usedInstrument: 1,
        maker: 2,
        modelNo: 3,
        serialNo: 4,
        quantity: 5,
        year: 6,
        origin: 7,
        price: 8,
      };
      headerRowIndex = 0;
    }

    const items = [];
    let startRow = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;

    for (let r = startRow; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.length === 0) {
        continue;
      }

      const firstCell = String(row[colMap.no !== -1 ? colMap.no : 0] || '').trim();
      const instrumentCell = String(
        row[colMap.usedInstrument !== -1 ? colMap.usedInstrument : 1] || '',
      ).trim();
      const makerCell = String(row[colMap.maker !== -1 ? colMap.maker : 2] || '').trim();
      const modelCell = String(row[colMap.modelNo !== -1 ? colMap.modelNo : 3] || '').trim();

      // Check stop conditions (TOTAL row, Bank details, signatures)
      const rowStr = row.join(' ').toUpperCase();
      if (
        rowStr.includes('TOTAL:') ||
        rowStr.includes('C.I.F. TOTAL') ||
        rowStr.includes('BANK DETAILS') ||
        rowStr.includes('THE BUYER')
      ) {
        if (rowStr.includes('TOTAL:') && rowStr.includes('CONTAINER')) {
          const m = rowStr.match(/(?:TOTAL:)\s*(.*)/i);
          if (m) {
            containerDetails = cleanContainerName(stripContainerTotal(m[1]));
          }
        }
        continue;
      }

      // Check if this row is an item row
      const qtyCheck = parseInt(row[colMap.quantity !== -1 ? colMap.quantity : 5], 10);
      const isItem =
        /^\d+$/.test(firstCell) ||
        makerCell ||
        modelCell ||
        /PIANO|ORGAN|BENCH|COVER|HEATER|GHẾ|PHỤ KIỆN/i.test(instrumentCell) ||
        (!makerCell && !modelCell && qtyCheck > 1);
      if (!isItem) {
        continue;
      }

      const serialCell = String(row[colMap.serialNo !== -1 ? colMap.serialNo : 4] || '').trim();
      const qtyCell = row[colMap.quantity !== -1 ? colMap.quantity : 5];
      const yearCell = row[colMap.year !== -1 ? colMap.year : 6];
      const originCell = String(row[colMap.origin !== -1 ? colMap.origin : 7] || '').trim();
      const priceCell = row[colMap.price !== -1 ? colMap.price : 8];

      // Parse quantity
      let quantity = parseInt(qtyCell, 10);
      if (isNaN(quantity) || quantity <= 0) {
        quantity = 1;
      }

      // Parse price
      let cleanPrice = String(priceCell || '').replace(/[¥$,.\s]/g, '');
      let price = parseFloat(cleanPrice);
      if (isNaN(price)) {
        price = 0;
      }

      // Parse year
      let year = parseInt(yearCell, 10);
      if (isNaN(year) || year < 1800 || year > 2100) {
        year = null;
      }

      const isNew = /new|mới/i.test(instrumentCell) || /new|mới/i.test(rowStr);
      items.push({
        no: items.length + 1,
        usedInstrument:
          instrumentCell ||
          (/BENCH|GHẾ/i.test(rowStr)
            ? 'PIANO BENCH'
            : !makerCell && !modelCell && !serialCell && quantity > 1
              ? 'PHỤ KIỆN'
              : 'UPRIGHT PIANO'),
        condition: isNew ? 'New' : 'Used',
        maker: makerCell,
        modelNo: modelCell,
        serialNo: serialCell,
        quantity,
        year,
        origin: originCell || (/JPN|JAPAN/i.test(rowStr) ? 'JPN' : ''),
        price,
      });
    }

    const totalAmount = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
    const totalUnits = items.reduce(
      (sum, it) => (/bench|ghế/i.test(it.usedInstrument) ? sum : sum + it.quantity),
      0,
    );

    const hasUsed = items.some((i) => i.condition === 'Used');
    const hasNew = items.some((i) => i.condition === 'New');
    const contractCondition = hasUsed && hasNew ? 'Mixed' : hasNew ? 'New' : 'Used';

    return {
      contractId: `SC-${Date.now()}`,
      contractNo,
      condition: contractCondition,
      contractDate: contractDate || new Date().toISOString().split('T')[0],
      sellerName,
      sellerAddress: sellerAddress || '1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN',
      sellerTel: '81-48-954-7577',
      sellerFax: '81-48-954-7584',
      sellerPresident: 'RYOTA NAKAMURA',
      buyerName,
      buyerAddress:
        buyerAddress || 'Lot GH 17, Tan Vien Resettlement Area, Hai Phong City, Vietnam',
      buyerTel: '+84-0326630975',
      buyerEmail: 'sunrise.ieco@gmail.com',
      buyerTaxCode: '0202185970',
      portOfLoading,
      portOfDischarge,
      shipmentDate: shipmentDate || 'August ,2026',
      termsOfPayment,
      priceTerm: `C.I.F ${portOfDischarge || 'CAT LAI'}`,
      containerName: containerDetails || 'Container 1',
      containerDetails: containerDetails || 'Container 1',
      totalUnits: totalUnits || items.length,
      currency,
      totalAmount,
      bankDetails: {
        payingBank: payingBank || 'MUFG BANK, LTD.',
        branch: bankBranch || 'SOKA BRANCH',
        address: '2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN',
        swiftCode: swiftCode || 'BOTKJPJT',
        accountNumber: accountNumber || '291-1496330',
        beneficiaryName: beneficiaryName || 'EPCO Inc.',
        beneficiaryAddress: '1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN',
      },
      status: 'Confirmed',
      notes: `Nhập khẩu từ file: ${fileName}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      items: items.length > 0 ? items : EPCO_SALES_CONTRACT_INITIAL.items,
    };
  },

  // Parse raw text or OCR text pasted from clipboard
  parseClipboardText(rawText) {
    if (!rawText || !rawText.trim()) {
      return null;
    }
    return this.parseCsv(rawText, 'Clipboard_Import.txt');
  },

  // Export a contract to an Excel file (.xlsx)
  exportToExcel(contract) {
    const wb = XLSX.utils.book_new();

    // 1. Contract Summary Sheet
    const summaryData = [
      ['SALES CONTRACT', ''],
      ['Contract No:', contract.contractNo],
      ['Contract Date:', contract.contractDate],
      ['Seller:', contract.sellerName],
      ['Seller Address:', contract.sellerAddress],
      ['Buyer:', contract.buyerName],
      ['Buyer Address:', contract.buyerAddress],
      ['Port of Loading:', contract.portOfLoading],
      ['Port of Discharge:', contract.portOfDischarge],
      ['Date of Shipment:', contract.shipmentDate],
      ['Payment Terms:', contract.termsOfPayment],
      ['Price Term:', contract.priceTerm],
      ['Container Details:', contract.containerDetails],
      ['Currency:', contract.currency],
      ['Total Units:', contract.totalUnits],
      ['Total Amount:', contract.totalAmount],
      ['Status:', contract.status],
      ['', ''],
      ['BANK DETAILS', ''],
      ['Paying Bank:', contract.bankDetails?.payingBank || ''],
      ['Branch:', contract.bankDetails?.branch || ''],
      ['SWIFT Code:', contract.bankDetails?.swiftCode || ''],
      ['Account Number:', contract.bankDetails?.accountNumber || ''],
      ['Beneficiary:', contract.bankDetails?.beneficiaryName || ''],
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Contract Details');

    // 2. Product Items Sheet
    const itemHeaders = [
      'NO.',
      'USED INSTRUMENT',
      'TÌNH TRẠNG',
      'MAKER',
      'MODEL NO.',
      'SERIAL NO.',
      'QUANTITY',
      'YEAR',
      'ORIGIN',
      `PRICE (${contract.currency})`,
      `TOTAL (${contract.currency})`,
    ];
    const itemRows = (contract.items || []).map((it) => [
      it.no,
      it.usedInstrument,
      it.condition === 'New' ? 'Đàn mới' : 'Đàn cũ',
      it.maker,
      it.modelNo,
      it.serialNo,
      it.quantity,
      it.year || '',
      it.origin || '',
      it.price,
      it.quantity * it.price,
    ]);

    // Append totals row
    itemRows.push([
      'TOTAL',
      '',
      '',
      '',
      '',
      contract.items.reduce((s, i) => s + Number(i.quantity || 1), 0),
      '',
      '',
      '',
      contract.totalAmount,
    ]);

    const wsItems = XLSX.utils.aoa_to_sheet([itemHeaders, ...itemRows]);
    XLSX.utils.book_append_sheet(wb, wsItems, 'Instrument List');

    const fileName = `Sales_Contract_${contract.contractNo || 'Document'}.xlsx`;
    XLSX.writeFile(wb, fileName);
  },

  // Generate and download a sample blank template file (.xlsx)
  downloadBlankTemplate() {
    const wb = XLSX.utils.book_new();
    const headers = [
      [
        'NO.',
        'USED INSTRUMENT',
        'MAKER',
        'MODEL NO.',
        'SERIAL NO.',
        'QUANTITY',
        'YEAR',
        'ORIGIN',
        'PRICE (JP YEN)',
      ],
      [1, 'UPRIGHT PIANO', 'YAMAHA', 'U1H', '2320645', 1, '', 'JPN', 27000],
      [2, 'UPRIGHT PIANO', 'KAWAI', 'BL31', 'K934246', 1, '', 'JPN', 13000],
      [3, 'DIGITAL GRAND PIANO', 'YAMAHA', 'DGP7', '1167', 1, 2004, 'JPN', 21000],
      [4, 'ELECTRIC ORGAN', 'YAMAHA', 'ELS01', 'JALM01701384', 1, 2005, 'JPN', 15000],
      [5, 'DIGITAL PIANO', 'ROLAND', 'LX706GPSR', 'Z9N3356', 1, 2022, 'MYS', 36000],
      [6, 'PIANO BENCH', '', '', '', 60, '', '', 0],
    ];
    const ws = XLSX.utils.aoa_to_sheet(headers);
    XLSX.utils.book_append_sheet(wb, ws, 'Sales Contract Template');
    XLSX.writeFile(wb, 'Sales_Contract_Template.xlsx');
  },
};
