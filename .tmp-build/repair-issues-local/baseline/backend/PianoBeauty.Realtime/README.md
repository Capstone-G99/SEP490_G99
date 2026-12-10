# Socket.IO notifications

The React app uses `socket.io-client`. The official Socket.IO server runs on
Node.js, alongside the .NET API. API changes enter a bounded in-process queue;
the relay posts a change signal to Node, which emits `notifications:changed` to
authenticated clients. Clients reload through the existing authorized APIs.
Popup notifications and the unread badge then update without a page reload.

Socket.IO handles delivery. Browser localStorage remains a cache of notification
history and read flags; it is not the transport between browsers. Read flags are
not currently synchronized between separate browsers. There is no SSE endpoint.

## Active source files

These files are complementary parts of the current implementation:

| File | Responsibility |
| --- | --- |
| `frontend/pianobeauty-web/src/services/notificationRealtime.js` | Frontend URL/path configuration and session wiring |
| `frontend/pianobeauty-web/src/services/notificationSocket.js` | Socket.IO connection, JWT handshake, reconnect and cleanup |
| `frontend/pianobeauty-web/src/services/notificationService.js` | Shared notification cache, read state, business event helpers and tab synchronization |
| `frontend/pianobeauty-web/src/services/notificationRules.js` | Recipient filtering, deduplication and time labels |
| `frontend/pianobeauty-web/src/components/header/NotificationCenter.jsx` | Inbox, unread filter and popup notifications |
| `frontend/pianobeauty-web/src/components/header/NotificationCenter.css` | Styles for the current notification UI |
| `backend/PianoBeauty.API/Services/NotificationChangeFeed.cs` | Internal bounded queue for backend changes |
| `backend/PianoBeauty.API/Services/NotificationSocketRelay.cs` | Starts Node in Development and forwards queued changes |
| `backend/PianoBeauty.Realtime/server.js` | Authenticated Socket.IO server |

The handover/repair notification rules and their tests remain in use by the
corresponding business screens. Generated test binaries and preview files under
`tmp/notification-*` and `tmp/socketio-*` are not application source or runtime
configuration.

## Local development

Requires Node.js 22 or newer. From the repository root, install dependencies once:

```powershell
npm ci --prefix backend/PianoBeauty.Realtime
npm ci --prefix frontend/pianobeauty-web
dotnet run --project backend/PianoBeauty.API
```

In Development, the API automatically starts a hidden Node process on
`127.0.0.1:5001`, passes its configured JWT settings through environment variables,
and generates a private publish key. It restarts the process after failure and
stops it when the API shuts down. No JWT secrets belong in the frontend.

The default allowed browser origins are localhost:5173, 127.0.0.1:5173,
localhost:5174, 127.0.0.1:5174 and localhost:3000. To use another origin, set
`Realtime__AllowedOrigins` to a comma-separated list before starting the API.
The frontend defaults to the API hostname on port 5001. To override:

```dotenv
VITE_SOCKET_IO_URL=http://localhost:5001
VITE_SOCKET_IO_PATH=/socket.io
```

## Hosted deployment

Run Node as a separate supervised service (`npm start` in this directory) and set:

| Node environment | Value |
| --- | --- |
| `JWT_SECRET` | Same secret as API `Jwt:Secret` |
| `JWT_ISSUER` | Same as API `Jwt:Issuer` |
| `JWT_AUDIENCE` | Same as API `Jwt:Audience` |
| `SOCKET_IO_PUBLISH_KEY` | Private random key, at least 32 characters |
| `SOCKET_IO_ALLOWED_ORIGINS` | Comma-separated frontend origins |
| `SOCKET_IO_HOST` | Defaults to `127.0.0.1` |
| `SOCKET_IO_PORT` | Defaults to `5001` |

Configure API `Realtime__AutoStart=false`, `Realtime__ServerUrl` with the internal
Node address, and `Realtime__PublishKey` with the same publish key. Alternatively,
`Realtime__ServerDirectory` sets an explicit directory for API-managed Node.

Proxy `/socket.io/` to Node with HTTP polling and WebSocket upgrade support.
Set frontend `VITE_SOCKET_IO_URL` to that public HTTPS origin. Keep
`/internal/notifications/changed` private; only the API relay calls it.
The default relay is designed for one API/Socket.IO instance. Multiple Socket.IO
instances require a shared adapter and shared delivery infrastructure.

## Validation

```powershell
npm test --prefix backend/PianoBeauty.Realtime
```

Tests use real Socket.IO clients over WebSocket and polling, checking JWT expiry,
unauthorized origins, protected publishing and delivery to separate sessions.

Reference: [Socket.IO authentication middleware](https://socket.io/docs/v4/middlewares/).
