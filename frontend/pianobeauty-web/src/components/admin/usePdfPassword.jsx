import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createPdfSession } from "../../services/pdfOcrBatchProcessor.js";
import "./ImportPdfPanel.css";

export default function usePdfPassword(routeKey) {
  const session = useRef(null);
  const dialog = useRef(null);
  const [request, setRequest] = useState(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  function dispose() {
    const previous = session.current;
    session.current = null;
    void previous?.dispose();
    setRequest(null);
    setPassword("");
    setBusy(false);
  }

  useEffect(() => {
    setRequest(null);
    setPassword("");
    setBusy(false);
    return () => {
    const previous = session.current;
    session.current = null;
    void previous?.dispose();
    };
  }, [routeKey]);

  useEffect(() => {
    if (!request) return;
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element.showModal();
    element.querySelector("input")?.focus();
    return () => {
      element.close();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [request]);

  function create(file, options) {
    dispose();
    const next = createPdfSession(file, {
      ...options,
      onPassword(value) {
        if (session.current !== next) return;
        file.pdfPasswordRequired = true;
        setPassword("");
        setBusy(false);
        setRequest(value);
      },
    });
    const open = next.open;
    next.open = async (pdfjs) => {
      try { return await open(pdfjs); }
      finally { resolved(next); }
    };
    session.current = next;
    return next;
  }

  function resolved(value) {
    if (session.current !== value) return;
    setRequest(null);
    setPassword("");
    setBusy(false);
  }

  const panel = request && createPortal(
    <dialog ref={dialog} className="pdf-password-dialog" aria-labelledby="pdf-password-title"
      onCancel={(event) => { event.preventDefault(); dispose(); }}>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (busy || !password) return;
        setBusy(true);
        const value = password;
        setPassword("");
        request.submit(value);
      }}>
        <h3 id="pdf-password-title">Nhập mật khẩu PDF</h3>
        <p className="pdf-password-filename">{request.file.name}</p>
        <p>Nhập mật khẩu mở tài liệu để tiếp tục trích xuất.</p>
        <label>Mật khẩu PDF
          <input type="password" value={password} disabled={busy} autoComplete="off"
            aria-invalid={request.incorrect} aria-describedby={request.incorrect ? "pdf-password-error" : undefined}
            onChange={(event) => setPassword(event.target.value)} />
        </label>
        {request.incorrect && <p id="pdf-password-error" role="alert">Mật khẩu chưa đúng. Vui lòng nhập lại.</p>}
        <div className="pdf-password-actions" aria-busy={busy}>
          <button type="button" className="ocr-action" onClick={dispose}>Hủy</button>
          <button type="submit" className="ocr-action" disabled={busy || !password}>{busy ? "Đang mở PDF…" : "Mở PDF"}</button>
        </div>
      </form>
    </dialog>, document.body);
  return { create, resolved, dispose, session, panel };
}
