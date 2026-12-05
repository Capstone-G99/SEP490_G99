import React, { createContext, useContext, useEffect, useId, useState } from "react";
import { Columns2 } from "lucide-react";
import "./ImportPdfPanel.css";

const PdfControls = createContext(null);

export function useImportPdfOpen() {
  return Boolean(useContext(PdfControls)?.open);
}

export function ImportPdfToggle({ disabled }) {
  const controls = useContext(PdfControls);
  if (!controls) return null;
  return (
    <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm"
      disabled={disabled} aria-expanded={controls.open} aria-controls={controls.open ? controls.id : undefined}
      onClick={controls.toggle}>
      <Columns2 size={15} aria-hidden="true" /> {controls.open ? "Đóng PDF" : "Mở PDF gốc"}
    </button>
  );
}

export default function ImportPdfPanel({ file, bodyClassName, children }) {
  const id = useId();
  const [opened, setOpened] = useState(null);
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
    <PdfControls.Provider value={file ? { open, id, toggle } : null}>
      <div className={open ? "import-pdf-panel is-open" : "import-pdf-panel"}>
        <div className={bodyClassName}>{children}</div>
        {open && (
          <aside id={id} className="import-pdf-source" aria-label="PDF gốc">
            <iframe src={opened.url} title={`PDF gốc — ${file.name}`} />
          </aside>
        )}
      </div>
    </PdfControls.Provider>
  );
}
