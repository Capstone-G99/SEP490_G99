const CURRENCY_SYMBOLS = { JPY: '¥', USD: '$', EUR: '€', VND: '₫' };

export default function InvoiceOverviewAmount({
  invoice,
  receipt,
  fallbackAmount = 0,
  fallbackCurrency = 'VND',
}) {
  const currency = invoice?.currency || (invoice ? 'JPY' : fallbackCurrency);
  const symbol = CURRENCY_SYMBOLS[currency] || `${currency} `;
  const originalAmount = Number(invoice?.totalAmount ?? receipt?.baseAmount ?? fallbackAmount);
  const finalAmount = Number(
    invoice?.finalTotalAmount ?? receipt?.finalTotalAmount ?? originalAmount,
  );
  const isDeducted =
    invoice?.shortageResolution === 'deduct' ||
    receipt?.shortageResolution === 'deduct' ||
    Number(invoice?.shortageDeductedAmount || receipt?.shortageDeductedAmount || 0) > 0 ||
    (invoice?.finalTotalAmount != null && finalAmount < originalAmount);
  const format = (amount) => `${symbol}${amount.toLocaleString()}`;

  if (!isDeducted || originalAmount <= 0 || finalAmount >= originalAmount) {
    return <div style={{ fontWeight: 700, color: '#166534' }}>{format(originalAmount)}</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
      <div
        style={{
          textDecoration: 'line-through',
          color: '#94a3b8',
          fontSize: '12px',
          fontWeight: 500,
        }}
        title="Tổng giá trị ban đầu trước khi khấu trừ"
      >
        {format(originalAmount)}
      </div>
      <div
        style={{ color: '#166534', fontWeight: 700, fontSize: '13.5px' }}
        title="Giá trị cuối cùng sau khi khấu trừ hàng thiếu"
      >
        {format(finalAmount)}
      </div>
      <span
        style={{
          fontSize: '10px',
          color: '#b45309',
          background: '#fef3c7',
          border: '1px solid #fde68a',
          padding: '1px 5px',
          borderRadius: '4px',
          fontWeight: 600,
        }}
      >
        Đã khấu trừ -{format(originalAmount - finalAmount)}
      </span>
    </div>
  );
}
