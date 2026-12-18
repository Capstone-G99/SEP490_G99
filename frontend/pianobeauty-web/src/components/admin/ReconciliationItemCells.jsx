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
  if (field === 'condition') {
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
    usedInstrument: item.usedInstrument || item.type || row.type,
    quantity: row[`${side}Qty`] ?? item.quantity,
    price: row[`${side}Price`] ?? item.price,
    serialNo: row[`${side}Serial`] || item.serialNo,
  };
  return (
    <>
      {reconciliationFields.map((field) => (
        <td
          key={field}
          className={`document-field-${field}`}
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
