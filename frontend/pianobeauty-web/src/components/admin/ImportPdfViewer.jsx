import { useEffect, useRef, useState } from "react";
import usePdfPassword from "./usePdfPassword.jsx";

export default function ImportPdfViewer({ file, session, page, onPage, onScroll }) {
  const password = usePdfPassword("mobile-pdf");
  const canvas = useRef(null);
  const viewport = useRef(null);
  const [count, setCount] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(300);
  const displayedPage = useRef(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(viewport.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let stopped = false;
    let rendering;
    const localSession = () => password.session.current?.file === file
      ? password.session.current : password.create(file, {autoOcr: false, confirmOnSave: false});
    let owned = session ?? localSession();
    setLoading(true);
    setError("");
    async function render() {
      try {
        const [pdfjs, { default: worker }] = await Promise.all([
          import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
        ]);
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        let doc;
        try {
          doc = await owned.open(pdfjs);
        } catch (failure) {
          if (!session || failure.name !== "AbortError" || stopped) throw failure;
          owned = localSession();
          doc = await owned.open(pdfjs);
        }
        if (stopped) return;
        setCount(doc.numPages);
        const source = await doc.getPage(Math.min(page, doc.numPages));
        if (stopped) return;
        const base = source.getViewport({ scale: 1 });
        const scale = Math.max(1, width - 16) / base.width * zoom;
        const view = source.getViewport({ scale });
        const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(8000000 / (view.width * view.height)));
        const target = document.createElement("canvas");
        target.width = Math.ceil(view.width * ratio);
        target.height = Math.ceil(view.height * ratio);
        target.style.width = `${view.width}px`;
        target.style.height = `${view.height}px`;
        target.dataset.pdfPage = String(page);
        rendering = source.render({
          canvasContext: target.getContext("2d"), viewport: view,
          transform: [ratio, 0, 0, ratio, 0, 0],
        });
        await rendering.promise;
        if (!stopped) {
          const previousPage = displayedPage.current;
          canvas.current.replaceChildren(target);
          setLoading(false);
          if (previousPage !== page) viewport.current.scrollTop = 0;
          displayedPage.current = page;
        }
      } catch (failure) {
        if (!stopped) {
          setError(failure.name === "PasswordException"
            ? "Nhập mật khẩu tại bước mở file để xem PDF tại đây."
            : `Chưa thể hiển thị trang PDF. ${failure.message || "Bạn có thể mở trong tab mới."}`);
          setLoading(false);
        }
      }
    }
    void render();
    return () => {
      stopped = true;
      rendering?.cancel();

    };
  }, [file, session, page, zoom, width]);
  return <>{password.panel}<div className="import-pdf-viewer">
    <div className="import-pdf-page-tools">
      <label>Trang PDF <select value={Math.min(page, count || 1)} onChange={e => onPage(Number(e.target.value))}>
        {Array.from({ length: count || 1 }, (_, i) => <option key={i} value={i + 1}>{i + 1} / {count || 1}</option>)}
      </select></label>
      <label>Thu phóng <select value={zoom} onChange={e => setZoom(Number(e.target.value))}>
        <option value={1}>Vừa chiều rộng</option><option value={1.5}>150%</option><option value={2}>200%</option>
      </select></label>
    </div>
    {loading && <span role="status">Đang đọc PDF…</span>}
    {error && <p role="alert">{error}</p>}
    <div className="import-pdf-canvas-scroll" ref={viewport} tabIndex={0} onScroll={onScroll} aria-label={`Bản gốc, trang ${page}`}>
      <div ref={canvas} role="img" aria-label={`Nội dung trang ${page}`} />
    </div>
  </div></>;
}
