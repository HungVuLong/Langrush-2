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

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'langrush-server' });
});

app.use('/api/question-sets', questionSetsRouter);

const httpServer = http.createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: '*',
  },
});

const rooms = new RoomManager();
registerSocketHandlers(io, rooms);

const port = Number(process.env.PORT ?? 3001);

httpServer.listen(port, () => {
  console.log(`LangRush server listening on http://localhost:${port}`);
});
