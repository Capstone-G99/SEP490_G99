import { findInvoiceReceivingRecord } from './invoiceReceivingLifecycle.js';

export const isInvoiceReceivingDraft = (record) =>
  Boolean(record?.isDraft || String(record?.receivingRecordId || '').startsWith('DRAFT-'));

export function buildInvoiceReceivingDraftRecord(invoice, draft) {
  if (!invoice || !draft || ['Completed', 'Cancelled'].includes(invoice.status)) {
    return null;
  }
  const identity = invoice.invoiceNo || invoice.invoiceId || invoice.id;
  if (!identity) {
    return null;
  }
  const items = [...(draft.items || []), ...(draft.extraItems || [])];
  return {
    receivingRecordId: `DRAFT-${identity}`,
    receivingCode: `REC-${identity}`,
    batchId: invoice.invoiceId || invoice.id || null,
    batchCode: invoice.contractNo || invoice.invoiceNo || '—',
    sourceInvoiceId: invoice.invoiceId || invoice.id || null,
    invoiceNo: invoice.invoiceNo || '',
    contractNo: invoice.contractNo || '',
    supplierName: invoice.sellerName || 'EPCO INC.',
    receivedDate: draft.form?.receivedDate || new Date().toISOString().slice(0, 10),
    status: 'Draft',
    warehouseName: 'PianoBeauty',
    totalUnits: items.reduce((sum, item) => sum + Number(item.quantity || 1), 0),
    allocatedCount: items.filter((item) => item.locationId != null).length,
    pianoReservedAt: draft.pianoReservedAt ?? {},
    notes: draft.form?.notes || '',
    items,
    createdAt: draft.createdAt || draft.updatedAt || new Date().toISOString(),
    updatedAt: draft.updatedAt,
    isDraft: true,
  };
}

// Giữ thời điểm chọn từng ô qua các lần tự động lưu. Bỏ chọn sẽ giải phóng ô.
export function pianoReservationTimes(draft, previous, detectCategory) {
  const timestamps = {};
  const oldItems = [...(previous?.items ?? []), ...(previous?.extraItems ?? [])];
  const oldIds = new Set(oldItems.map((item) => Number(item.locationId)));
  for (const item of [...draft.items, ...draft.extraItems]) {
    const id = Number(item.locationId);
    if (!(id > 0) || (item.category || detectCategory(item)) !== 'PIANO') {
      continue;
    }
    timestamps[id] = oldIds.has(id)
      ? (previous.pianoReservedAt?.[id] ??
        previous.createdAt ??
        previous.updatedAt ??
        draft.updatedAt)
      : draft.updatedAt;
  }
  return timestamps;
}

export function otherDraftPianoLocations(invoice, drafts, records, detectCategory) {
  const owners = new Map();
  const actualReceipts = records.filter((record) => !isInvoiceReceivingDraft(record));
  for (const draft of drafts) {
    const source = { invoiceNo: draft.invoiceNo, invoiceId: draft.sourceInvoiceId };
    if (findInvoiceReceivingRecord(source, actualReceipts)) {
      continue;
    }
    const current = Boolean(findInvoiceReceivingRecord(invoice, [draft]));
    for (const item of draft.items) {
      const id = Number(item.locationId);
      if (!(id > 0) || (item.category || detectCategory(item)) !== 'PIANO') {
        continue;
      }
      // Với hai bản nháp cũ đã trùng ô, ưu tiên phiếu giữ ô trước.
      const since = draft.pianoReservedAt?.[id] ?? draft.createdAt ?? draft.updatedAt ?? '';
      const owner = owners.get(id);
      if (
        !owner ||
        since < owner.since ||
        (since === owner.since && draft.receivingRecordId < owner.key)
      ) {
        owners.set(id, {
          since,
          current,
          key: draft.receivingRecordId,
          invoiceNo: draft.invoiceNo || draft.sourceInvoiceId,
        });
      }
    }
  }
  return new Map(
    [...owners].filter(([, owner]) => !owner.current).map(([id, owner]) => [id, owner.invoiceNo]),
  );
}

export function readInvoiceReceivingDraftRecords(invoices, storage = localStorage) {
  const records = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith('pb_invoice_receiving_draft_v1:')) {
      continue;
    }
    try {
      const identity = key.slice('pb_invoice_receiving_draft_v1:'.length).trim();
      const invoice = invoices.find((item) =>
        [item.invoiceNo, item.invoiceId, item.id].some(
          (value) => value != null && String(value).trim() === identity,
        ),
      );
      const record = buildInvoiceReceivingDraftRecord(
        invoice,
        JSON.parse(storage.getItem(key) || 'null'),
      );
      if (record) {
        records.push(record);
      }
    } catch {
      /* Ignore invalid old drafts; keep the other saved records available. */
    }
  }
  return records;
}
