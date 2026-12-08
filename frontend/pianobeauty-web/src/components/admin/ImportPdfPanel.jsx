import React, { createContext, useContext, useEffect, useId, useState } from "react";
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

export default function ImportPdfPanel({ file, bodyClassName, children }) {
  const id = useId();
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
    <PdfControls.Provider value={file ? { file, open, id, toggle, setPage } : null}>
      <div className={open ? "import-pdf-panel is-open" : "import-pdf-panel"}>
        <div className={bodyClassName}>{children}</div>
        {open && (
          <aside id={id} className="import-pdf-source" aria-label="PDF gốc">
            <div className="import-pdf-toolbar">
              <a className="ocr-action" href={opened.url} target="_blank" rel="noopener noreferrer">Mở trong tab mới</a>
              <button type="button" className="ocr-action" onClick={toggle}>Đóng PDF</button>
            </div>
            {file.pdfPasswordRequired && <p>Trình đọc của trình duyệt có thể yêu cầu nhập lại mật khẩu.</p>}
            <iframe src={`${opened.url}#page=${page}`} title={`PDF gốc — ${file.name}`} />
          </aside>
        )}
      </div>
    </PdfControls.Provider>
  );
}
