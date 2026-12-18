import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createPdfSession } from '../../services/pdfOcrBatchProcessor.js';
import './ImportPdfPanel.css';

export default function usePdfPassword(routeKey) {
  const session = useRef(null);
  const dialog = useRef(null);
  const [request, setRequest] = useState(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 768px)').matches);
  const Panel = mobile ? 'section' : 'dialog';
  useEffect(() => {
    const media = window.matchMedia('(max-width: 768px)');
    const update = () => setMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  function dispose() {
    const previous = session.current;
    session.current = null;
    void previous?.dispose();
    setRequest(null);
    setPassword('');
    setBusy(false);
  }

  useEffect(() => {
    setRequest(null);
    setPassword('');
    setBusy(false);
    return () => {
      const previous = session.current;
      session.current = null;
      void previous?.dispose();
    };
  }, [routeKey]);

  useEffect(() => {
    if (!request) {
      return;
    }
    const element = dialog.current;
    const previousFocus = document.activeElement;
    if (!mobile) {
      element.showModal();
    }
    element.querySelector('input')?.focus();
    return () => {
      if (!mobile) {
        element.close();
      }
      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, [request, mobile]);

  function create(file, options) {
    dispose();
    const next = createPdfSession(file, {
      ...options,
      onPassword(value) {
        if (session.current !== next) {
          return;
        }
        file.pdfPasswordRequired = true;
        setPassword('');
        setBusy(false);
        setRequest(value);
      },
    });
    const open = next.open;
    next.open = async (pdfjs) => {
      try {
        return await open(pdfjs);
      } finally {
        resolved(next);
      }
    };
    session.current = next;
    return next;
  }

  function resolved(value) {
    if (session.current !== value) {
      return;
    }
    setRequest(null);
    setPassword('');
    setBusy(false);
  }

  const panel =
    request &&
    createPortal(
      <div
        className={mobile ? 'pdf-password-overlay' : undefined}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (!mobile) {
            return;
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            dispose();
          }
          if (event.key === 'Tab') {
            const controls = [...dialog.current.querySelectorAll('input, button')].filter(
              (element) => !element.disabled,
            );
            const first = controls[0],
              last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            }
            if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <Panel
          ref={dialog}
          className="pdf-password-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-password-title"
          onCancel={(event) => {
            event.preventDefault();
            dispose();
          }}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (busy || !password) {
                return;
              }
              setBusy(true);
              const value = password;
              setPassword('');
              request.submit(value);
            }}
          >
            <h3 id="pdf-password-title">Nhập mật khẩu PDF</h3>
            <p className="pdf-password-filename">{request.file.name}</p>
            <p>Nhập mật khẩu mở tài liệu để tiếp tục trích xuất.</p>
            <label>
              Mật khẩu PDF
              <input
                type="password"
                value={password}
                readOnly={busy}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                enterKeyHint="go"
                aria-invalid={request.incorrect}
                aria-describedby={request.incorrect ? 'pdf-password-error' : undefined}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {request.incorrect && (
              <p
                id="pdf-password-error"
                role="alert"
              >
                Mật khẩu chưa đúng. Vui lòng nhập lại.
              </p>
            )}
            <div
              className="pdf-password-actions"
              aria-busy={busy}
            >
              <button
                type="button"
                className="ocr-action"
                onClick={dispose}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="ocr-action"
                disabled={busy || !password}
              >
                {busy ? 'Đang mở PDF…' : 'Mở PDF'}
              </button>
            </div>
          </form>
        </Panel>
      </div>,
      document.body,
    );
  return { create, resolved, dispose, session, panel };
}
