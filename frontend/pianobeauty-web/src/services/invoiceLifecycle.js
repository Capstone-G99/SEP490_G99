const clean = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase();

export const isActiveInvoice = (invoice) =>
  Boolean(invoice) && !['cancelled', 'deleted'].includes(clean(invoice.status));

export function invoiceMatchesContract(invoice, contract) {
  if (!invoice || !contract) {
    return false;
  }
  const contractNo = clean(typeof contract === 'string' ? contract : contract.contractNo);
  const contractId = typeof contract === 'object' ? contract.contractId : null;
  if (contractId != null && invoice.contractId != null) {
    return String(invoice.contractId) === String(contractId);
  }
  return Boolean(contractNo && clean(invoice.contractNo || invoice.salesContractNo) === contractNo);
}

export const findActiveInvoice = (contract, invoices = []) =>
  invoices.find(
    (invoice) => isActiveInvoice(invoice) && invoiceMatchesContract(invoice, contract),
  ) || null;

export function hasPendingInvoiceCompensation(invoice) {
  if (!isActiveInvoice(invoice)) {
    return false;
  }
  const status = clean(invoice.compensationStatus);
  return (
    status === 'pendingcompensation' ||
    (Array.isArray(invoice.pendingCompensationItems) &&
      invoice.pendingCompensationItems.length > 0) ||
    (!status && clean(invoice.shortageResolution) === 'compensation')
  );
}

export function getInvoiceReconciliationKind(summary) {
  if (
    summary?.shortageCount > 0 ||
    summary?.excessCount > 0 ||
    summary?.mismatchCount > 0 ||
    summary?.priceMismatchCount > 0
  ) {
    return 'discrepancy';
  }
  if (summary?.missingInfoCount > 0) {
    return 'missing-info';
  }
  return summary?.status === 'MATCHED' ? 'matched' : 'discrepancy';
}

export function clearContractInvoiceLink(contract) {
  const result = { ...contract };
  for (const key of [
    'linkedInvoice',
    'linkedInvoiceData',
    'linkedInvoiceNo',
    'linkedInvoiceId',
    'linkedInvoiceFinalAmount',
    'linkedInvoiceTotalUnits',
    'linkedInvoiceExchangeRate',
  ]) {
    delete result[key];
  }
  return result;
}

export const isInvoiceImportAllowed = (status) => {
  return [
    'Confirmed',
    'InvoiceConfirmed',
    'WaitingDelivery',
    'ApproachingPort',
    'Departed',
    'ArrivedAtPort',
    'ContainerAtWarehouse',
    'PendingConfirmation_Discrepancy',
    'PendingConfirmation_Matched',
    'Matched',
    'Discrepancy',
    'InProgress',
    'Completed',
  ].includes(status);
};
