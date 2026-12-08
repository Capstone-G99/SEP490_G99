import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, Loader2, Plus, RotateCw, ScanText, Square, Trash2 } from "lucide-react";
import { flushSync } from "react-dom";
import { useImportPdfSource } from "./ImportPdfPanel.jsx";
import { editImportItem, parseItemEdit, pianoFields } from "../../services/importItemDraft.js";
import { changeImportRow, importReviewIssue, markImportPage, mergeImportOcrPage } from "../../services/pdfImportReview.js";
import {parseOcrPrice} from "../../services/pdfOcrPrice.js";

export default function ImportPianoReview({ draft, items = draft?.items, reconciliation, onChange, onInvalid, children, disabled, session }) {
  const reviewId = useId();
  const root = useRef(null);
  const returnFocus = useRef(null);
  const [cancelling, setCancelling] = useState(false);
  const pdf = useImportPdfSource();
  const file = pdf?.file;
  const pdfOpen = pdf?.open;
  const review = draft?.pdfReview;
  const [selectedPage, setSelectedPage] = useState(0);
  const page = review?.pages.find(p => p.number === selectedPage) || review?.pages.find(p => p.status === "pending") || review?.pages[0];
  const editable = pdfOpen || Boolean(reconciliation || review);
  const [edit, setEdit] = useState(null);
  useLayoutEffect(() => {
    if (!edit && returnFocus.current) {
      root.current?.querySelector(`[data-cell="${returnFocus.current}"]`)?.focus();
      returnFocus.current = null;
    }
  });
  const job = useRef(null);
  const latest = useRef({draft, onChange});
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  useLayoutEffect(() => { latest.current = {draft, onChange}; }, [draft, onChange]);
  useLayoutEffect(() => {
    setRunning(false);
    setCancelling(false);
    setMessage("");
    setSelectedPage(0);
    setEdit(null);
    return () => { job.current?.abort(); job.current = null; };
  }, [file]);
  const setPdfPage = pdf?.setPage;
  useEffect(() => {
    if (!session?.autoOcr || session.file !== file) return;
    const timer = setTimeout(() => {
      const pages = latest.current.draft?.pdfReview?.pages || [];
      recognize(pages.filter(p => p.classification !== "NATIVE_TEXT_USABLE" && p.status === "pending" && !p.ocrAttempted).map(p => p.number));
    }, 0);
    return () => clearTimeout(timer);
  }, [session, file]);
  useEffect(() => { setPdfPage?.(page?.number || 1); }, [page?.number, setPdfPage]);
  async function recognize(numbers) {
    if (!file || !numbers.length || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    if (!pdfOpen) pdf.toggle();
    setCancelling(false);
    setRunning(true);
    setMessage("Đang chuẩn bị OCR…");
    try {
      const {recognizeImportDocument} = await import("../../services/pdfPageOcr.js");
      const {brandService, instrumentModelService} = await import("../../api/masterDataService.js");
      const catalog = await Promise.allSettled([brandService.getAll(), instrumentModelService.getAll()]);
      const brands = catalog[0].status === "fulfilled" && Array.isArray(catalog[0].value) ? catalog[0].value : [];
      const models = catalog[1].status === "fulfilled" && Array.isArray(catalog[1].value) ? catalog[1].value : [];
      controller.signal.throwIfAborted();
      await recognizeImportDocument(file, {
        session, pageNumbers: numbers, signal: controller.signal, brands, models, currency: latest.current.draft.currency,
        onPage(n, total) {
          setSelectedPage(n);
          setMessage(`Đang nhận dạng trang ${n}/${total}…`);
        },
        onResult(result) {
          if (controller.signal.aborted) return;
          const next = mergeImportOcrPage(latest.current.draft, result.page, result);
          flushSync(() => latest.current.onChange(next));
        },
      });
      if (!controller.signal.aborted) setMessage(catalog.some(result => result.status === "rejected")
        ? "Đã xử lý OCR. Chưa tải đủ danh mục để gợi ý model. Kiểm tra từng trang trước khi lưu."
        : "Đã xử lý xong. Kiểm tra từng trang trước khi lưu.");
    } catch (error) {
      if (!controller.signal.aborted) setMessage(`Lỗi nhận dạng: ${error.message || error}. Bạn có thể thử lại.`);
    } finally {
      if (job.current === controller) {
        job.current = null;
        setRunning(false);
        setCancelling(false);
        if (controller.signal.aborted) setMessage("Đã hủy OCR. Các trang đã xử lý được giữ lại.");
      }
    }
  }
  disabled = disabled || running;
  const parsed = edit && parseItemEdit(edit.field, edit.text);
  useEffect(() => {
    onInvalid(Boolean(running || (editable && parsed?.error)));
    return () => onInvalid(false);
  }, [editable, parsed?.error, running, onInvalid]);

  // Keep an invalid cell reachable when the operator changes the page or filter.
  const editingItem = edit && draft?.items[edit.index];
  const pageItems = review ? draft.items.filter((_, i) => review.rows[i].page === page.number) : items;
  const visibleItems = parsed?.error && editingItem && !pageItems?.includes(editingItem)
    ? [editingItem, ...(pageItems || [])] : pageItems;
  if (!editable || (!review && !visibleItems?.length)) return children ?? null;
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
  const issue = importReviewIssue(draft);
  return <div className="import-review-scroll" ref={root} aria-busy={running}>
    {running && <button type="button" className="ocr-action" disabled={cancelling}
      onClick={() => { setCancelling(true); job.current?.abort(); }}>
      {cancelling ? <Loader2 size={16} aria-hidden="true" /> : <Square size={16} aria-hidden="true" />}
      {cancelling ? "Đang hủy…" : "Hủy OCR"}</button>}
    {message && <p className="ocr-status" role="status">{message}</p>}
    {review && <fieldset className="import-page-review" disabled={disabled || Boolean(parsed?.error)}>
      <legend>Rà soát PDF theo trang</legend>
      {(review.manualHeader || review.headerOcr) && <div className="import-review-header-fields">
        {[["invoiceDate" in draft ? "invoiceDate" : "contractDate", "Ngày chứng từ"], ["sellerName", "Bên bán"],
          ["buyerName", "Bên mua"], ["currency", "Tiền tệ"]].map(([field, label]) =>
          <label key={field}>{label} <input value={draft[field] || ""}
            type={field.endsWith("Date") && (!draft[field] || /^\d{4}-\d{2}-\d{2}$/.test(draft[field])) ? "date" : "text"}
            onChange={e => onChange({ ...draft, [field]: e.target.value, pdfReview: {...review,
              headerEdited: {...review.headerEdited, [field]: true}} })} /></label>)}
        {review.headerOcr && <small className="ocr-header-note" title={review.headerOcr.text}>Đã nhận dạng thông tin từ ảnh trang 1. Đối chiếu ngày, bên bán, bên mua và tiền tệ trước khi lưu.</small>}
      </div>}
      <label className="ocr-page-select">Trang nguồn <select value={page.number} onChange={e => setSelectedPage(Number(e.target.value))}>
        {review.pages.map(p => <option key={p.number} value={p.number}>Trang {p.number} · {({
          pending: "Cần kiểm tra", reviewed: "Đã xác nhận", empty: "Không có hàng", read: "Đã đọc",
        })[p.status]}</option>)}
      </select></label>
      {page.status === "pending" && <span className="ocr-page-reason">{page.reason || "Kiểm tra lại các dòng đã thay đổi."}</span>}
      <div className="ocr-page-actions">
      {file && <button type="button" className="ocr-action" aria-label={`Nhận dạng trang ${page.number}`} onClick={() => recognize([page.number])}>
        {page.ocrAttempted ? <RotateCw size={16} aria-hidden="true" /> : <ScanText size={16} aria-hidden="true" />}
        {page.ocrAttempted ? "Nhận dạng lại" : "Nhận dạng trang"}
      </button>}
      {file && review.pages.filter(p => p.status === "pending").length > 1 &&
        <button type="button" className="ocr-action" onClick={() => recognize(review.pages.filter(p => p.status === "pending").map(p => p.number))}>
          <ScanText size={16} aria-hidden="true" /> Nhận dạng các trang cần kiểm tra
        </button>}
      <button type="button" className="ocr-action" data-add-row aria-label={`Thêm dòng vào trang ${page.number}`} onClick={() => { setSelectedPage(page.number); onChange(changeImportRow(draft, page.number)); }}><Plus size={16} aria-hidden="true" /> Thêm dòng</button>
      {page.status === "pending" && <button type="button" className="ocr-action" onClick={() =>
        onChange(markImportPage(draft, page.number, pageItems.length ? "reviewed" : "empty"))}>
        <Check size={16} aria-hidden="true" /> {pageItems.length ? "Xác nhận trang" : "Trang không có hàng"}
      </button>}
      </div>
      {issue && <strong role="status">{issue}</strong>}
      {session && page.ocrComplete && page.status === "pending" && <span>Trang đủ dữ liệu để xác nhận khi lưu hợp đồng.</span>}
      {review.printedAmount != null && review.printedAmount !== draft.totalAmount &&
        review.checkedAmount !== draft.totalAmount && <div className="ocr-total-review">
        <span>Tổng PDF {review.printedAmount} · Tổng các dòng {draft.totalAmount} {draft.currency}</span>
        <button type="button" className="ocr-action" onClick={() =>
          onChange({ ...draft, pdfReview: { ...review, checkedAmount: draft.totalAmount } })}>
          <Check size={16} aria-hidden="true" /> Đã kiểm tra chênh lệch
        </button></div>}
    </fieldset>}
    <div className="ocr-table-scroll" tabIndex={0} role="region" aria-label="Bảng dữ liệu trích xuất">
    <table className="import-review-table">
      <caption>Thông tin trích xuất · Chọn ô để sửa</caption>
      <thead><tr><th>STT</th>{Object.entries(pianoFields).map(([key, label]) =>
        <th key={key}>{label}{key === "price" && draft.currency ? ` (${draft.currency})` : ""}</th>)}
        {reconciliation && <th>Đối chiếu</th>}{review && <th>Thao tác</th>}</tr></thead>
      <tbody>{visibleItems.map(item => {
        const index = indexes.get(item);
        const meta = review?.rows[index];
        return <tr key={meta?.id ?? index}><td>{index + 1}{meta?.method === "ocr" && <small>OCR · tr. {meta.page}</small>}</td>
          {Object.entries(pianoFields).map(([field, label]) => {
            const active = edit?.index === index && edit.field === field;
            const value = item[field] ?? "";
            const control = {
              autoFocus: true, value: edit?.text ?? "", "aria-label": label,
              "aria-invalid": Boolean(parsed?.error),
              onChange: e => setEdit({ index, field, text: e.target.value }),
              onBlur: () => { returnFocus.current = null; apply(); },
              "aria-describedby": parsed?.error ? `${reviewId}-error` : undefined,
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
              {parsed?.error && <small id={`${reviewId}-error`} role="alert">{parsed.error}</small>}
            </> : <button type="button" className="ocr-cell-edit" data-cell={`${index}-${field}`} aria-label={`Sửa ${label}, dòng ${index + 1}`}
              disabled={disabled || Boolean(parsed?.error)}
              onClick={() => { returnFocus.current = `${index}-${field}`; setEdit({ index, field, text: String(value) }); }}>
              {field === "condition" && value ? (value === "New" ? "Đàn mới" : "Đàn cũ") : String(value) || "—"}
            </button>}
              {page?.status === "pending" && (meta?.reviewFields?.includes(field) || meta?.cells?.[field]?.alternative) &&
                <small title={`OCR: ${meta.cells?.[field]?.text || "—"}`}>Cần kiểm tra</small>}
              {meta?.cells?.[field]?.alternative?.text && <small>
                Cách đọc khác: <button type="button" className="ocr-candidate" aria-label={`Chọn ${meta.cells[field].alternative.text} cho ${label}, dòng ${index + 1}`} disabled={disabled || Boolean(parsed?.error)}
                  onClick={() => {
                    returnFocus.current = `${index}-${field}`;
                    const candidate = meta.cells[field].alternative.text;
                    const price = field === "price" ? parseOcrPrice(candidate, draft.currency) : null;
                    setEdit({index, field, text: String(price ?? candidate)});
                  }}>
                  {meta.cells[field].alternative.text}
                </button>
              </small>}
              {meta?.cells?.[field]?.suggestions?.map(candidate => <small key={candidate}>
                Model theo hãng: <button type="button" className="ocr-candidate" aria-label={`Chọn model ${candidate}, dòng ${index + 1}`} disabled={disabled || Boolean(parsed?.error)}
                  onClick={() => { returnFocus.current = `${index}-${field}`; setEdit({index, field, text: candidate}); }}>{candidate}</button>
              </small>)}
              {field === "serialNo" && rowsByIndex.get(index)?.contractItem?.serialNo &&
                rowsByIndex.get(index).contractItem.serialNo !== value &&
                <small>Hợp đồng: {rowsByIndex.get(index).contractItem.serialNo}</small>}
            </td>;
          })}
          {reconciliation && <td>{rowsByIndex.get(index)?.statusLabel || "—"}</td>}
          {review && <td><button type="button" className="ocr-action ocr-action-danger" disabled={disabled || Boolean(parsed?.error)} aria-label={`Bỏ dòng ${index + 1}`}
            onClick={() => {
              flushSync(() => onChange(changeImportRow(draft, page.number, index)));
              const buttons = root.current?.querySelectorAll(".ocr-action-danger");
              const position = visibleItems.indexOf(item);
              (buttons?.[Math.min(position, buttons.length - 1)] || root.current?.querySelector("[data-add-row]"))?.focus();
            }}><Trash2 size={16} aria-hidden="true" /> Bỏ dòng</button></td>}</tr>;
      })}</tbody>
    </table></div>
  </div>;
}
