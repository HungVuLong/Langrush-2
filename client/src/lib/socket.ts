import { io, type Socket } from 'socket.io-client';

import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@langrush/shared';

import { SERVER_URL } from './serverUrl';

/** Socket typed with the shared event contract (server → client, client → server). */
export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const serverUrl = SERVER_URL || 'http://localhost:3001';

/**
 * Single shared socket for the app. Auto-connect is off so the home page can
 * connect lazily when the player creates or joins a room.
 */
export const socket: GameSocket = io(serverUrl, {
  autoConnect: false,
  transports: ['websocket'],
});

export function ensureSocketConnected(timeoutMs = 8000): Promise<void> {
  if (socket.connected) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('SOCKET_CONNECT_TIMEOUT'));
    }, timeoutMs);

    const onConnect = () => {
      cleanup();
      resolve();
    };

    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      socket.off('connect', onConnect);
      socket.off('connect_error', onError);
    };

    socket.once('connect', onConnect);
    socket.once('connect_error', onError);
    socket.connect();
  });
}

/** Promise wrapper around a Socket.io acknowledgement callback. */
export function emitWithAck<T>(
  emitter: (ack: (response: T) => void) => void,
  timeoutMs = 8000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('SOCKET_ACK_TIMEOUT'));
    }, timeoutMs);

    emitter((response) => {
      window.clearTimeout(timer);
      resolve(response);
    });
  });
}
