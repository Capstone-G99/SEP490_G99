import usePdfPassword from "./usePdfPassword.jsx";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, Loader2, Plus, RotateCw, ScanText, Square, Trash2 } from "lucide-react";
import { flushSync } from "react-dom";
import { useImportPdfSource } from "./ImportPdfPanel.jsx";
import { editImportItem, parseItemEdit, pianoFields } from "../../services/importItemDraft.js";
import { changeImportRow, importReviewIssue, markImportPage, mergeImportOcrPage, hasScannedPdfContent, getAutomaticOcrPages } from "../../services/pdfImportReview.js";
import {parseOcrPrice} from "../../services/pdfOcrPrice.js";

const reviewFields = ["maker", "modelNo", "usedInstrument", "condition", "serialNo", "year", "origin", "quantity", "price"]
  .map(field => [field, pianoFields[field]]);

export function focusImportReview(event) {
  const container = event?.currentTarget?.closest(".sc-modal-container, .inv-modal, .sc-rec-detail-page") || document;
  container.querySelector(".import-review-scroll")?.dispatchEvent(new Event("focus-import-issue"));
  const target = container.querySelector('.import-review-scroll [aria-invalid="true"], .import-review-scroll strong[role="status"]');
  if (target) {
    target.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
    target.focus({ preventScroll: true });
  }
}

export default function ImportPianoReview({ draft, items = draft?.items, reconciliation, onChange, onInvalid, children, disabled, session }) {
  const reviewId = useId();
  const recoveredPdf = usePdfPassword("review-ocr");
  const root = useRef(null);
  const pdf = useImportPdfSource();
  const file = pdf?.file;
  const pdfOpen = pdf?.open;

  const returnFocus = useRef(null);
  useLayoutEffect(() => {
    const table = root.current?.querySelector("table");
    if (!table) return;
    const headers = [...table.querySelectorAll("thead th")].slice(0, 3);
    const pane = root.current.closest(".sc-modal-body, .inv-modal-body, .sc-rec-modal-body");
    let frame;
    const measure = () => {
      const widths = headers.map(header => header.getBoundingClientRect().width);
      table.style.setProperty("--stt-width", `${widths[0]}px`);
      table.style.setProperty("--maker-offset", `${widths[0] + widths[1]}px`);
      const bounds = table.getBoundingClientRect();
      const headingHeight = (table.caption?.offsetHeight || 0) + (table.tHead?.offsetHeight || 0);
      const top = Math.max(0, pane?.getBoundingClientRect().top || 0);
      const offset = Math.min(Math.max(0, bounds.height - headingHeight), Math.max(0, top - bounds.top));
      table.style.setProperty("--review-heading-offset", `${offset}px`);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(schedule);
    headers.forEach(header => observer.observe(header));
    observer.observe(table);
    if (pane) observer.observe(pane);
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [draft, items, pdfOpen]);
  const [cancelling, setCancelling] = useState(false);
  const review = draft?.pdfReview;
  const [selectedPage, setSelectedPage] = useState(0);
  const [rowLimit, setRowLimit] = useState(10);
  const [rowPage, setRowPage] = useState(1);
  useEffect(() => { setRowPage(1); }, [file, rowLimit]);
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
    if (session?.autoOcr === false || !file || !review) return;
    const timer = setTimeout(() => {
      recognize(getAutomaticOcrPages(latest.current.draft));
    }, 0);
    return () => clearTimeout(timer);
  }, [session, file, review]);
  useEffect(() => { if (pdf?.page) setSelectedPage(pdf.page); }, [pdf?.page]);
  useEffect(() => { setPdfPage?.(page?.number || 1); }, [page?.number, setPdfPage]);
  async function recognize(numbers) {
    if (!file || !numbers.length || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    setCancelling(false);
    setRunning(true);
    setMessage("Đang chuẩn bị OCR…");
    const ocrSession = session?.file === file && session.isClosed === false ? session
      : recoveredPdf.session.current?.file === file && recoveredPdf.session.current.isClosed === false
        ? recoveredPdf.session.current : recoveredPdf.create(file);
    try {
      const {recognizeImportDocument} = await import("../../services/pdfPageOcr.js");
      const {brandService, instrumentModelService} = await import("../../api/masterDataService.js");
      const catalog = await Promise.allSettled([brandService.getAll(), instrumentModelService.getAll()]);
      const brands = catalog[0].status === "fulfilled" && Array.isArray(catalog[0].value) ? catalog[0].value : [];
      const models = catalog[1].status === "fulfilled" && Array.isArray(catalog[1].value) ? catalog[1].value : [];
      controller.signal.throwIfAborted();
      await recognizeImportDocument(file, {
        session: ocrSession, pageNumbers: numbers, signal: controller.signal, brands, models, currency: latest.current.draft.currency,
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
      if (!controller.signal.aborted) setRowPage(1);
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
  const documentItems = review ? draft.items : items;
  const sourcePageItems = review ? draft.items.filter((_, i) => review.rows[i].page === page.number) : items;
  const rowPageCount = Math.max(1, Math.ceil((documentItems?.length || 0) / rowLimit));
  const currentRowPage = Math.min(rowPage, rowPageCount);
  const pagedItems = documentItems?.slice((currentRowPage - 1) * rowLimit, currentRowPage * rowLimit);
  const visibleItems = parsed?.error && editingItem && !pagedItems?.includes(editingItem)
    ? [editingItem, ...(pagedItems || [])] : pagedItems;
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    function revealMissingRow() {
      if (element.querySelector('.import-review-header-fields [aria-invalid="true"]')) return;
      const index = draft.items.findIndex(item => !item.usedInstrument?.trim() ||
        !Number.isSafeInteger(Number(item.quantity)) || Number(item.quantity) < 1 ||
        item.price == null || String(item.price).trim() === "" || !Number.isFinite(Number(item.price)) || Number(item.price) < 0);
      if (index < 0) return;
      const item = draft.items[index];
      const number = review?.rows[index]?.page;
      const field = !item.usedInstrument?.trim() ? "usedInstrument" :
        !Number.isSafeInteger(Number(item.quantity)) || Number(item.quantity) < 1 ? "quantity" : "price";
      flushSync(() => {
        if (!pdfOpen) pdf?.toggle();
        if (number) setSelectedPage(number);
        setRowPage(Math.floor(documentItems.indexOf(item) / rowLimit) + 1);
        setEdit({ index, field, text: String(item[field] ?? "") });
      });
      requestAnimationFrame(() => {
        const input = element.querySelector('.import-review-table input, .import-review-table select');
        input?.scrollIntoView({ block: "center", inline: "center" });
        input?.focus({ preventScroll: true });
      });
    }
    element.addEventListener("focus-import-issue", revealMissingRow);
    return () => element.removeEventListener("focus-import-issue", revealMissingRow);
  }, [draft, review, documentItems, rowLimit, editable, selectedPage, pdfOpen, pdf]);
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
  const needsReview = Boolean(review && (
    hasScannedPdfContent(review) || !draft.sellerName?.trim() || !draft.currency?.trim() || !(draft.contractDate || draft.invoiceDate) || review.pages.some(p => p.classification !== "NATIVE_TEXT_USABLE" || p.status === "pending") ||
    !draft.items.length || draft.items.some(item => !item.usedInstrument?.trim() ||
      item.quantity == null || Number(item.quantity) < 1 || item.price == null || String(item.price).trim() === "")
  ));
  const issue = importReviewIssue(draft);
  return <div className="import-review-scroll" ref={root} aria-busy={running}>
    {recoveredPdf.panel}
    {running && <button type="button" className="ocr-action" disabled={cancelling}
      onClick={() => { setCancelling(true); job.current?.abort(); }}>
      {cancelling ? <Loader2 size={16} aria-hidden="true" /> : <Square size={16} aria-hidden="true" />}
      {cancelling ? "Đang hủy…" : "Hủy OCR"}</button>}
    {running && "invoiceDate" in draft && <div className="invoice-ocr-loading" role="status" aria-live="polite">
      <Loader2 className="invoice-ocr-spinner" size={22} aria-hidden="true" />
      <div><strong>Đang nhận dạng Commercial Invoice</strong><p>{message || "Đang chuẩn bị OCR…"}</p></div>
    </div>}
    {message && !(running && "invoiceDate" in draft) && <p className="ocr-status" role="status">{message}</p>}
    {review && !needsReview && review.pages.length > 1 && <label className="ocr-page-select">
      Trang PDF đối chiếu / nhận dạng <select value={page.number} onChange={e => setSelectedPage(Number(e.target.value))}>
        {review.pages.map(p => <option key={p.number} value={p.number}>Trang {p.number}</option>)}
      </select>
    </label>}
    {needsReview && <fieldset className="import-page-review" disabled={disabled || Boolean(parsed?.error)}>
      <legend>Rà soát PDF theo trang</legend>
      {(review.manualHeader || review.headerOcr || !draft.sellerName?.trim() || !draft.currency?.trim() || !(draft.contractDate || draft.invoiceDate)) && <div className="import-review-header-fields">
        {[["invoiceDate" in draft ? "invoiceDate" : "contractDate", "Ngày chứng từ"], ["sellerName", "Bên bán"],
          ["buyerName", "Bên mua"], ["currency", "Tiền tệ"]].map(([field, label]) =>
          <label key={field} className={field !== "buyerName" && !String(draft[field] || "").trim() ? "import-header-missing" : undefined}>{label} <input value={draft[field] || ""}
            aria-invalid={field !== "buyerName" && !String(draft[field] || "").trim()}
            aria-describedby={field !== "buyerName" && !String(draft[field] || "").trim() ? `${reviewId}-${field}-missing` : undefined}
            type={field.endsWith("Date") && (!draft[field] || /^\d{4}-\d{2}-\d{2}$/.test(draft[field])) ? "date" : "text"}
            onChange={e => onChange({ ...draft, [field]: e.target.value, pdfReview: {...review,
              headerEdited: {...review.headerEdited, [field]: true}} })} />
            {field !== "buyerName" && !String(draft[field] || "").trim() && <small id={`${reviewId}-${field}-missing`}>Vui lòng điền {label.toLowerCase()}.</small>}
          </label>)}
        {review.headerOcr && <small className="ocr-header-note" title={review.headerOcr.text}>Đã nhận dạng thông tin từ ảnh trang 1. Đối chiếu ngày, bên bán, bên mua và tiền tệ trước khi lưu.</small>}
      </div>}
      <label className="ocr-page-select">Trang PDF đối chiếu / nhận dạng <select value={page.number} onChange={e => setSelectedPage(Number(e.target.value))}>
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
      {page.status === "pending" && <button type="button" className="ocr-action" onClick={() =>
        onChange(markImportPage(draft, page.number, sourcePageItems.length ? "reviewed" : "empty"))}>
        <Check size={16} aria-hidden="true" /> {sourcePageItems.length ? "Xác nhận trang" : "Trang không có hàng"}
      </button>}
      </div>
      {issue && <strong role="status" tabIndex={-1}>{issue}</strong>}
      {session && page.ocrComplete && page.status === "pending" && <span>Trang đủ dữ liệu để xác nhận khi lưu hợp đồng.</span>}
      {review.printedAmount != null && review.printedAmount !== draft.totalAmount &&
        review.checkedAmount !== draft.totalAmount && <div className="ocr-total-review">
        <span>Tổng PDF {review.printedAmount} · Tổng các dòng {draft.totalAmount} {draft.currency}</span>
        <button type="button" className="ocr-action" onClick={() =>
          onChange({ ...draft, pdfReview: { ...review, checkedAmount: draft.totalAmount } })}>
          <Check size={16} aria-hidden="true" /> Đã kiểm tra chênh lệch
        </button></div>}
    </fieldset>}
    {pdfOpen ? <>
    <div className="ocr-table-scroll" tabIndex={0} role="region" aria-label="Bảng dữ liệu trích xuất">
    <table className="import-review-table">
      <caption>Thông tin trích xuất toàn bộ tài liệu · Chọn ô để sửa</caption>
      <thead><tr><th>STT</th>{reviewFields.map(([key, label]) =>
        <th key={key}>{label}{key === "price" && draft.currency ? ` (${draft.currency})` : ""}</th>)}
        {reconciliation && <th>Đối chiếu</th>}{review && <th>Thao tác</th>}</tr></thead>
      <tbody>{visibleItems.map(item => {
        const index = indexes.get(item);
        const meta = review?.rows[index];
        return <tr key={meta?.id ?? index}><td data-label="STT" title={meta ? `Trang PDF ${meta.page}` : undefined}>{index + 1}</td>
          {reviewFields.map(([field, label]) => {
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
            return <td key={field} data-label={label}>{active ? <>
              {field === "condition" ? <select {...control}><option value="Used">Đàn cũ</option><option value="New">Đàn mới</option></select>
                : <input {...control} />}
              {parsed?.error && <small id={`${reviewId}-error`} role="alert">{parsed.error}</small>}
            </> : <button type="button" className="ocr-cell-edit" data-cell={`${index}-${field}`} aria-label={`Sửa ${label}, dòng ${index + 1}`}
              disabled={disabled || Boolean(parsed?.error)}
              onClick={() => { if (meta?.page) setSelectedPage(meta.page); returnFocus.current = `${index}-${field}`; setEdit({ index, field, text: String(value) }); }}>
              {field === "condition" && value ? (value === "New" ? "Đàn mới" : "Đàn cũ") : String(value) || "—"}
            </button>}
              {review?.pages.find(p => p.number === meta?.page)?.status === "pending" && (meta?.reviewFields?.includes(field) || meta?.cells?.[field]?.alternative) &&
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
                  onClick={() => { if (meta?.page) setSelectedPage(meta.page); returnFocus.current = `${index}-${field}`; setEdit({index, field, text: candidate}); }}>{candidate}</button>
              </small>)}
              {field === "serialNo" && rowsByIndex.get(index)?.contractItem?.serialNo &&
                rowsByIndex.get(index).contractItem.serialNo !== value &&
                <small>Hợp đồng: {rowsByIndex.get(index).contractItem.serialNo}</small>}
            </td>;
          })}
          {reconciliation && <td data-label="Đối chiếu">{rowsByIndex.get(index)?.statusLabel || "—"}</td>}
          {review && <td data-label="Thao tác"><button type="button" className="ocr-action ocr-action-danger" disabled={disabled || Boolean(parsed?.error)} aria-label={`Bỏ dòng ${index + 1}`} title={`Bỏ dòng ${index + 1}`}
            onClick={() => {
              flushSync(() => onChange(changeImportRow(draft, meta.page, index)));
              const buttons = root.current?.querySelectorAll(".ocr-action-danger");
              const position = visibleItems.indexOf(item);
              (buttons?.[Math.min(position, buttons.length - 1)] || root.current?.querySelector("[data-add-row]"))?.focus();
            }}><Trash2 size={16} aria-hidden="true" /></button></td>}</tr>;
      })}</tbody>
    </table></div>
    <nav className="ocr-row-pagination" aria-label="Phân trang dữ liệu trích xuất">
      <label>Số dòng <select value={rowLimit} disabled={running || Boolean(parsed?.error)} onChange={e => setRowLimit(Number(e.target.value))}>
        {[10, 20, 50].map(value => <option key={value} value={value}>{value}</option>)}
      </select></label>
      <span>{documentItems.length ? (currentRowPage - 1) * rowLimit + 1 : 0}–{Math.min(currentRowPage * rowLimit, documentItems.length)} / {documentItems.length} dòng</span>
      <button type="button" className="ocr-action" disabled={running || currentRowPage === 1 || Boolean(parsed?.error)} onClick={() => setRowPage(currentRowPage - 1)}>Trước</button>
      <span>Trang {currentRowPage}/{rowPageCount}</span>
      <button type="button" className="ocr-action" disabled={running || currentRowPage === rowPageCount || Boolean(parsed?.error)} onClick={() => setRowPage(currentRowPage + 1)}>Sau</button>
    </nav>
    {review && <div className="ocr-review-footer">
      <button type="button" className="ocr-action" data-add-row disabled={disabled || running || Boolean(parsed?.error)}
        aria-label={`Thêm dòng vào trang ${page.number}`}
        onClick={() => {
          const next = changeImportRow(draft, page.number);
          const index = next.pdfReview.rows.findIndex(row => row.id === review.nextId);
          onChange(next);
          setRowPage(Math.floor(index / rowLimit) + 1);
        }}>
        <Plus size={16} aria-hidden="true" /> Thêm dòng
      </button>
    </div>}
    </> : children}
  </div>;
}
