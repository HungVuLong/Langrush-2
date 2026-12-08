import { io, type Socket } from 'socket.io-client';

import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@langrush/shared';

/** Socket typed with the shared event contract (server → client, client → server). */
export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const serverUrl = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3001';

/**
 * Single shared socket for the app. Screens call `socket.connect()` on mount
 * (Phase 4) so the home page does not open a connection needlessly.
 */
export const socket: GameSocket = io(serverUrl, {
  autoConnect: false,
  transports: ['websocket'],
});
