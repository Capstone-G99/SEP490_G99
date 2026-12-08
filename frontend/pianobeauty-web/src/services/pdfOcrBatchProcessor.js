// The modal owns this handle. OCR borrows the same document as native extraction.
export function createPdfSession(file) {
  let task, closed = false;
  return {
    file,
    async open(pdfjs) {
      if (!task) {
        const data = await file.arrayBuffer();
        if (closed) throw new DOMException("Phiên PDF đã đóng", "AbortError");
        task ??= pdfjs.getDocument({data:new Uint8Array(data), isEvalSupported:false, useSystemFonts:true});
      }
      if (closed) throw new DOMException("Phiên PDF đã đóng", "AbortError");
      return task.promise;
    },
    dispose() {
      if (closed) return;
      closed = true;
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
  const settled = await Promise.allSettled(Array.from({length:count}, () => runLane(() => {
    if (cursor >= numbers.length) return null;
    const index = cursor++;
    return {number:numbers[index], complete:result => { results[index] = result; }};
  })));
  const failed = settled.find(r => r.status === "rejected");
  if (failed) throw failed.reason;
  return results;
}
