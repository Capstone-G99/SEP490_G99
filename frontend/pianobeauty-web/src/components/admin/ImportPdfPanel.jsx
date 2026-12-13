import ImportPdfMobileViewer from "./ImportPdfMobileViewer.jsx";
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
  return (
    <button type="button" className="import-pdf-toggle"
      disabled={disabled} aria-expanded={controls.open} aria-controls={controls.open ? controls.id : undefined}
      onClick={controls.toggle}>
      <Columns2 size={15} aria-hidden="true" /> {controls.open ? "Đóng PDF" : "Mở PDF gốc"}
    </button>
  );
}

export default function ImportPdfPanel({ file, session, bodyClassName, children }) {
  const id = useId();
  const panel = useRef(null);
  const [split, setSplit] = useState(50);
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 768px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const update = () => setMobile(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => { setPage(1); }, [file]);
  const [opened, setOpened] = useState(null);
  const [page, setPage] = useState(1);
  const open = Boolean(file && opened?.file === file);

  useEffect(() => {
    if (!opened) return;
    if (opened.file !== file) setOpened(null);
    return () => URL.revokeObjectURL(opened.url);
  }, [file, opened]);

  function toggle() {
    if (open) {
      setOpened(null);
      return;
    }
    const pdf = file.type === "application/pdf" ? file : file.slice(0, file.size, "application/pdf");
    setOpened({ file, url: URL.createObjectURL(pdf) });
  }

  return (
    <PdfControls.Provider value={file ? { file, open, id, toggle, setPage, page } : null}>
      <div ref={panel} style={{ "--import-split": `${split}%` }} className={open ? "import-pdf-panel is-open" : "import-pdf-panel"}>
        <div className={bodyClassName}>{children}</div>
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
        {open && (
          <aside id={id} className="import-pdf-source" aria-label="PDF gốc">
            <div className="import-pdf-toolbar">
              <a className="ocr-action" href={opened.url} target="_blank" rel="noopener noreferrer">Mở trong tab mới</a>
              <button type="button" className="ocr-action" onClick={toggle}>Đóng PDF</button>
            </div>
            {mobile ? <ImportPdfMobileViewer file={file} session={session} page={page} onPage={setPage} />
              : <iframe src={`${opened.url}#page=${page}`} title={`PDF gốc — ${file.name}`} />}
          </aside>
        )}
      </div>
    </PdfControls.Provider>
  );
}
