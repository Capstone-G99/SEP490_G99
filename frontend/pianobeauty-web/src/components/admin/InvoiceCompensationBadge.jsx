import { AlertCircle } from 'lucide-react';
import { findInvoiceReceivingRecord } from '../../services/invoiceReceivingLifecycle.js';
import { hasPendingInvoiceCompensation } from '../../services/invoiceLifecycle.js';
import { getInvoicePendingCompensationCount } from '../../services/invoiceService.js';

export default function InvoiceCompensationBadge({ invoice, receivingRecords = [] }) {
  if (!hasPendingInvoiceCompensation(invoice)) {
    return null;
  }

  const receipt = findInvoiceReceivingRecord(invoice, receivingRecords);
  const count = getInvoicePendingCompensationCount(invoice, receipt);
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        fontSize: '11px',
        fontWeight: 700,
        color: '#b45309',
        background: '#fffbeb',
        padding: '2px 6px',
        borderRadius: '4px',
        border: '1px dashed #f59e0b',
        maxWidth: '100%',
      }}
      title="Hàng thiếu đã được ghi nhận để nhà cung cấp giao bù ở lần nhập sau"
    >
      <AlertCircle
        size={11}
        style={{ flexShrink: 0 }}
      />
      {count > 0 ? `Chờ giao bù (${count.toLocaleString('vi-VN')} sản phẩm)` : 'Chờ giao bù'}
    </span>
  );
}
