import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import usePdfPassword from './usePdfPassword.jsx';

export function useImportPdfDocument(file, session, enabled) {
  const password = usePdfPassword('import-comparison');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!enabled || !file) {
      return;
    }
    let stopped = false;
    async function open() {
      try {
        const [pdfjs, { default: worker }] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ]);
        if (stopped) {
          return;
        }
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        const localSession = () =>
          password.session.current?.file === file && !password.session.current.isClosed
            ? password.session.current
            : password.create(file, { autoOcr: false, confirmOnSave: false });
        const current = session?.file === file && !session.isClosed ? session : localSession();
        let pdfDocument;
        try {
          pdfDocument = await current.open(pdfjs);
        } catch (error) {
          if (current !== session || !session.isClosed || stopped) {
            throw error;
          }
          pdfDocument = await localSession().open(pdfjs);
        }
        if (!stopped) {
          setResult({ file, pdfDocument });
        }
      } catch (error) {
        if (!stopped) {
          setResult({ file, error: `Không thể hiển thị bản gốc. ${error.message || ''}` });
        }
      }
    }
    void open();
    return () => {
      stopped = true;
    };
  }, [enabled, file, session]);

  return { ...(result?.file === file ? result : null), passwordPanel: password.panel };
}

export function ImportPdfPage({ pdfDocument, number, children }) {
  const group = useRef(null);
  const [nearby, setNearby] = useState(false);
  const [rendered, setRendered] = useState(null);

  useEffect(() => {
    const pane = group.current.closest('.import-extracted-pane');
    const root = pane && /auto|scroll/.test(getComputedStyle(pane).overflowY) ? pane : null;
    const observer = new IntersectionObserver(([entry]) => setNearby(entry.isIntersecting), {
      root,
      rootMargin: '700px',
    });
    observer.observe(group.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setRendered(null);
    if (!pdfDocument || !nearby) {
      return;
    }
    let stopped = false;
    let rendering;
    let canvas;
    async function render() {
      try {
        const page = await pdfDocument.getPage(number);
        if (stopped) {
          return;
        }
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(
          1600 / base.width,
          Math.sqrt(4_000_000 / (base.width * base.height)),
        );
        const viewport = page.getViewport({ scale });
        canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        rendering = page.render({ canvas, viewport });
        await rendering.promise;
        if (!stopped) {
          setRendered({ pdfDocument, canvas });
        }
      } catch {
        if (!stopped) {
          setRendered({ pdfDocument, error: `Không thể hiển thị trang ${number}.` });
        }
      }
    }
    void render();
    return () => {
      stopped = true;
      rendering?.cancel();
      if (canvas) {
        canvas.width = canvas.height = 0;
      }
    };
  }, [pdfDocument, number, nearby]);

  return (
    <tbody
      ref={group}
      role="rowgroup"
      data-comparison-page={number}
    >
      {children(nearby && rendered?.pdfDocument === pdfDocument ? rendered : null)}
    </tbody>
  );
}

export function ImportPdfBand({ raster, aspect = 0.707, band, label }) {
  const target = useRef(null);
  const { start, end, center } = band;
  const fraction = end - start;
  const difference = center == null ? 0 : ((end + start - 2 * center) / aspect) * 100;

  useLayoutEffect(() => {
    const output = target.current;
    const source = raster?.canvas;
    if (!output || !source?.width) {
      return;
    }
    const cropHeight = source.height * fraction;
    output.width = source.width;
    output.height = Math.max(1, Math.round(cropHeight));
    output
      .getContext('2d')
      .drawImage(
        source,
        0,
        source.height * start,
        source.width,
        cropHeight,
        0,
        0,
        output.width,
        output.height,
      );
  }, [raster, start, fraction]);

  return (
    <div
      className="import-source-band"
      style={{
        paddingBlockStart: `${Math.max(0, difference)}%`,
        paddingBlockEnd: `${Math.max(0, -difference)}%`,
      }}
    >
      <div
        className="import-source-clip"
        style={{ aspectRatio: aspect / fraction }}
      >
        {raster?.canvas && (
          <canvas
            ref={target}
            role="img"
            aria-label={label}
          />
        )}
      </div>
    </div>
  );
}
