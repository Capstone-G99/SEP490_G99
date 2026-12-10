import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { Server } from 'socket.io';
import { jwtVerify } from 'jose';

export function createNotificationServer({ jwtSecret, issuer, audience, publishKey, allowedOrigins }) {
  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32 || !publishKey || publishKey.length < 32 || !issuer || !audience) {
    throw new Error('Configure JWT_SECRET (32+ bytes), JWT_ISSUER, JWT_AUDIENCE and SOCKET_IO_PUBLISH_KEY (32+ characters).');
  }
  if (!allowedOrigins?.length) throw new Error('Configure SOCKET_IO_ALLOWED_ORIGINS.');
  const key = new TextEncoder().encode(jwtSecret);
  const trustedOrigin = origin => !origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin);
  const server = createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end('{"service":"pianobeauty-socketio","status":"healthy"}');
      return;
    }
    if (request.method !== 'POST' || request.url !== '/internal/notifications/changed') {
      response.writeHead(404).end();
      return;
    }
    const supplied = Buffer.from(String(request.headers['x-publish-key'] || ''));
    const expected = Buffer.from(publishKey);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      response.writeHead(401).end();
      request.resume();
      return;
    }
    // Only a change signal is broadcast. Business payloads and permissions
    // remain behind the .NET APIs; socket clients cannot publish this event.
    io.emit('notifications:changed');
    response.writeHead(204).end();
    request.resume();
  });
  const io = new Server(server, {
    cors: { origin: (origin, callback) => callback(null, trustedOrigin(origin)), methods: ['GET', 'POST'] },
    allowRequest: (request, callback) => callback(null, trustedOrigin(request.headers.origin)),
    maxHttpBufferSize: 16384,
    serveClient: false,
  });
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string' || token.length > 16384) throw new Error('Invalid token');
      const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'], issuer, audience, requiredClaims: ['exp', 'sub'] });
      if (!/^\d+$/.test(payload.sub) || Number(payload.sub) < 1) throw new Error('Invalid user');
      socket.data.userId = payload.sub;
      socket.data.expiresAt = payload.exp;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });
  io.on('connection', socket => {
    const expiry = setTimeout(() => socket.disconnect(true), Math.min(2147483647, Math.max(0, socket.data.expiresAt * 1000 - Date.now())));
    expiry.unref();
    socket.once('disconnect', () => clearTimeout(expiry));
  });
  return { io, server, close: () => new Promise(resolve => io.close(resolve)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = createNotificationServer({
    jwtSecret: process.env.JWT_SECRET,
    issuer: process.env.JWT_ISSUER,
    audience: process.env.JWT_AUDIENCE,
    publishKey: process.env.SOCKET_IO_PUBLISH_KEY,
    allowedOrigins: (process.env.SOCKET_IO_ALLOWED_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean),
  });
  // Railway injects PORT and reaches the container through its network
  // interface. Keep SOCKET_IO_* as explicit overrides for local/embedded use.
  const port = Number(process.env.SOCKET_IO_PORT || process.env.PORT || 5001);
  const host = process.env.SOCKET_IO_HOST || '0.0.0.0';
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Configure PORT or SOCKET_IO_PORT with a valid TCP port.');
  }
  app.server.listen(port, host, () => console.log(`Socket.IO notifications listening on ${host}:${port}`));
  app.server.on('error', error => { console.error(`Socket.IO startup failed: ${error.code || error.message}`); process.exitCode = 1; });
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, async () => { await app.close(); });
}
