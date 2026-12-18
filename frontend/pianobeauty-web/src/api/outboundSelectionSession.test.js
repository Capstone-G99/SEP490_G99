import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseAfterReload, trackSelection } from './outboundSelectionSession.js';

const oldSession = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
const newSession = 'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb';

function setup(t, type) {
  const storage = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      setItem: (key, value) => storage.set(key, value),
      getItem: (key) => storage.get(key),
      removeItem: (key) => storage.delete(key),
    },
  });
  globalThis.window = new EventTarget();
  t.mock.method(performance, 'getEntriesByType', () => [{ type }]);
  t.after(() => {
    delete globalThis.window;
    delete globalThis.sessionStorage;
  });
  return storage;
}

test('reload retries the old release without clearing the new session', async (t) => {
  const storage = setup(t, 'reload');
  const release = t.mock.fn();
  trackSelection(oldSession, release);
  window.dispatchEvent(new Event('pagehide'));
  assert.deepEqual(release.mock.calls[0].arguments, [oldSession]);
  const cleanup = releaseAfterReload(release);
  const close = trackSelection(newSession, release);
  await cleanup;
  assert.deepEqual(release.mock.calls[1].arguments, [oldSession]);
  assert.deepEqual([...storage.values()], [newSession]);
  close();
  assert.equal(storage.size, 0);
});

test('a newly opened tab does not release an inherited selection', async (t) => {
  const storage = setup(t, 'navigate');
  const release = t.mock.fn();
  const close = trackSelection(oldSession, release);
  await releaseAfterReload(release);
  assert.equal(storage.size, 0);
  close();
  window.dispatchEvent(new Event('pagehide'));
  assert.equal(release.mock.callCount(), 0);
});
