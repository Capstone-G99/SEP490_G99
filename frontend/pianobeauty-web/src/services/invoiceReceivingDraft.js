export const isInvoiceReceivingDraft = record => Boolean(record?.isDraft || String(record?.receivingRecordId || "").startsWith("DRAFT-"));

export function buildInvoiceReceivingDraftRecord(invoice, draft) {
  if (!invoice || !draft || ["Completed", "Cancelled"].includes(invoice.status)) return null;
  const identity = invoice.invoiceNo || invoice.invoiceId || invoice.id;
  if (!identity) return null;
  const items = [...(draft.items || []), ...(draft.extraItems || [])];
  return {
    receivingRecordId: `DRAFT-${identity}`,
    receivingCode: `REC-${identity}`,
    batchId: invoice.invoiceId || invoice.id || null,
    batchCode: invoice.contractNo || invoice.invoiceNo || "—",
    sourceInvoiceId: invoice.invoiceId || invoice.id || null,
    invoiceNo: invoice.invoiceNo || "",
    contractNo: invoice.contractNo || "",
    supplierName: invoice.sellerName || "EPCO INC.",
    receivedDate: draft.form?.receivedDate || new Date().toISOString().slice(0, 10),
    status: "Draft",
    warehouseName: "PianoBeauty",
    totalUnits: items.reduce((sum, item) => sum + Number(item.quantity || 1), 0),
    allocatedCount: items.filter(item => item.locationId != null).length,
    notes: draft.form?.notes || "",
    items,
    createdAt: draft.createdAt || draft.updatedAt || new Date().toISOString(),
    updatedAt: draft.updatedAt,
    isDraft: true,
  };
}

export function readInvoiceReceivingDraftRecords(invoices, storage = localStorage) {
  const records = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith("pb_invoice_receiving_draft_v1:")) continue;
    try {
      const identity = key.slice("pb_invoice_receiving_draft_v1:".length).trim();
      const invoice = invoices.find(item => [item.invoiceNo, item.invoiceId, item.id].some(value => value != null && String(value).trim() === identity));
      const record = buildInvoiceReceivingDraftRecord(invoice, JSON.parse(storage.getItem(key) || "null"));
      if (record) records.push(record);
    } catch { /* Ignore invalid old drafts; keep the other saved records available. */ }
  }
  return records;
}
