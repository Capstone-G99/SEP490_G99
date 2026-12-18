const normalize = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
const unknownModels = new Set(['', '-', '—', '?', 'n/a', 'unknown', 'chưa có', '不明', 'standard']);
const model = (item) => normalize(item.modelNo || item.model);
const units = (item) => {
  const quantity = Number(item.quantity ?? item.qty ?? 1);
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 0;
};

export function matchCompensationItems(missing, incoming, categoryOf, compareOther) {
  const missingToNewMap = new Map();
  const newToMissingMap = new Map();
  const receivedByMissing = new Map();
  const compensationByNew = new Map();
  const sourcesByNew = new Map();
  const possibleChargedItems = new Set();
  let chargedCount = 0;
  let freeCount = 0;
  const candidates = [...incoming].sort(
    (a, b) => Number(Number(a.price || 0) !== 0) - Number(Number(b.price || 0) !== 0),
  );
  for (const shortage of missing) {
    const piano = categoryOf(shortage) === 'PIANO';
    let remaining = piano ? units(shortage) : 1;
    const expectedModel = model(shortage);
    for (const item of candidates) {
      if (!remaining) {
        break;
      }
      if (categoryOf(item) !== categoryOf(shortage)) {
        continue;
      }
      const matched = piano
        ? !unknownModels.has(expectedModel) && expectedModel === model(item)
        : compareOther(shortage, item) === 'exact';
      if (!matched) {
        continue;
      }
      const alreadyAllocated = compensationByNew.get(item) || 0;
      const count = Math.min(remaining, (piano ? units(item) : 1) - alreadyAllocated);
      if (count <= 0) {
        continue;
      }
      remaining -= count;
      if (!missingToNewMap.has(shortage)) {
        missingToNewMap.set(shortage, item);
      }
      if (!newToMissingMap.has(item)) {
        newToMissingMap.set(item, shortage);
      }
      receivedByMissing.set(shortage, (receivedByMissing.get(shortage) || 0) + count);
      compensationByNew.set(item, alreadyAllocated + count);
      if (shortage.sourceLabel) {
        if (!sourcesByNew.has(item)) {
          sourcesByNew.set(item, new Set());
        }
        sourcesByNew.get(item).add(shortage.sourceLabel);
      }
      if (Number(item.price || 0) > 0) {
        chargedCount += count;
      } else {
        freeCount += count;
      }
    }
  }
  for (const item of incoming) {
    if (
      categoryOf(item) !== 'PIANO' &&
      !newToMissingMap.has(item) &&
      Number(item.price) > 0 &&
      missing.some(
        (shortage) => !missingToNewMap.has(shortage) && compareOther(shortage, item) === 'possible',
      )
    ) {
      possibleChargedItems.add(item);
    }
  }
  return {
    missingToNewMap,
    newToMissingMap,
    possibleChargedItems,
    receivedByMissing,
    compensationByNew,
    sourcesByNew,
    chargedCount,
    freeCount,
    remainingCount: missing.reduce(
      (sum, item) => sum + Math.max(0, units(item) - (receivedByMissing.get(item) || 0)),
      0,
    ),
  };
}

export function getPendingCompensation(supplier, invoices, receipts, contracts) {
  const name = normalize(supplier.sellerName);
  if (!name && supplier.supplierId == null) {
    return null;
  }
  const sourceIds = new Set();
  const confirmedInvoices = new Set();
  const sources = [];
  let needsReview = false;
  for (const row of [...invoices, ...receipts, ...contracts]) {
    const seller = row.sellerName || row.supplierName || row.invoice?.sellerName;
    const supplierId = row.supplierId ?? row.invoice?.supplierId;
    if (
      supplier.supplierId != null && supplierId != null
        ? String(supplier.supplierId) !== String(supplierId)
        : !name || normalize(seller) !== name
    ) {
      continue;
    }
    const invoiceKey = normalize(row.invoiceNo || row.invoice?.invoiceNo);
    const receiptKey = row.receivingRecordId ? `receipt:${row.receivingRecordId}` : '';
    const contractKey = normalize(row.contractNo || row.invoice?.contractNo);
    const status = normalize(row.compensationStatus);
    const pending =
      ['pendingcompensation', 'pending'].includes(status) ||
      (!status && ['compensation', 'nextbatch'].includes(normalize(row.shortageResolution)));
    // The Invoice snapshot is authoritative for linked copies.
    if (invoices.includes(row)) {
      if (invoiceKey) {
        confirmedInvoices.add(`invoice:${invoiceKey}`);
      }
      if (receiptKey) {
        confirmedInvoices.add(receiptKey);
      }
      if (contractKey) {
        confirmedInvoices.add(`contract:${contractKey}`);
      }
    } else if (
      (invoiceKey && confirmedInvoices.has(`invoice:${invoiceKey}`)) ||
      (receiptKey && confirmedInvoices.has(receiptKey)) ||
      (!invoiceKey && !receiptKey && confirmedInvoices.has(`contract:${contractKey}`))
    ) {
      continue;
    }
    const resolution = normalize(row.shortageResolution);
    if (
      !pending ||
      ['cancelled', 'canceled'].includes(normalize(row.status)) ||
      ['deduct', 'fulldeduction'].includes(resolution)
    ) {
      continue;
    }
    const keys = [
      invoiceKey && `invoice:${invoiceKey}`,
      receiptKey,
      !invoiceKey && !receiptKey && contractKey && `contract:${contractKey}`,
    ].filter(Boolean);
    if (keys.some((key) => sourceIds.has(key))) {
      continue;
    }
    keys.forEach((key) => sourceIds.add(key));
    if (!keys.length || !row.pendingCompensationItems?.length) {
      needsReview = true;
      continue;
    }
    const sourceLabel =
      row.invoiceNo || row.invoice?.invoiceNo || row.contractNo || row.receivingCode || receiptKey;
    const items = row.pendingCompensationItems.flatMap((item) => {
      if (!item || !units(item)) {
        needsReview = true;
        return [];
      }
      return [{ ...item, sourceLabel }];
    });
    sources.push({
      items,
      contractNo: row.contractNo,
      sourceLabel,
      note: row.compensationNote || row.shortageNotes,
      date:
        Date.parse(row.receivedDate || row.invoiceDate || row.contractDate || row.createdAt) || 0,
    });
  }
  sources.sort((a, b) => a.date - b.date);
  const missingItems = sources.flatMap((source) => source.items);
  if (!missingItems.length && !needsReview) {
    return null;
  }
  const relatedContractNos = [
    ...new Set(sources.map((source) => source.contractNo).filter(Boolean)),
  ];
  return {
    supplierName: supplier.sellerName,
    missingItems,
    needsReview,
    totalMissingCount: missingItems.reduce((sum, item) => sum + units(item), 0),
    sourceLabel: sources.map((source) => source.sourceLabel).join(', '),
    contractNo: relatedContractNos.join(', '),
    relatedContractNos,
    resolution: 'compensation',
    notes: [...new Set(sources.map((source) => source.note).filter(Boolean))].join(' · '),
  };
}
