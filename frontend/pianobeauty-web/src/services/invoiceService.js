import * as XLSX from "xlsx";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { EPCO_SALES_CONTRACT_ITEMS, EPCO_SALES_CONTRACT_INITIAL } from "./salesContractSampleData";

if (typeof window !== "undefined" && pdfjsLib && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
}

const STORAGE_KEY = "pb_commercial_invoices";

// Default Sample Invoice matching EPCO INC. Commercial Invoice EP-260707
export const EPCO_INVOICE_INITIAL = {
  invoiceId: "INV-EPCO-260707",
  invoiceNo: "EP-260707",
  contractNo: "EP-260707",
  contractId: "SC-EPCO-260707",
  invoiceDate: "2026-06-27",
  sellerName: "EPCO INC.",
  sellerAddress: "1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN",
  sellerTel: "81-48-954-7577",
  sellerFax: "81-48-954-7584",
  sellerPresident: "RYOTA NAKAMURA",
  buyerName: "SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY",
  buyerAddress: "Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam",
  buyerTel: "+84-0326630975",
  buyerEmail: "sunrise.ieco@gmail.com",
  buyerTaxCode: "0202185970",
  portOfLoading: "YOKOHAMA",
  portOfDischarge: "CAT LAI",
  shipmentDate: "August , 2026",
  termsOfPayment: "100% TT ADVANCED PAYMENT",
  priceTerm: "C.I.F CAT LAI",
  containerDetails: "1 x 40ftHQ CONTAINER",
  totalUnits: 98,
  currency: "JPY",
  totalAmount: 1700000,
  bankDetails: {
    payingBank: "MUFG BANK, LTD.",
    branch: "SOKA BRANCH",
    address: "2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN",
    swiftCode: "BOTKJPJT",
    accountNumber: "291-1496330",
    beneficiaryName: "EPCO Inc.",
    beneficiaryAddress: "1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN"
  },
  items: JSON.parse(JSON.stringify(EPCO_SALES_CONTRACT_ITEMS)),
  notes: "Hóa đơn thương mại Commercial Invoice gốc từ EPCO INC. đi kèm tàu container",
  createdAt: "2026-06-27T09:00:00Z",
  updatedAt: "2026-06-27T09:00:00Z",
  reconciliationStatus: "MATCHED",
  reconciliationSummary: {
    matchedCount: 99,
    shortageCount: 0,
    excessCount: 0,
    mismatchCount: 0,
    priceMismatchCount: 0,
    status: "MATCHED",
    statusText: "Khớp hoàn toàn 100% với Hợp đồng EP-260707"
  }
};

// Generate Sample Invoice with deliberate discrepancies for testing & demonstration
export const generateDemoDiscrepancyInvoice = (contract) => {
  const baseItems = JSON.parse(JSON.stringify(contract?.items || EPCO_SALES_CONTRACT_ITEMS));
  
  // 1. Remove item 5 (KAISER K1A 834803) -> Shortage
  const filteredItems = baseItems.filter((it) => it.serialNo !== "834803");

  // 2. Modify item 18 (YAMAHA U3H serial 2326486) -> change serial to 9988771 (Nhầm lẫn Serial)
  const itemToAlter = filteredItems.find((it) => it.serialNo === "2326486");
  if (itemToAlter) {
    itemToAlter.serialNo = "9988771";
  }

  // 3. Modify item 23 (YAMAHA UX3) -> change price from 90,000 to 95,000 (Sai lệch đơn giá)
  const itemPriceAlter = filteredItems.find((it) => it.modelNo === "UX3" && it.serialNo === "3747124");
  if (itemPriceAlter) {
    itemPriceAlter.price = 95000;
  }

  // 4. Reduce piano bench quantity from 60 to 50 -> Shortage of 10 benches
  const bench = filteredItems.find((it) => /bench|ghế/i.test(it.usedInstrument || ""));
  if (bench) {
    bench.quantity = 50;
  }

  // 5. Add 1 extra instrument not in contract -> Excess (Thừa hàng)
  filteredItems.push({
    no: filteredItems.length + 1,
    usedInstrument: "UPRIGHT PIANO",
    maker: "KAWAI",
    modelNo: "BS20",
    serialNo: "1928374",
    quantity: 1,
    year: 1995,
    origin: "JPN",
    price: 35000,
    condition: "Used",
  });

  const totalAmount = filteredItems.reduce((sum, it) => sum + (Number(it.price || 0) * Number(it.quantity || 1)), 0);
  const totalUnits = filteredItems.reduce((sum, it) => {
    return /bench|ghế/i.test(it.usedInstrument || "") ? sum : sum + Number(it.quantity || 1);
  }, 0);

  return {
    invoiceId: `INV-DISCREPANCY-${Date.now()}`,
    invoiceNo: `${contract?.contractNo || "EP-260707"}-DIFF`,
    contractNo: contract?.contractNo || "EP-260707",
    contractId: contract?.contractId || "SC-EPCO-260707",
    invoiceDate: new Date().toISOString().split("T")[0],
    sellerName: contract?.sellerName || "EPCO INC.",
    sellerAddress: contract?.sellerAddress || "1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN",
    sellerTel: contract?.sellerTel || "81-48-954-7577",
    sellerFax: contract?.sellerFax || "81-48-954-7584",
    sellerPresident: contract?.sellerPresident || "RYOTA NAKAMURA",
    buyerName: contract?.buyerName || "SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY",
    buyerAddress: contract?.buyerAddress || "Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam",
    buyerTel: contract?.buyerTel || "+84-0326630975",
    buyerEmail: contract?.buyerEmail || "sunrise.ieco@gmail.com",
    buyerTaxCode: contract?.buyerTaxCode || "0202185970",
    portOfLoading: contract?.portOfLoading || "YOKOHAMA",
    portOfDischarge: contract?.portOfDischarge || "CAT LAI",
    shipmentDate: contract?.shipmentDate || "August , 2026",
    termsOfPayment: contract?.termsOfPayment || "100% TT ADVANCED PAYMENT",
    priceTerm: contract?.priceTerm || "C.I.F CAT LAI",
    containerDetails: contract?.containerDetails || "1 x 40ftHQ CONTAINER",
    totalUnits,
    currency: contract?.currency || "JPY",
    totalAmount,
    bankDetails: contract?.bankDetails || EPCO_INVOICE_INITIAL.bankDetails,
    items: filteredItems,
    notes: "Hóa đơn thử nghiệm phát hiện sai lệch thực tế: 1 thiếu (KAISER K1A), 1 thừa (KAWAI BS20), 1 nhầm Serial (U3H), 1 sai giá (UX3), thiếu 10 ghế",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
};

export const invoiceService = {
  // Retrieve all commercial invoices
  getAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = [EPCO_INVOICE_INITIAL];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        const initial = [EPCO_INVOICE_INITIAL];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      return parsed;
    } catch (err) {
      console.error("Error reading commercial invoices from localStorage:", err);
      return [EPCO_INVOICE_INITIAL];
    }
  },

  getById(id) {
    const list = this.getAll();
    return list.find((i) => String(i.invoiceId) === String(id) || String(i.invoiceNo) === String(id)) || null;
  },

  getByContractNo(contractNo) {
    const list = this.getAll();
    return list.filter((i) => i.contractNo && i.contractNo.toLowerCase() === contractNo.toLowerCase());
  },

  save(invoice) {
    const list = this.getAll();
    const now = new Date().toISOString();

    const items = invoice.items || [];
    const totalAmount = items.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.quantity || 1)), 0);
    const totalUnits = items.reduce((sum, item) => {
      const isBench = /bench|ghế|phụ kiện/i.test(item.usedInstrument || "");
      return isBench ? sum : sum + Number(item.quantity || 1);
    }, 0);

    const fullInvoice = {
      ...invoice,
      invoiceId: invoice.invoiceId || `INV-${Date.now()}`,
      invoiceNo: (invoice.invoiceNo || "").trim(),
      contractNo: (invoice.contractNo || "").trim(),
      totalAmount,
      totalUnits: totalUnits || items.reduce((s, i) => s + Number(i.quantity || 1), 0),
      updatedAt: now,
      createdAt: invoice.createdAt || now,
    };

    const existingIdx = list.findIndex((i) => i.invoiceId === fullInvoice.invoiceId);
    let updatedList;
    if (existingIdx >= 0) {
      updatedList = [...list];
      updatedList[existingIdx] = fullInvoice;
    } else {
      updatedList = [fullInvoice, ...list];
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
    return fullInvoice;
  },

  remove(id) {
    const list = this.getAll();
    const filtered = list.filter((i) => String(i.invoiceId) !== String(id) && String(i.invoiceNo) !== String(id));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    return filtered;
  },

  resetDefaults() {
    const initial = [EPCO_INVOICE_INITIAL];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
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
    if (!invoice || !contract) {
      return {
        summary: {
          status: "UNKNOWN",
          statusText: "Không đủ thông tin để đối chiếu",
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
      _normalizedSerial: (it.serialNo || "").trim().toUpperCase(),
      _cleanMaker: (it.maker || "").trim().toUpperCase(),
      _cleanModel: (it.modelNo || "").trim().toUpperCase(),
      _isBench: /bench|ghế/i.test(it.usedInstrument || ""),
    }));

    const invoiceItems = (invoice.items || []).map((it, idx) => ({
      ...it,
      _origIdx: idx,
      _normalizedSerial: (it.serialNo || "").trim().toUpperCase(),
      _cleanMaker: (it.maker || "").trim().toUpperCase(),
      _cleanModel: (it.modelNo || "").trim().toUpperCase(),
      _isBench: /bench|ghế/i.test(it.usedInstrument || ""),
    }));

    const matchedContractIndices = new Set();
    const matchedInvoiceIndices = new Set();
    const rows = [];

    // Step 1: Match pianos by serial number
    contractItems.forEach((cItem, cIdx) => {
      if (cItem._isBench || !cItem._normalizedSerial) return;

      const invIdx = invoiceItems.findIndex(
        (iItem, iIdx) => !matchedInvoiceIndices.has(iIdx) && !iItem._isBench && iItem._normalizedSerial === cItem._normalizedSerial
      );

      if (invIdx >= 0) {
        matchedContractIndices.add(cIdx);
        matchedInvoiceIndices.add(invIdx);
        const invItem = invoiceItems[invIdx];

        // Check model & maker
        const modelMatch = cItem._cleanModel === invItem._cleanModel;
        const makerMatch = !cItem._cleanMaker || !invItem._cleanMaker || cItem._cleanMaker === invItem._cleanMaker;
        const priceMatch = Number(cItem.price || 0) === Number(invItem.price || 0);

        let rowStatus = "MATCHED";
        let statusLabel = "Khớp hoàn toàn";
        let notes = "Model, Serial và Đơn giá trùng khớp 100%.";

        if (!modelMatch || !makerMatch) {
          rowStatus = "MISMATCH_MODEL";
          statusLabel = "Sai lệch Model";
          notes = `Trùng Serial nhưng khác Model: HĐ [${cItem.maker} ${cItem.modelNo}] vs Invoice [${invItem.maker} ${invItem.modelNo}].`;
        } else if (!priceMatch) {
          rowStatus = "MISMATCH_PRICE";
          statusLabel = "Sai lệch đơn giá";
          const diff = Number(invItem.price || 0) - Number(cItem.price || 0);
          notes = `Trùng Serial & Model nhưng lệch giá: HĐ [¥${Number(cItem.price).toLocaleString()}] vs Invoice [¥${Number(invItem.price).toLocaleString()}] (${diff > 0 ? "+" : ""}${diff.toLocaleString()} JPY).`;
        }

        rows.push({
          key: `match-${cIdx}-${invIdx}`,
          status: rowStatus,
          statusLabel,
          notes,
          type: cItem.usedInstrument || "UPRIGHT PIANO",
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

    // Step 2: Check unmatched items for same Maker + Model but different serial -> "MISMATCH_SERIAL" (Nhầm lẫn số serial)
    contractItems.forEach((cItem, cIdx) => {
      if (matchedContractIndices.has(cIdx) || cItem._isBench) return;

      const invIdx = invoiceItems.findIndex(
        (iItem, iIdx) =>
          !matchedInvoiceIndices.has(iIdx) &&
          !iItem._isBench &&
          cItem._cleanMaker &&
          iItem._cleanMaker === cItem._cleanMaker &&
          cItem._cleanModel &&
          iItem._cleanModel === cItem._cleanModel
      );

      if (invIdx >= 0) {
        matchedContractIndices.add(cIdx);
        matchedInvoiceIndices.add(invIdx);
        const invItem = invoiceItems[invIdx];
        const priceMatch = Number(cItem.price || 0) === Number(invItem.price || 0);

        rows.push({
          key: `serial-diff-${cIdx}-${invIdx}`,
          status: "MISMATCH_SERIAL",
          statusLabel: "Nhầm lẫn Serial",
          notes: `Đúng Model [${cItem.maker} ${cItem.modelNo}] nhưng khác số Serial: HĐ [${cItem.serialNo}] vs Invoice [${invItem.serialNo}].`,
          type: cItem.usedInstrument || "UPRIGHT PIANO",
          contractItem: cItem,
          invoiceItem: invItem,
          maker: cItem.maker,
          modelNo: cItem.modelNo,
          contractSerial: cItem.serialNo,
          invoiceSerial: invItem.serialNo,
          serialNo: `${cItem.serialNo} -> ${invItem.serialNo}`,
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
      if (matchedContractIndices.has(cIdx) || !cItem._isBench) return;

      const invIdx = invoiceItems.findIndex(
        (iItem, iIdx) => !matchedInvoiceIndices.has(iIdx) && iItem._isBench
      );

      if (invIdx >= 0) {
        matchedContractIndices.add(cIdx);
        matchedInvoiceIndices.add(invIdx);
        const invItem = invoiceItems[invIdx];
        const cQty = Number(cItem.quantity || 0);
        const iQty = Number(invItem.quantity || 0);

        let rowStatus = "MATCHED";
        let statusLabel = "Khớp hoàn toàn";
        let notes = `Đủ ${iQty} phụ kiện ghế piano.`;

        if (iQty < cQty) {
          rowStatus = "SHORTAGE";
          statusLabel = "Thiếu số lượng";
          notes = `Thiếu ${cQty - iQty} ghế piano (HĐ: ${cQty}, Invoice: ${iQty}).`;
        } else if (iQty > cQty) {
          rowStatus = "EXCESS";
          statusLabel = "Thừa số lượng";
          notes = `Thừa ${iQty - cQty} ghế piano (HĐ: ${cQty}, Invoice: ${iQty}).`;
        }

        rows.push({
          key: `bench-${cIdx}-${invIdx}`,
          status: rowStatus,
          statusLabel,
          notes,
          type: "PIANO BENCH",
          contractItem: cItem,
          invoiceItem: invItem,
          maker: "EPCO / OEM",
          modelNo: "BENCH",
          serialNo: "N/A",
          contractQty: cQty,
          invoiceQty: iQty,
          contractPrice: Number(cItem.price || 0),
          invoicePrice: Number(invItem.price || 0),
          priceDiff: 0,
        });
      }
    });

    // Step 4: Remaining unmatched contract items -> SHORTAGE (Thiếu hàng)
    contractItems.forEach((cItem, cIdx) => {
      if (!matchedContractIndices.has(cIdx)) {
        rows.push({
          key: `shortage-${cIdx}`,
          status: "SHORTAGE",
          statusLabel: "Thiếu hàng",
          notes: `Có trong Hợp đồng đã ký nhưng KHÔNG xuất hiện trên Invoice bên bán gửi.`,
          type: cItem.usedInstrument || "UPRIGHT PIANO",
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
          status: "EXCESS",
          statusLabel: "Thừa hàng",
          notes: `Có trên Invoice thực tế nhưng KHÔNG nằm trong danh mục Hợp đồng đã ký kết.`,
          type: iItem.usedInstrument || "UPRIGHT PIANO",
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

    // Compute Summaries
    const matchedCount = rows.filter((r) => r.status === "MATCHED").length;
    const shortageCount = rows.filter((r) => r.status === "SHORTAGE").length;
    const excessCount = rows.filter((r) => r.status === "EXCESS").length;
    const mismatchCount = rows.filter((r) => r.status === "MISMATCH_SERIAL" || r.status === "MISMATCH_MODEL").length;
    const priceMismatchCount = rows.filter((r) => r.status === "MISMATCH_PRICE").length;

    const hasDiscrepancy = shortageCount > 0 || excessCount > 0 || mismatchCount > 0 || priceMismatchCount > 0;
    const status = hasDiscrepancy ? "DISCREPANCY" : "MATCHED";

    let statusText = "Khớp hoàn toàn 100% với Hợp đồng";
    if (hasDiscrepancy) {
      const parts = [];
      if (shortageCount > 0) parts.push(`Thiếu ${shortageCount} hạng mục`);
      if (excessCount > 0) parts.push(`Thừa ${excessCount} hạng mục`);
      if (mismatchCount > 0) parts.push(`Nhầm lẫn ${mismatchCount} serial/model`);
      if (priceMismatchCount > 0) parts.push(`Lệch giá ${priceMismatchCount} cây`);
      statusText = `Có sai lệch: ${parts.join(" • ")}`;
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
        currency: invoice.currency || contract.currency || "JPY",
      },
      rows,
      shortageRows: rows.filter((r) => r.status === "SHORTAGE"),
      excessRows: rows.filter((r) => r.status === "EXCESS"),
      mismatchRows: rows.filter((r) => r.status === "MISMATCH_SERIAL" || r.status === "MISMATCH_MODEL"),
      priceMismatchRows: rows.filter((r) => r.status === "MISMATCH_PRICE"),
      matchedRows: rows.filter((r) => r.status === "MATCHED"),
    };
  },

  // ================= PARSING INVOICE FILES =================
  async parsePdf(file) {
    if (!file) throw new Error("Chưa chọn file PDF");
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        isEvalSupported: false,
        useSystemFonts: true,
      });
      const doc = await loadingTask.promise;
      const allLines = [];

      for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
        const page = await doc.getPage(pageNum);
        const textContent = await page.getTextContent();

        const items = textContent.items.map((it) => ({
          text: it.str,
          x: it.transform[4],
          y: it.transform[5],
        }));

        items.sort((a, b) => {
          if (Math.abs(a.y - b.y) > 3) {
            return b.y - a.y;
          }
          return a.x - b.x;
        });

        let currentLine = [];
        let currentY = null;
        for (const it of items) {
          if (!it.text || !it.text.trim()) continue;
          if (currentY === null || Math.abs(it.y - currentY) <= 3) {
            currentLine.push(it);
            if (currentY === null) currentY = it.y;
          } else {
            if (currentLine.length > 0) {
              currentLine.sort((a, b) => a.x - b.x);
              allLines.push(currentLine.map((i) => i.text.trim()).join(" "));
            }
            currentLine = [it];
            currentY = it.y;
          }
        }
        if (currentLine.length > 0) {
          currentLine.sort((a, b) => a.x - b.x);
          allLines.push(currentLine.map((i) => i.text.trim()).join(" "));
        }
      }

      if (allLines.length === 0) {
        throw new Error("Không thể trích xuất văn bản từ file PDF (file có thể là scan ảnh).");
      }

      return this.parseExtractedPdfLines(allLines, file.name);
    } catch (err) {
      console.error("Invoice PDF Parsing Error:", err);
      throw new Error(`Lỗi đọc file Invoice PDF: ${err.message || err}`);
    }
  },

  parseExtractedPdfLines(allLines, fileName = "") {
    let invoiceNo = "";
    let invoiceDate = "";
    let sellerName = "EPCO INC.";
    let sellerAddress = "1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN";
    let sellerTel = "81-48-954-7577";
    let sellerFax = "81-48-954-7584";
    let sellerPresident = "RYOTA NAKAMURA";
    let buyerName = "";
    let buyerAddress = "";
    let buyerTel = "";
    let buyerEmail = "";
    let buyerTaxCode = "";
    let portOfLoading = "YOKOHAMA";
    let portOfDischarge = "CAT LAI";
    let shipmentDate = "August , 2026";
    let termsOfPayment = "100% TT ADVANCED PAYMENT";
    let containerDetails = "1 x 40ftHQ CONTAINER";
    let currency = "JPY";

    let payingBank = "MUFG BANK, LTD.";
    let bankBranch = "SOKA BRANCH";
    let bankAddress = "2-7-1, TAKASAGO, SOKA-SHI, SAITAMA, 340-0015 JAPAN";
    let swiftCode = "BOTKJPJT";
    let accountNumber = "291-1496330";
    let beneficiaryName = "EPCO Inc.";
    let beneficiaryAddress = "1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN";

    for (const line of allLines) {
      if (/INVOICE\s+NO:\s*([A-Za-z0-9\-_]+)/i.test(line)) {
        const m = line.match(/INVOICE\s+NO:\s*([A-Za-z0-9\-_]+)/i);
        if (m) invoiceNo = m[1].trim();
      } else if (!invoiceNo && /NO:\s*([A-Za-z0-9\-_]+)/i.test(line)) {
        const m = line.match(/NO:\s*([A-Za-z0-9\-_]+)/i);
        if (m) invoiceNo = m[1].trim();
      }
      if (/DATE:\s*([A-Za-z0-9,\s]+)/i.test(line) && !invoiceDate) {
        const m = line.match(/DATE:\s*([A-Za-z0-9,\s]+)/i);
        if (m) invoiceDate = m[1].trim();
      }
      if (/MESSERS:\s*(.*)/i.test(line)) {
        const m = line.match(/MESSERS:\s*(.*)/i);
        if (m) buyerName = m[1].trim();
      }
      if (/ADDRESS:\s*(.*)/i.test(line) && !buyerAddress) {
        const m = line.match(/ADDRESS:\s*(.*)/i);
        if (m) buyerAddress = m[1].trim();
      }
      if (/TEL:\s*(\+?[0-9\-]+)/i.test(line) && !buyerTel) {
        const m = line.match(/TEL:\s*(\+?[0-9\-]+)/i);
        if (m) buyerTel = m[1].trim();
      }
      if (/Email:\s*([^\s]+)/i.test(line)) {
        const m = line.match(/Email:\s*([^\s]+)/i);
        if (m) buyerEmail = m[1].trim();
      }
      if (/Tax code:\s*['"]?([0-9]+)/i.test(line)) {
        const m = line.match(/Tax code:\s*['"]?([0-9]+)/i);
        if (m) buyerTaxCode = m[1].trim();
      }
      if (/FROM:\s*([A-Za-z\s]+)/i.test(line)) {
        const m = line.match(/FROM:\s*([A-Za-z\s]+)/i);
        if (m) portOfLoading = m[1].trim();
      }
      if (/TO:\s*([A-Za-z\s]+)/i.test(line)) {
        const m = line.match(/TO:\s*([A-Za-z\s]+)/i);
        if (m) portOfDischarge = m[1].trim();
      }
      if (/TERMS\s+OF\s+PAYMENT:\s*(.*)/i.test(line)) {
        const m = line.match(/TERMS\s+OF\s+PAYMENT:\s*(.*)/i);
        if (m) termsOfPayment = m[1].trim();
      }
      if (/DATE\s+OF\s+SHIPMENT:\s*(.*)/i.test(line)) {
        const m = line.match(/DATE\s+OF\s+SHIPMENT:\s*(.*)/i);
        if (m) shipmentDate = m[1].trim();
      }
      if (/TOTAL:\s*(.*)/i.test(line) && /CONTAINER/i.test(line)) {
        const m = line.match(/TOTAL:\s*(.*)/i);
        if (m) containerDetails = m[1].trim();
      }
    }

    if (!invoiceNo) {
      const matchFile = fileName.match(/([A-Za-z0-9\-_]+)/);
      invoiceNo = matchFile ? matchFile[1] : `INV-${Date.now()}`;
    }

    const items = [];
    const instrumentCategories = [
      "DIGITAL GRAND PIANO",
      "DIGITAL UPRIGHT PIANO",
      "UPRIGHT PIANO",
      "DIGITAL PIANO",
      "ELECTRIC ORGAN",
      "GRAND PIANO",
      "PIANO BENCH",
    ];
    const knownMakers = [
      "DIAPASON",
      "ETERNA",
      "GERSHWIN",
      "GORS＆KALLMANN",
      "GORS&KALLMANN",
      "KAISER",
      "KAWAI",
      "YAMAHA",
      "ROLAND",
      "CASIO",
      "KORG",
    ];

    for (const rawLine of allLines) {
      const line = rawLine.replace(/,/g, "").trim();
      const numMatch = line.match(/^(\d{1,3})\s+(.*)$/);
      if (!numMatch) continue;

      const no = parseInt(numMatch[1], 10);
      let rest = numMatch[2].trim();

      // Check for PIANO BENCH
      if (/PIANO\s+BENCH/i.test(rest)) {
        const qtyMatch = rest.match(/(\d+)/g);
        const qty = qtyMatch ? parseInt(qtyMatch[qtyMatch.length - 1], 10) : 60;
        items.push({
          no,
          usedInstrument: "PIANO BENCH",
          condition: "Used",
          maker: "",
          modelNo: "",
          serialNo: "",
          quantity: qty,
          year: null,
          origin: "",
          price: 0,
        });
        continue;
      }

      let usedInstrument = "UPRIGHT PIANO";
      for (const cat of instrumentCategories) {
        if (rest.toUpperCase().startsWith(cat)) {
          usedInstrument = cat;
          rest = rest.slice(cat.length).trim();
          break;
        }
      }

      let maker = "";
      for (const m of knownMakers) {
        if (rest.toUpperCase().startsWith(m)) {
          maker = m;
          rest = rest.slice(m.length).trim();
          break;
        }
      }

      const tokens = rest.split(/\s+/).filter(Boolean);
      if (tokens.length === 0) continue;

      let price = 0;
      const lastToken = tokens[tokens.length - 1];
      const priceNumMatch = lastToken.match(/¥?(\d+)/);
      if (priceNumMatch) {
        price = parseInt(priceNumMatch[1], 10);
        tokens.pop();
      }

      let origin = "JPN";
      if (tokens.length > 0) {
        const last = tokens[tokens.length - 1].toUpperCase();
        if (["JPN", "IND", "CHN", "MYS", "INA", "VIE", "USA", "GER"].includes(last)) {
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

      let serialNo = "";
      let modelNo = "";

      if (tokens.length >= 2) {
        serialNo = tokens[tokens.length - 1];
        modelNo = tokens.slice(0, tokens.length - 1).join(" ");
      } else if (tokens.length === 1) {
        modelNo = tokens[0];
      }

      items.push({
        no,
        usedInstrument,
        condition: "Used",
        maker: maker || "YAMAHA",
        modelNo,
        serialNo,
        quantity,
        year,
        origin,
        price,
      });
    }

    const totalAmount = items.reduce((s, it) => s + (Number(it.price || 0) * Number(it.quantity || 1)), 0);
    const totalUnits = items.reduce((s, it) => /bench|ghế/i.test(it.usedInstrument || "") ? s : s + Number(it.quantity || 1), 0);

    return {
      invoiceId: `INV-${Date.now()}`,
      invoiceNo,
      contractNo: invoiceNo, // by default links to same code
      invoiceDate: invoiceDate || new Date().toISOString().split("T")[0],
      sellerName,
      sellerAddress,
      sellerTel,
      sellerFax,
      sellerPresident,
      buyerName: buyerName || "SUNRISE IMPORT EXPORT TRADING DEVELOPMENT LIMITED COMPANY",
      buyerAddress: buyerAddress || "Lot GH 17, Tan Vien Resettlement Area, An Thang Commune, An Lao District, Hai Phong City, Vietnam",
      buyerTel: buyerTel || "+84-0326630975",
      buyerEmail: buyerEmail || "sunrise.ieco@gmail.com",
      buyerTaxCode: buyerTaxCode || "0202185970",
      portOfLoading,
      portOfDischarge,
      shipmentDate,
      termsOfPayment,
      priceTerm: "C.I.F CAT LAI",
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
      items,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  },

  async parseExcel(file) {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data, { type: "array" });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    const items = [];
    rows.forEach((r, idx) => {
      if (idx === 0 || !r || r.length === 0) return;
      if (!r[1] && !r[2] && !r[3]) return;
      items.push({
        no: idx,
        usedInstrument: String(r[1] || "UPRIGHT PIANO").trim(),
        maker: String(r[2] || "").trim(),
        modelNo: String(r[3] || "").trim(),
        serialNo: String(r[4] || "").trim(),
        quantity: Number(r[5] || 1),
        year: r[6] ? Number(r[6]) : null,
        origin: String(r[7] || "JPN").trim(),
        price: Number(r[8] || 0),
        condition: "Used",
      });
    });

    const totalAmount = items.reduce((s, it) => s + (Number(it.price || 0) * Number(it.quantity || 1)), 0);
    const totalUnits = items.reduce((s, it) => /bench|ghế/i.test(it.usedInstrument || "") ? s : s + Number(it.quantity || 1), 0);

    return {
      invoiceId: `INV-${Date.now()}`,
      invoiceNo: file.name.replace(/\.[^/.]+$/, ""),
      contractNo: file.name.replace(/\.[^/.]+$/, ""),
      invoiceDate: new Date().toISOString().split("T")[0],
      sellerName: "EPCO INC.",
      sellerAddress: "1-21-10, CHUO, YASHIO-CITY, SAITAMA, 340-0816 JAPAN",
      totalUnits,
      currency: "JPY",
      totalAmount,
      items,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  },

  parseCsv(text, fileName = "") {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const items = [];
    lines.forEach((l, idx) => {
      if (idx === 0 && (l.toLowerCase().includes("maker") || l.toLowerCase().includes("model"))) return;
      const parts = l.split(/[,;\t]/).map((p) => p.trim());
      if (parts.length < 3) return;
      items.push({
        no: idx + 1,
        usedInstrument: parts[0] || "UPRIGHT PIANO",
        maker: parts[1] || "YAMAHA",
        modelNo: parts[2] || "",
        serialNo: parts[3] || "",
        quantity: Number(parts[4] || 1),
        year: parts[5] ? Number(parts[5]) : null,
        origin: parts[6] || "JPN",
        price: Number(parts[7] || 0),
        condition: "Used",
      });
    });

    const totalAmount = items.reduce((s, it) => s + (Number(it.price || 0) * Number(it.quantity || 1)), 0);
    const totalUnits = items.reduce((s, it) => /bench|ghế/i.test(it.usedInstrument || "") ? s : s + Number(it.quantity || 1), 0);

    return {
      invoiceId: `INV-${Date.now()}`,
      invoiceNo: fileName ? fileName.replace(/\.[^/.]+$/, "") : `INV-${Date.now()}`,
      contractNo: fileName ? fileName.replace(/\.[^/.]+$/, "") : "",
      invoiceDate: new Date().toISOString().split("T")[0],
      sellerName: "EPCO INC.",
      totalUnits,
      currency: "JPY",
      totalAmount,
      items,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  },
};

