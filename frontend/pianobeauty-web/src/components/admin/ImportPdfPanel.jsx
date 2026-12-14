import ImportPdfViewer from "./ImportPdfViewer.jsx";
import React, { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { Columns2 } from "lucide-react";
import "./ImportPdfPanel.css";

const PdfControls = createContext(null);

export function useImportPdfOpen() {
  return Boolean(useContext(PdfControls)?.open);
}

export function useImportPdfSource() {
  return useContext(PdfControls);
}

export function ImportPdfToggle({ disabled }) {
  const controls = useContext(PdfControls);
  if (!controls) return null;
  const image = Boolean(controls.file.importSourceImage);
  return (
    <button type="button" className="import-pdf-toggle"
      disabled={disabled} aria-expanded={controls.open} aria-controls={controls.open ? controls.id : undefined}
      onClick={controls.toggle}>
      <Columns2 size={15} aria-hidden="true" /> {controls.open ? (image ? "Đóng ảnh" : "Đóng PDF") : (image ? "Mở ảnh gốc" : "Mở PDF gốc")}
    </button>
  );
}

function mapScroll(position, fromMax, toMax, anchors) {
  let fromStart = 0;
  let toStart = 0;
  for (const [fromEnd, toEnd] of [...anchors, [fromMax, toMax]]) {
    if (fromEnd <= fromStart || toEnd <= toStart || fromEnd > fromMax || toEnd > toMax) continue;
    if (position <= fromEnd) return toStart + (position - fromStart) * (toEnd - toStart) / (fromEnd - fromStart);
    fromStart = fromEnd;
    toStart = toEnd;
  }
  return position >= fromMax ? toMax : toStart;
}

export default function ImportPdfPanel({ file, session, bodyClassName, children }) {
  const id = useId();
  const panel = useRef(null);
  const body = useRef(null);
  const source = useRef(null);
  const synchronizedScroll = useRef(new WeakMap());
  const [split, setSplit] = useState(50);
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 768px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const update = () => setMobile(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [view, setView] = useState(null);
  const [sourceUrl, setSourceUrl] = useState(null);
  const open = Boolean(file && (view?.file !== file || view.open));
  const page = view?.file === file ? view.page : 1;

  useEffect(() => {
    if (!file || !open) return;
    const original = file.importSourceImage || file;
    const url = URL.createObjectURL(original);
    setSourceUrl({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file, open]);

  function toggle() {
    setView({ file, page, open: !open });
  }

  function setPage(nextPage, reveal = open) {
    if (nextPage === page && reveal === open) return;
    setView({ file, page: nextPage, open: reveal });
  }

  function syncScroll(event, fromPdf) {
    const from = event.currentTarget;
    const expected = synchronizedScroll.current.get(from);
    synchronizedScroll.current.delete(from);
    if (expected != null && Math.abs(from.scrollTop - expected) <= 1) return;

    const review = body.current;
    const pdfScroll = source.current?.querySelector(".import-pdf-canvas-scroll");
    const paper = pdfScroll?.querySelector(`canvas[data-pdf-page="${page}"]`);
    if (!open || !paper || !review) return;
    const to = fromPdf ? review : pdfScroll;
    const fromMax = from.scrollHeight - from.clientHeight;
    const toMax = to.scrollHeight - to.clientHeight;
    if (fromMax <= 0 || toMax <= 0) return;

    const reviewBounds = review.getBoundingClientRect();
    const pdfBounds = pdfScroll.getBoundingClientRect();
    const paperBounds = paper.getBoundingClientRect();
    const overlapTop = Math.max(reviewBounds.top, pdfBounds.top);
    const overlapBottom = Math.min(reviewBounds.bottom, pdfBounds.bottom);
    const guide = (top, bottom) => top + (bottom - top) * 0.45;
    const sharedGuide = guide(overlapTop, overlapBottom);
    const pdfGuide = mobile ? guide(pdfBounds.top, pdfBounds.bottom) : sharedGuide;
    const rowGuide = mobile ? guide(reviewBounds.top, reviewBounds.bottom) : sharedGuide;
    const anchors = Array.from(review.querySelectorAll(`tr[data-source-page="${page}"][data-source-position]`), row => {
      const bounds = row.getBoundingClientRect();
      const rowOffset = (bounds.top + bounds.bottom) / 2 + review.scrollTop - rowGuide;
      const pdfOffset = paperBounds.top + Number(row.dataset.sourcePosition) * paperBounds.height + pdfScroll.scrollTop - pdfGuide;
      return fromPdf ? [pdfOffset, rowOffset] : [rowOffset, pdfOffset];
    });
    if (!anchors.length) return;
    const next = mapScroll(from.scrollTop, fromMax, toMax, anchors);
    if (Math.abs(to.scrollTop - next) > 1) {
      to.scrollTop = next;
      synchronizedScroll.current.set(to, to.scrollTop);
    }
  }

  return (
    <PdfControls.Provider value={file ? { file, open, id, toggle, setPage, page } : null}>
      <div ref={panel} style={{ "--import-split": `${split}%` }} className={open ? "import-pdf-panel is-open" : "import-pdf-panel"}>
        {open && (
          <aside ref={source} id={id} className="import-pdf-source" aria-label={file.importSourceImage ? "Ảnh gốc" : "PDF gốc"}>
            <div className="import-pdf-toolbar">
              <strong>{file.importSourceImage ? "Ảnh gốc" : "PDF gốc"}</strong>
              {sourceUrl?.file === file && <a className="ocr-action" href={sourceUrl.url} target="_blank" rel="noopener noreferrer">Mở trong tab mới</a>}
            </div>
            <ImportPdfViewer key={file.name} file={file} session={session} page={page} onPage={setPage} onScroll={event => syncScroll(event, true)} />
          </aside>
        )}
        {open && <div className="import-pdf-divider" role="separator" tabIndex={0}
          aria-label="Điều chỉnh kích thước hai panel" aria-orientation={mobile ? "horizontal" : "vertical"}
          aria-valuemin={25} aria-valuemax={75} aria-valuenow={split}
          onKeyDown={event => {
            const delta = ({ ArrowLeft: -5, ArrowRight: 5, ArrowUp: -5, ArrowDown: 5 })[event.key];
            if (delta) { event.preventDefault(); setSplit(value => Math.min(75, Math.max(25, value + delta))); }
          }}
          onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); }}
          onPointerMove={event => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const rect = panel.current.getBoundingClientRect();
            const value = mobile ? (event.clientY - rect.top) / rect.height : (event.clientX - rect.left) / rect.width;
            setSplit(Math.min(75, Math.max(25, value * 100)));
          }}
          onPointerUp={event => event.currentTarget.releasePointerCapture(event.pointerId)} />}
        <div className={`${bodyClassName} import-extracted-pane`} ref={body} onScroll={event => syncScroll(event, false)}>
          {open && <div className="import-extracted-heading">Dữ liệu trích xuất</div>}
          {children}
          {open && <div className="import-comparison-runway" aria-hidden="true" />}
        </div>
      </div>
    </PdfControls.Provider>
  );
}
