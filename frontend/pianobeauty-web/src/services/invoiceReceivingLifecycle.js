const normalize = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase();

export function findInvoiceReceivingRecord(invoice, records = []) {
  if (!invoice) {
    return null;
  }
  const invoiceNo = normalize(invoice.invoiceNo);
  const invoiceId = invoice.invoiceId ?? invoice.id;
  const matches = records.filter(
    (record) =>
      record &&
      !['cancelled', 'deleted'].includes(normalize(record.status)) &&
      ((invoiceNo && normalize(record.invoiceNo) === invoiceNo) ||
        (invoiceId != null &&
          record.sourceInvoiceId != null &&
          String(record.sourceInvoiceId) === String(invoiceId)) ||
        (invoice.receivingRecordId != null &&
          record.receivingRecordId != null &&
          String(record.receivingRecordId) === String(invoice.receivingRecordId))),
  );
  return (
    matches.find((record) =>
      ['completed', 'partiallyreceived'].includes(normalize(record.status)),
    ) ||
    matches[0] ||
    null
  );
}

export function getInvoiceReceivingStatus(invoice, records = []) {
  if (!invoice) {
    return null;
  }
  if (['cancelled', 'completed'].includes(normalize(invoice.status))) {
    return invoice.status;
  }
  if (findInvoiceReceivingRecord(invoice, records)) {
    return 'AwaitingReceiving';
  }
  // A deleted or abandoned draft must not leave a link to a non-existent receipt.
  return ['awaitingreceiving', 'waitingreceiving'].includes(normalize(invoice.status))
    ? 'ContainerAtWarehouse'
    : null;
}
