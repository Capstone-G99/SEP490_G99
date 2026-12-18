import { io } from 'socket.io-client';

export function connectNotificationSocket({ url, path = '/socket.io', readToken, onChange }) {
  let disposed = false;
  let retry;
  const socket = io(url, {
    path,
    autoConnect: false,
    forceNew: true,
    // Read the current JWT for every handshake, including reconnects.
    auth: (callback) => callback({ token: readToken() }),
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    timeout: 10000,
  });
  const reconnect = () => {
    clearTimeout(retry);
    if (!disposed) {
      retry = setTimeout(() => {
        if (readToken()) {
          socket.connect();
        }
      }, 5000);
    }
  };
  socket.on('connect', () => {
    clearTimeout(retry);
    onChange();
  });
  socket.on('notifications:changed', onChange);
  socket.on('connect_error', () => {
    if (!socket.active) {
      reconnect();
    }
  });
  socket.on('disconnect', (reason) => {
    if (reason === 'io server disconnect') {
      reconnect();
    }
  });
  if (readToken()) {
    socket.connect();
  }
  return () => {
    disposed = true;
    clearTimeout(retry);
    socket.removeAllListeners();
    socket.disconnect();
  };
}
