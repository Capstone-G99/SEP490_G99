import { reconciliationFields, ReconciliationValue } from './ReconciliationItemCells.jsx';
import { useEffect, useRef, useState } from 'react';
import { editImportItem, parseItemEdit, pianoFields } from '../../services/importItemDraft.js';
import './ImportPdfPanel.css';
import { Trash2 } from 'lucide-react';

function EditableValue({ value, field, id, onCommit, onInvalid, disabled, currency }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const finished = useRef(false);
  const report = useRef(onInvalid);
  report.current = onInvalid;
  useEffect(() => () => report.current(id, false), [id]);

  function finish() {
    if (finished.current) {
      return;
    }
    const result = parseItemEdit(field, text);
    setError(result.error || '');
    onInvalid(id, Boolean(result.error));
    if (result.error) {
      return;
    }
    finished.current = true;
    setEditing(false);
    if (result.value !== value) {
      onCommit(field, result.value);
    }
  }

  return (
    <div
      className="invoice-edit-value"
      data-field={field}
    >
      {editing && field === 'condition' ? (
        <select
          autoFocus
          value={text}
          aria-label={pianoFields[field]}
          disabled={disabled}
          onChange={(event) => setText(event.target.value)}
          onBlur={finish}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              finish();
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              finished.current = true;
              setEditing(false);
              onInvalid(id, false);
            }
          }}
        >
          <option value="Used">Đàn cũ</option>
          <option value="New">Đàn mới</option>
        </select>
      ) : editing ? (
        <input
          autoFocus
          value={text}
          aria-label={pianoFields[field]}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? id : undefined}
          disabled={disabled}
          inputMode={['quantity', 'price'].includes(field) ? 'decimal' : 'text'}
          onChange={(event) => setText(event.target.value)}
          onBlur={finish}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              finish();
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              finished.current = true;
              setEditing(false);
              setError('');
              onInvalid(id, false);
            }
          }}
        />
      ) : (
        <button
          type="button"
          className="ocr-cell-edit"
          disabled={disabled}
          aria-label={`Sửa ${pianoFields[field]}`}
          onClick={() => {
            finished.current = false;
            setText(String(value ?? (field === 'condition' ? 'Used' : '')));
            setEditing(true);
          }}
        >
          <ReconciliationValue
            field={field}
            value={value}
            currency={currency}
          />
        </button>
      )}
      {error && (
        <small
          id={id}
          role="alert"
        >
          {error}
        </small>
      )}
    </div>
  );
}

export default function InvoiceReconciliationCells({
  draft,
  row,
  onChange,
  onInvalid,
  onRemove,
  rowActionsDisabled,
  disabled,
  mobile = false,
}) {
  const index = row.invoiceItem?._origIdx;
  const item = draft.items[index];
  if (!item) {
    return null;
  }
  const Container = mobile ? 'div' : 'td';
  const groups = mobile
    ? [['maker', 'modelNo', 'usedInstrument'], ['serialNo'], ['quantity'], ['price']]
    : reconciliationFields.map((field) => [field]);
  return (
    <>
      {groups.map((fields) => (
        <Container
          className={`invoice-edit-cell invoice-edit-cell-${fields[0]} document-field-${fields[0]}`}
          key={fields[0]}
        >
          {fields.map((field) => (
            <EditableValue
              key={field}
              field={field}
              value={item[field]}
              currency={draft.currency}
              id={`invoice-cell-${index}-${field}`}
              onInvalid={onInvalid}
              disabled={disabled}
              onCommit={(name, value) => onChange(editImportItem(draft, index, name, value))}
            />
          ))}
          {fields[0] === 'price' && onRemove && (
            <button
              type="button"
              className="ocr-action ocr-action-danger invoice-remove-row"
              disabled={disabled || rowActionsDisabled}
              title={`Xóa dòng Invoice ${index + 1}`}
              aria-label={`Xóa dòng Invoice ${index + 1}`}
              onClick={() => onRemove(index)}
            >
              <Trash2
                size={14}
                aria-hidden="true"
              />
            </button>
          )}
        </Container>
      ))}
    </>
  );
}
