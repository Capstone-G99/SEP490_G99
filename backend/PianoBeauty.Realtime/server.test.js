import test from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT } from 'jose';
import { io } from 'socket.io-client';
import { createNotificationServer } from './server.js';
import { connectNotificationSocket } from '../../frontend/pianobeauty-web/src/services/notificationSocket.js';

const settings = {
  jwtSecret: 'socket-test-jwt-secret-at-least-32-bytes',
  issuer: 'PianoBeautyTest', audience: 'PianoBeautyTest.API',
  publishKey: 'socket-test-private-publish-key-32-characters',
  allowedOrigins: ['http://localhost:5173'],
};
const tokenFor = (userId = 1, overrides = {}) => new SignJWT({ role: 'BUSINESS_OWNER' })
  .setProtectedHeader({ alg: 'HS256' }).setSubject(String(userId))
  .setIssuer(overrides.issuer || settings.issuer).setAudience(settings.audience)
  .setExpirationTime(overrides.exp ?? Math.floor(Date.now() / 1000) + 60)
  .sign(new TextEncoder().encode(settings.jwtSecret));

function waitEvent(socket, event, timeout = 2500) {
  return new Promise((resolve, reject) => {
    const listener = (...values) => { clearTimeout(timer); resolve(values); };
    const timer = setTimeout(() => { socket.off(event, listener); reject(new Error(`Timed out waiting for ${event}`)); }, timeout);
    socket.once(event, listener);
  });
}

async function fixture(t) {
  const app = createNotificationServer(settings);
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${app.server.address().port}`;
  t.after(() => app.close());
  return {
    ...app, url,
    connect(token, options = {}) {
      const socket = io(url, { auth: { token }, reconnection: false, forceNew: true, autoConnect: false, ...options });
      t.after(() => socket.disconnect());
      return socket;
    },
    publish(key = settings.publishKey) { return fetch(`${url}/internal/notifications/changed`, { method: 'POST', headers: { 'X-Publish-Key': key } }); },
  };
}

test('actual Socket.IO clients in separate sessions receive backend changes over WebSocket', async t => {
  const app = await fixture(t);
  const first = app.connect(await tokenFor(1), { transports: ['websocket'] });
  const second = app.connect(await tokenFor(7), { transports: ['websocket'] });
  const connections = [waitEvent(first, 'connect'), waitEvent(second, 'connect')];
  first.connect(); second.connect();
  await Promise.all(connections);
  assert.equal(first.io.engine.transport.name, 'websocket');
  const events = [waitEvent(first, 'notifications:changed'), waitEvent(second, 'notifications:changed')];
  assert.equal((await app.publish()).status, 204);
  const payloads = await Promise.all(events);
  assert.deepEqual(payloads, [[], []], 'No private business payload is broadcast');
});

test('Socket.IO HTTP polling fallback is also supported', async t => {
  const app = await fixture(t);
  const socket = app.connect(await tokenFor(), { transports: ['polling'] });
  const connected = waitEvent(socket, 'connect');
  socket.connect(); await connected;
  assert.equal(socket.io.engine.transport.name, 'polling');
  const changed = waitEvent(socket, 'notifications:changed');
  await app.publish(); await changed;
});

test('missing, expired and wrong-issuer JWTs are rejected', async t => {
  const app = await fixture(t);
  for (const token of [undefined, 'invalid', await tokenFor(1, { exp: 1 }), await tokenFor(1, { issuer: 'AnotherApp' })]) {
    const socket = app.connect(token, { transports: ['websocket'] });
    const rejected = waitEvent(socket, 'connect_error');
    socket.connect();
    const [error] = await rejected;
    assert.equal(error.message, 'Unauthorized');
    assert.equal(socket.connected, false);
  }
});

test('browsers cannot spoof a server publish or relay events to other browsers', async t => {
  const app = await fixture(t);
  const socket = app.connect(await tokenFor(), { transports: ['websocket'] });
  const connected = waitEvent(socket, 'connect'); socket.connect(); await connected;
  let notifications = 0;
  socket.on('notifications:changed', () => notifications++);
  assert.equal((await app.publish('incorrect')).status, 401);
  socket.emit('notifications:changed', { title: 'Spoofed' });
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(notifications, 0);
});

test('untrusted origins cannot open even a WebSocket-only connection', async t => {
  const app = await fixture(t);
  const socket = app.connect(await tokenFor(), { transports: ['websocket'], extraHeaders: { Origin: 'https://untrusted.example' } });
  const rejected = waitEvent(socket, 'connect_error'); socket.connect(); await rejected;
  assert.equal(socket.connected, false);
});

test('connected sockets are disconnected when their JWT expires', async t => {
  const app = await fixture(t);
  const socket = app.connect(await tokenFor(1, { exp: Math.floor(Date.now() / 1000) + 2 }), { transports: ['websocket'] });
  const connected = waitEvent(socket, 'connect'); socket.connect(); await connected;
  const [reason] = await waitEvent(socket, 'disconnect', 3500);
  assert.equal(reason, 'io server disconnect');
});

test('frontend subscription reconnects with the current JWT and releases sockets on cleanup', async t => {
  const app = await fixture(t);
  let token = await tokenFor(1);
  let updates = 0;
  const unsubscribe = connectNotificationSocket({ url: app.url, readToken: () => token, onChange: () => updates++ });
  t.after(unsubscribe);
  const waitUntil = async predicate => {
    const deadline = Date.now() + 3500;
    while (!predicate()) {
      if (Date.now() > deadline) throw new Error('Subscription did not update');
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  };
  await waitUntil(() => updates === 1);
  assert.equal([...app.io.sockets.sockets.values()][0].data.userId, '1');
  token = await tokenFor(7);
  [...app.io.sockets.sockets.values()][0].conn.close();
  await waitUntil(() => updates === 2);
  assert.equal([...app.io.sockets.sockets.values()][0].data.userId, '7');
  await app.publish();
  await waitUntil(() => updates === 3);
  unsubscribe();
  await waitUntil(() => app.io.sockets.sockets.size === 0);
  await app.publish();
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.equal(updates, 3);
});
