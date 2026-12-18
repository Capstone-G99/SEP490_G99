import test from 'node:test';
import assert from 'node:assert/strict';
import { createPdfSession } from './pdfOcrBatchProcessor.js';

test('password retry resumes the same document and preserves spaces', async () => {
  let resolve;
  const task = {
    promise: new Promise((done) => {
      resolve = done;
    }),
    destroy() {},
  };
  const requests = [];
  let opens = 0;
  const session = createPdfSession(
    { arrayBuffer: async () => new ArrayBuffer(0) },
    {
      onPassword: (value) => requests.push(value),
    },
  );
  const pdfjs = {
    getDocument() {
      opens++;
      return task;
    },
  };
  const pending = session.open(pdfjs);
  await Promise.resolve();
  task.onPassword((value) => {
    assert.equal(value, ' secret ');
    task.onPassword(() => resolve({ numPages: 3 }), 2);
  }, 1);
  assert.equal(requests[0].incorrect, false);
  requests[0].submit(' secret ');
  assert.equal(requests[1].incorrect, true);
  requests[1].submit('correct');
  assert.equal((await pending).numPages, 3);
  assert.equal((await session.open(pdfjs)).numPages, 3);
  assert.equal(opens, 1);
  session.dispose();
});

test('cancelling a password request rejects the waiting import', async () => {
  let destroyed = false;
  const session = createPdfSession({ arrayBuffer: async () => new ArrayBuffer(0) });
  const pending = session.open({
    getDocument: () => ({
      promise: new Promise(() => {}),
      destroy() {
        destroyed = true;
      },
    }),
  });
  await Promise.resolve();
  session.dispose();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(destroyed, true);
});
