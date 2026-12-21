import { createContext, useContext, useEffect, useId, useState } from 'react';
import { Columns2, Loader2 } from 'lucide-react';
import './ImportPdfPanel.css';

const PdfControls = createContext(null);

export function useImportPdfSource() {
  return useContext(PdfControls);
}

export function ImportPdfSummary({ children, comparisonAvailable = true }) {
  const controls = useImportPdfSource();
  return controls?.open && comparisonAvailable ? null : children;
}

export function ImportPdfProgress({ children }) {
  return (
    <div className="invoice-ocr-loading import-pdf-progress" role="status">
      <Loader2 className="invoice-ocr-spinner" size={26} aria-hidden="true" />
      <div className="import-ocr-loading-content">
        <strong>{children}</strong>
        <div className="import-ocr-loading-track" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}

export function ImportPdfToggle({ disabled }) {
  const controls = useImportPdfSource();
  if (!controls) {
    return null;
  }
  const name = controls.file.importSourceImage ? 'ảnh' : 'PDF';
  return (
    <button
      type="button"
      className="import-pdf-toggle"
      disabled={disabled}
      aria-expanded={controls.open}
      aria-controls={controls.open ? controls.id : undefined}
      onClick={controls.toggle}
    >
      <Columns2
        size={15}
        aria-hidden="true"
      />{' '}
      {controls.open ? `Ẩn ${name} gốc` : `Đối chiếu ${name} gốc`}
    </button>
  );
}

export default function ImportPdfPanel({ file, bodyClassName, children }) {
  const id = useId();
  const [closedFile, setClosedFile] = useState(null);
  const [source, setSource] = useState(null);
  const open = Boolean(file && closedFile !== file);

  useEffect(() => {
    if (!file || !open) {
      return;
    }
    const url = URL.createObjectURL(file.importSourceImage || file);
    setSource({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file, open]);

  return (
    <PdfControls.Provider
      value={
        file
          ? {
              file,
              open,
              id,
              url: source?.file === file ? source.url : undefined,
              toggle: () => setClosedFile(open ? file : null),
            }
          : null
      }
    >
      <div
        className={`${bodyClassName} import-extracted-pane${open ? ' has-import-comparison' : ''}`}
      >
        {children}
      </div>
    </PdfControls.Provider>
  );
}
