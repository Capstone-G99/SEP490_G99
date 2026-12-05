import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useImportPdfOpen } from "./ImportPdfPanel.jsx";
import { editImportItem, parseItemEdit, pianoFields } from "../../services/importItemDraft.js";

export default function ImportPianoReview({ draft, items = draft?.items, reconciliation, onChange, onInvalid, children, disabled }) {
  const pdfOpen = useImportPdfOpen();
  const editable = pdfOpen || Boolean(reconciliation);
  const [edit, setEdit] = useState(null);
  const parsed = edit && parseItemEdit(edit.field, edit.text);
  useEffect(() => {
    onInvalid(Boolean(editable && parsed?.error));
    return () => onInvalid(false);
  }, [editable, parsed?.error, onInvalid]);

  // Keep an invalid cell reachable when the operator changes the page or filter.
  const editingItem = edit && draft?.items[edit.index];
  const visibleItems = parsed?.error && editingItem && !items?.includes(editingItem)
    ? [editingItem, ...(items || [])] : items;
  if (!editable || !visibleItems?.length) return children ?? null;
  const indexes = new Map(draft.items.map((item, index) => [item, index]));
  const rowsByIndex = new Map(reconciliation?.rows?.map(row => [row.invoiceItem?._origIdx, row]));
  function apply() {
    if (!edit || parsed.error) return;
    // A Save click can immediately follow blur. Publish the draft before its handler runs.
    flushSync(() => {
      if (parsed.value !== draft.items[edit.index][edit.field])
        onChange(editImportItem(draft, edit.index, edit.field, parsed.value));
      setEdit(null);
    });
  }
  return <div className="import-review-scroll">
    <table className="import-review-table">
      <caption>Thông tin trích xuất · Chọn ô để sửa</caption>
      <thead><tr><th>STT</th>{Object.entries(pianoFields).map(([key, label]) =>
        <th key={key}>{label}{key === "price" && draft.currency ? ` (${draft.currency})` : ""}</th>)}
        {reconciliation && <th>Đối chiếu</th>}</tr></thead>
      <tbody>{visibleItems.map(item => {
        const index = indexes.get(item);
        return <tr key={index}><td>{index + 1}</td>
          {Object.entries(pianoFields).map(([field, label]) => {
            const active = edit?.index === index && edit.field === field;
            const value = item[field] ?? "";
            const control = {
              autoFocus: true, value: edit?.text ?? "", "aria-label": label,
              "aria-invalid": Boolean(parsed?.error),
              onChange: e => setEdit({ index, field, text: e.target.value }),
              onBlur: apply,
              onKeyDown: e => {
                if (e.key === "Escape" || e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.key === "Escape") setEdit(null);
                  else apply();
                }
              },
            };
            return <td key={field}>{active ? <>
              {field === "condition" ? <select {...control}><option value="Used">Đàn cũ</option><option value="New">Đàn mới</option></select>
                : <input {...control} />}
              {parsed?.error && <small role="alert">{parsed.error}</small>}
            </> : <button type="button" aria-label={`Sửa ${label}, dòng ${index + 1}`}
              disabled={disabled || Boolean(parsed?.error)}
              onClick={() => setEdit({ index, field, text: String(value) })}>
              {field === "condition" && value ? (value === "New" ? "Đàn mới" : "Đàn cũ") : String(value) || "—"}
            </button>}</td>;
          })}
          {reconciliation && <td>{rowsByIndex.get(index)?.statusLabel || "—"}</td>}</tr>;
      })}</tbody>
    </table>
  </div>;
}
