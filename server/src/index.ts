import 'dotenv/config';

import http from 'node:http';

import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';

import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@langrush/shared';

import { questionSetsRouter } from './routes/questionSets';
import { registerSocketHandlers } from './socket/handlers';
import { RoomManager } from './socket/RoomManager';

const app = express();

/** `CLIENT_ORIGIN` is a comma-separated allowlist; empty means "allow all". */
function normalizeOrigin(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, '');

  if (!trimmed) {
    return '';
  }

  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function readAllowedOrigins(): string | string[] {
  const raw = process.env.CLIENT_ORIGIN?.trim();

  if (!raw || raw === '*') {
    return '*';
  }

  const origins = raw
    .split(',')
    .map(normalizeOrigin)
    .filter((origin) => origin.length > 0);

  return origins.length > 0 ? origins : '*';
}

const allowedOrigins = readAllowedOrigins();

app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'langrush-server' });
});

app.use('/api/question-sets', questionSetsRouter);

const httpServer = http.createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: allowedOrigins,
  },
});

const rooms = new RoomManager();
registerSocketHandlers(io, rooms);

const port = Number(process.env.PORT ?? 3001);

httpServer.listen(port, () => {
  console.log(`LangRush server listening on http://localhost:${port}`);
});
