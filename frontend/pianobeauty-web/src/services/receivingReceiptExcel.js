import { CFB, utils, write } from "xlsx/xlsx.mjs";
import { receivingService } from "../api/supplyService";
import { formatCalendarDate } from "../utils/dateUtils";
import { getInvoiceExtraReceivedItems, getInvoiceReceivedQuantities, invoiceService, isBenchItem, normalizeSerial } from "./invoiceService";
import { salesContractService } from "./salesContractService";

const SHEET_NAME = "Nhập kho";
const FIRST_ITEM_ROW = 15;
const nameOf = item => [item.usedInstrument || item.instrumentName || item.name, item.maker, item.modelNo || item.modelName]
  .filter(Boolean).join(" · ");
const asPrice = value => value == null || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
const quantityOf = item => Number(item.quantity ?? 1);
const quantitySum = items => items.reduce((sum, item) => sum + quantityOf(item), 0);

function invoiceRows(receipt, invoice) {
  const items = receipt.items || [];
  const rate = asPrice(receipt.exchangeRate ?? invoice?.exchangeRate);
  const inVnd = price => rate > 0 && asPrice(price) !== null ? Math.round(Number(price) * rate) : null;
  const pianoPrices = new Map((receipt.instruments || []).filter(item => item.materialisedInstrumentId && item.serialNumber)
    .map(item => [normalizeSerial(String(item.serialNumber)), asPrice(item.purchasePrice)]));
  const actualRow = item => ({
    name: nameOf(item),
    code: item.serialNo || item.modelNo,
    unit: item.unit || (item.category === "PIANO" ? "Chiếc" : "Cái"),
    ordered: item.isExtra ? 0 : null,
    received: quantityOf(item),
    price: pianoPrices.get(normalizeSerial(String(item.serialNo ?? ""))) ?? inVnd(item.price),
    note: [item.isExtra && "Ngoài Invoice", item.locationLabelAtReceiving].filter(Boolean).join(" · "),
  });

  const quantities = invoice ? getInvoiceReceivedQuantities(invoice, receipt) : null;
  const extraItems = getInvoiceExtraReceivedItems(invoice, receipt);
  if (!quantities || quantities.reduce((sum, value) => sum + value, 0) + quantitySum(extraItems) !== quantitySum(items)) {
    return items.map(actualRow);
  }

  return [
    ...invoice.items.map((item, index) => {
      const ordered = quantityOf(item);
      const received = quantities[index];
      return {
        name: nameOf(item),
        code: item.serialNo || item.modelNo,
        unit: item.unit || (isBenchItem(item) || ["ACCESSORY", "SPARE_PART"].includes(item.category) ? "Cái" : "Chiếc"),
        ordered,
        received,
        price: pianoPrices.get(normalizeSerial(String(item.serialNo ?? ""))) ?? inVnd(item.price),
        note: received < ordered ? "Thiếu hàng" : "",
      };
    }),
    ...extraItems.map(item => actualRow({ ...item, isExtra: true })),
  ];
}

function purchaseRows(receipt) {
  if (receipt.purchaseReceipt) {
    return (receipt.purchaseReceipt.details?.lines || []).map(line => ({
      name: line.partName,
      code: line.partCode,
      unit: line.unit,
      ordered: null,
      received: Number(line.receivedQuantity),
      price: line.receivedQuantity && asPrice(line.goodsAmount) !== null ? Number(line.goodsAmount) / line.receivedQuantity : null,
    }));
  }

  const entries = receipt.quantityEntries || [];
  const comparisons = receipt.quantityComparisons || [];
  const batchItems = new Map((receipt.batchItems || []).map(item => [item.batchItemId, item]));
  if (comparisons.length) {
    return comparisons.map(item => {
      const orderedItem = batchItems.get(item.batchItemId);
      const matchingEntries = entries.filter(entry => item.batchItemId != null && entry.batchItemId === item.batchItemId);
      const received = Number(item.actualQuantity);
      const price = matchingEntries.length && matchingEntries.every(entry => asPrice(entry.unitPrice) !== null) &&
        quantitySum(matchingEntries) === received && received > 0
        ? matchingEntries.reduce((sum, entry) => sum + quantityOf(entry) * Number(entry.unitPrice), 0) / received
        : asPrice(orderedItem?.proposedPurchasePrice);
      return {
        name: item.instrumentName || item.modelName,
        code: item.sparePartCode || item.modelName,
        unit: item.isSparePart ? "Cái" : "Chiếc",
        ordered: Number(item.orderedQuantity),
        received,
        price,
        note: received < item.orderedQuantity ? "Thiếu hàng" : received > item.orderedQuantity ? "Ngoài chứng từ" : "",
      };
    });
  }
  if (entries.length) {
    return entries.map(item => ({
      name: item.instrumentName || item.modelName, code: item.modelName,
      unit: item.isSparePart ? "Cái" : "Chiếc", received: quantityOf(item), price: asPrice(item.unitPrice),
    }));
  }
  return (receipt.instruments || []).filter(item => item.materialisedInstrumentId).map(item => ({
    name: item.modelName || item.instrumentTypeName, code: item.serialNumber, unit: "Chiếc",
    received: 1, price: asPrice(item.purchasePrice),
  }));
}

function amountInWords(amount) {
  const digits = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
  const scales = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"];
  if (amount === 0) return "Không đồng";
  let number = Math.round(amount);
  const parts = [];
  for (let scale = 0; number > 0; scale++, number = Math.floor(number / 1000)) {
    const group = number % 1000;
    if (!group) continue;
    const hundreds = Math.floor(group / 100);
    const tens = Math.floor(group / 10) % 10;
    const units = group % 10;
    const words = [];
    if (hundreds || number >= 1000) words.push(digits[hundreds], "trăm");
    if (tens > 1) words.push(digits[tens], "mươi");
    else if (tens === 1) words.push("mười");
    else if (units && words.length) words.push("lẻ");
    if (units) words.push(units === 1 && tens > 1 ? "mốt" : units === 5 && tens ? "lăm" : digits[units]);
    if (scales[scale]) words.push(scales[scale]);
    parts.unshift(words.join(" "));
  }
  const text = parts.join(" ");
  return text ? text[0].toUpperCase() + text.slice(1) + " đồng" : "";
}

const merge = ref => utils.decode_range(ref);

export function buildReceivingReceiptWorkbook(receipt, invoice, contract) {
  const lines = receipt.invoiceNo && Array.isArray(receipt.items)
    ? invoiceRows(receipt, invoice)
    : purchaseRows(receipt);
  if (!lines.length) throw new Error("Phiếu nhập kho chưa có dữ liệu sản phẩm để xuất Excel.");

  const supplier = receipt.supplierName || invoice?.sellerName || contract?.sellerName || "……………………";
  const buyer = contract?.buyerName || invoice?.buyerName;
  const taxCode = contract?.buyerTaxCode || invoice?.buyerTaxCode || (buyer ? "……………………" : "0202185970");
  const contractNo = receipt.contractNo || invoice?.contractNo;
  const documents = [contractNo && `Sales Contract ${contractNo}`, receipt.invoiceNo && `Commercial Invoice ${receipt.invoiceNo}`,
    !contractNo && receipt.batchCode && `PO ${receipt.batchCode}`].filter(Boolean);
  const contractDate = contractNo && formatCalendarDate(contract?.contractDate, "");
  const date = formatCalendarDate(receipt.receivedDate, "").split("/");
  const rows = [
    [buyer || "CTY TNHH PHÁT TRIỂN TM XUẤT NHẬP KHẨU SUNRISE", null, null, null, null, null, "Mẫu số 01 - VT"],
    [`MST: ${taxCode}`, null, null, null, null, null, "(Ban hành theo Thông tư số 133/2016/TT-BTC"],
    [null, null, null, null, null, null, "Ngày 26/8/2016 của Bộ Tài chính)"],
    ["PHIẾU NHẬP KHO"],
    [null, null, date.length === 3 ? `Ngày ${date[0]} tháng ${date[1]} năm ${date[2]}` : "Ngày …… tháng …… năm ……", null, null, null, "Nợ: ........................"],
    [null, null, `Số: ${receipt.receivingCode}`, null, null, null, "Có: ........................"],
    [`- Nhà cung cấp: ${supplier}`],
    [`- Họ và tên người giao: ${receipt.deliveredBy || "…………………………………………"}`],
    [`- Theo ${documents.join(" · ") || "chứng từ ……………………"}${contractDate ? ` · Ngày hợp đồng ${contractDate}` : ""}`],
    [`- Nhập tại kho: ${receipt.warehouseName || "PianoBeauty"}`],
    [],
    ["STT", "Tên, nhãn hiệu, quy cách, phẩm chất vật tư, dụng cụ, sản phẩm, hàng hóa", "Mã số", "ĐVT", "Số lượng", null, "Đơn giá (VND)", "Thành tiền (VND)", "Ghi chú"],
    [null, null, null, null, "Theo chứng từ", "Thực nhập"],
    ["A", "B", "C", "D", "1", "2", "3", "4", ""],
  ];

  let total = 0;
  let hasMissingPrice = false;
  lines.forEach((line, index) => {
    const row = FIRST_ITEM_ROW + index;
    const amount = line.received === 0 ? 0 : line.price == null ? null : Math.round(line.received * line.price);
    total += amount ?? 0;
    hasMissingPrice ||= amount === null;
    rows.push([index + 1, line.name, line.code == null ? null : String(line.code), line.unit, line.ordered, line.received, line.price,
      { t: amount === null ? "s" : "n", v: amount ?? "", f: `IF(F${row}=0,0,IF(G${row}="","",ROUND(F${row}*G${row},0)))` },
      [line.note, line.ordered == null && "Chưa có số lượng chứng từ", amount === null && "Chưa có đơn giá VND"].filter(Boolean).join(" · "),
    ]);
  });
  const lastItemRow = FIRST_ITEM_ROW + lines.length - 1;
  const totalRow = lastItemRow + 1;
  const wordsRow = totalRow + 2;
  const signatureRow = totalRow + 5;
  const sumRange = `H${FIRST_ITEM_ROW}:H${lastItemRow}`;
  rows.push([null, "Cộng", null, null, null, null, null,
    { t: hasMissingPrice ? "s" : "n", v: hasMissingPrice ? "" : total,
      f: `IF(COUNT(${sumRange})<ROWS(${sumRange}),"",SUM(${sumRange}))` }]);
  rows.push([], [`Tổng số tiền (viết bằng chữ): ${hasMissingPrice ? "Chưa đủ dữ liệu đơn giá" : amountInWords(total)}`],
    [`Số chứng từ gốc kèm theo: ${documents.join(" · ") || "……………………"}`], [],
    [null, "Người giao hàng", "Thủ kho", null, "Kế toán trưởng", null, "Giám đốc"],
    [null, "(Ký, họ tên)", "(Ký, họ tên)", null, "(Ký, họ tên)", null, "(Ký, họ tên)"], [], [], []);

  const sheet = utils.aoa_to_sheet(rows, { sheetStubs: true });
  for (let row = 12; row <= totalRow; row++) {
    for (const column of "ABCDEFGHI") {
      const address = `${column}${row}`;
      if (!sheet[address] || sheet[address].t === "z") sheet[address] = { t: "s", v: "" };
    }
  }
  sheet["!ref"] = `A1:I${rows.length}`;
  sheet["!cols"] = [6, 34, 20, 8, 10, 9, 15, 16, 24].map(wch => ({ wch }));
  sheet["!rows"] = rows.map((_, index) => ({ hpt: index === 3 ? 24 : index === 11 || index === 12 ? 25
    : index >= FIRST_ITEM_ROW - 1 && index < lastItemRow ? 29 : 17 }));
  sheet["!merges"] = ["A1:F1", "G1:I1", "A2:F2", "G2:I2", "G3:I3", "A4:I4", "C5:F5", "G5:I5", "C6:F6", "G6:I6",
    "A7:I7", "A8:I8", "A9:I9", "A10:I10", "A12:A13", "B12:B13", "C12:C13", "D12:D13", "E12:F12", "G12:G13", "H12:H13", "I12:I13",
    `A${wordsRow}:I${wordsRow}`, `A${wordsRow + 1}:I${wordsRow + 1}`,
    ...[signatureRow, signatureRow + 1].flatMap(row => [`C${row}:D${row}`, `E${row}:F${row}`, `G${row}:H${row}`]),
  ].map(merge);

  const workbook = utils.book_new();
  utils.book_append_sheet(workbook, sheet, SHEET_NAME);
  workbook.Workbook = { Names: [{ Name: "_xlnm.Print_Area", Sheet: 0, Ref: `'${SHEET_NAME}'!$A$1:$I$${rows.length}` }] };
  return { workbook, totalRow, signatureRow };
}

// SheetJS writes the data, formulas and merges. Add the form's cell styles to the XLSX package.
const STYLE_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="#,##0"/>
    <numFmt numFmtId="165" formatCode="#,##0.00"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="11"/><name val="Times New Roman"/></font>
    <font><b/><sz val="11"/><name val="Times New Roman"/></font>
    <font><b/><sz val="16"/><name val="Times New Roman"/></font>
    <font><i/><sz val="11"/><name val="Times New Roman"/></font>
  </fonts>
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="12">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="1" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

export function serializeReceivingReceipt({ workbook, totalRow, signatureRow }) {
  const archive = CFB.read(new Uint8Array(write(workbook, { bookType: "xlsx", type: "array" })), { type: "array" });
  const styles = CFB.find(archive, "/xl/styles.xml");
  const sheet = CFB.find(archive, "/xl/worksheets/sheet1.xml");
  const cells = workbook.Sheets[SHEET_NAME];
  const styleFor = (column, row) => {
    if (row >= 12 && row <= 14) return 1;
    if (row === totalRow) return column === "H" ? 9 : 1;
    if (row >= FIRST_ITEM_ROW && row < totalRow) {
      const unitPrice = cells[`G${row}`]?.v;
      if (column === "G" && typeof unitPrice === "number" && !Number.isInteger(unitPrice)) return 11;
      if ("GH".includes(column)) return 4;
      return "BI".includes(column) ? 3 : 2;
    }
    if (row === 4) return 5;
    if (row === signatureRow || (column === "G" && row === 1)) return 6;
    if (row === signatureRow + 1 || (column === "G" && (row === 2 || row === 3))) return 7;
    if (column === "A" && row <= 2) return 10;
    if (column === "C" && (row === 5 || row === 6)) return 6;
    return 8;
  };
  const xml = new TextDecoder().decode(sheet.content)
    .replace(/<c\b([^>]*\br="([A-I])(\d+)"[^>]*?)(\/?)>/g,
      (_, attributes, column, row, close) => `<c${attributes.replace(/\s+s="\d+"/, "")} s="${styleFor(column, Number(row))}"${close}>`)
    .replace("<dimension", '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension')
    .replace(/<ignoredErrors>|<\/worksheet>/, tag =>
      '<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' + tag);
  const encoder = new TextEncoder();
  styles.content = encoder.encode(STYLE_XML);
  styles.size = styles.content.length;
  sheet.content = encoder.encode(xml);
  sheet.size = sheet.content.length;
  return CFB.write(archive, { fileType: "zip", type: "array", compression: true });
}

export async function exportReceivingReceiptExcel(record) {
  if (record?.status !== "Completed") throw new Error("Chỉ có thể xuất Excel khi phiếu nhập kho đã hoàn tất.");
  const loaded = !record.purchaseReceipt && !Array.isArray(record.instruments)
    ? await receivingService.getById(record.receivingRecordId)
    : null;
  const receipt = { ...record, ...loaded, items: loaded?.items ?? record.items };
  let invoice = receipt.invoiceNo ? invoiceService.getById(receipt.invoiceNo) : null;
  if (receipt.invoiceNo && !invoice) {
    invoice = (await invoiceService.fetchAll()).find(item => item.invoiceNo === receipt.invoiceNo);
  }
  const contractNo = receipt.contractNo || invoice?.contractNo;
  let contract = contractNo ? salesContractService.getById(contractNo) : null;
  if (contractNo && !contract) {
    contract = (await salesContractService.fetchAll()).find(item => item.contractNo === contractNo);
  }

  const data = serializeReceivingReceipt(buildReceivingReceiptWorkbook(receipt, invoice, contract));
  const blob = new Blob([new Uint8Array(data)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Phieu_nhap_kho_${String(receipt.receivingCode).replace(/[^\w.-]/g, "_")}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
