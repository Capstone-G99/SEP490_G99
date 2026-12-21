// The modal owns this handle. OCR borrows the same document as native extraction.
export function createPdfSession(file, { onPassword, autoOcr = true, confirmOnSave = true } = {}) {
  const controller = new AbortController();
  let task,
    closed = false,
    cancel;
  const cancelled = new Promise((resolve, reject) => {
    cancel = () => reject(new DOMException('Đã hủy mở PDF', 'AbortError'));
  });
  cancelled.catch(() => {});
  return {
    file,
    autoOcr,
    confirmOnSave,
    signal: controller.signal,
    get isClosed() {
      return closed;
    },
    async open(pdfjs) {
      if (!task) {
        const data = await file.arrayBuffer();
        if (closed) {
          throw new DOMException('Phiên PDF đã đóng', 'AbortError');
        }
        task ??= pdfjs.getDocument({
          data: new Uint8Array(data),
          isEvalSupported: false,
          useSystemFonts: true,
        });
      }
      if (onPassword) {
        task.onPassword = (updatePassword, reason) => {
          if (!closed) {
            onPassword({ file, incorrect: reason === 2, submit: updatePassword });
          }
        };
      }
      if (closed) {
        throw new DOMException('Phiên PDF đã đóng', 'AbortError');
      }
      return Promise.race([task.promise, cancelled]);
    },
    dispose() {
      if (closed) {
        return;
      }
      closed = true;
      controller.abort();
      cancel();
      return task?.destroy?.();
    },
  };
}

// One lane owns its worker and canvases until its page finishes. Keep output
// in source order even when the second lane finishes first.
export async function processOcrQueue(numbers, concurrency, runLane) {
  const results = new Array(numbers.length);
  let cursor = 0;
  const count = Math.min(numbers.length, concurrency === 2 ? 2 : 1);
  const settled = await Promise.allSettled(
    Array.from({ length: count }, () =>
      runLane(() => {
        if (cursor >= numbers.length) {
          return null;
        }
        const index = cursor++;
        return {
          number: numbers[index],
          complete: (result) => {
            results[index] = result;
          },
        };
      }),
    ),
  );
  const failed = settled.find((r) => r.status === 'rejected');
  if (failed) {
    throw failed.reason;
  }
  return results;
}
