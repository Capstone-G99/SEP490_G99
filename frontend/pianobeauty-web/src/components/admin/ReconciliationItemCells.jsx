import { pianoFields } from '../../services/importItemDraft.js';

export const reconciliationFields = [
  'condition',
  'usedInstrument',
  'maker',
  'modelNo',
  'serialNo',
  'year',
  'origin',
  'quantity',
  'price',
];

export function ReconciliationColumnHeaders({ currency }) {
  return (
    <>
      {reconciliationFields.map((field) => (
        <th
          key={field}
          className={`document-field-${field}`}
        >
          {pianoFields[field]}
          {field === 'price' && currency ? ` (${currency})` : ''}
        </th>
      ))}
    </>
  );
}

export function ReconciliationValue({ field, value, currency = 'JPY' }) {
  if (value == null || String(value).trim() === '') return <span>—</span>;
  if (field === 'condition') {
    if (value !== 'New' && value !== 'Used') return <span>{value}</span>;
    return (
      <span className={`document-condition ${value === 'New' ? 'is-new' : 'is-used'}`}>
        {value === 'New' ? 'Đàn mới' : 'Đàn cũ'}
      </span>
    );
  }
  const display =
    field === 'price' && value != null && String(value).trim() !== ''
      ? `${currency === 'JPY' ? '¥' : currency === 'USD' ? '$' : currency + ' '}${Number(value).toLocaleString()}`
      : String(value ?? '') || '—';
  return <span>{display}</span>;
}

export default function ReconciliationItemCells({ row, side, currency = 'JPY' }) {
  const item = row[`${side}Item`] || {};
  const values = {
    ...item,
    usedInstrument: item.usedInstrument || item.type,
  };
  return (
    <>
      {reconciliationFields.map((field) => (
        <td
          key={field}
          className={`document-field-${field}${row.differentFields?.includes(field) ? ' document-field-difference' : ''}`}
          title={row.differentFields?.includes(field) ? `Cần kiểm tra ${pianoFields[field]}` : undefined}
        >
          <ReconciliationValue
            field={field}
            value={values[field]}
            currency={currency}
          />
        </td>
      ))}
    </>
  );
}
