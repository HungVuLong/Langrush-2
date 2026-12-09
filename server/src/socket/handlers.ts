import type { Prisma } from '@prisma/client';
import type { Server, Socket } from 'socket.io';

import type {
  ClientToServerEvents,
  CreateRoomPayload,
  Lane,
  QuestionDTO,
  ServerToClientEvents,
} from '@langrush/shared';

import { toQuestionDTO } from '../lib/mappers';
import { prisma } from '../lib/prisma';
import type { RoomManager } from './RoomManager';

type IO = Server<ClientToServerEvents, ServerToClientEvents>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

function isLane(value: unknown): value is Lane {
  return value === 'left' || value === 'center' || value === 'right';
}

function isCreateRoomPayload(
  payload: CreateRoomPayload | undefined,
): payload is CreateRoomPayload {
  if (!payload) {
    return false;
  }

  return (
    (payload.gradeLevel === 'PRIMARY' ||
      payload.gradeLevel === 'SECONDARY') &&
    typeof payload.setId === 'string' &&
    payload.setId.trim().length > 0
  );
}

async function finalizeRoom(
  io: IO,
  rooms: RoomManager,
  pin: string,
): Promise<void> {
  const room = rooms.getRoom(pin);

  if (!room || !rooms.beginFinalize(room)) {
    return;
  }

  const results = rooms.buildResults(room);
  const podium = rooms.buildPodium(room);

  try {
    const match = await prisma.matchHistory.create({
      data: {
        roomPin: pin,
        setId: room.setId,
        playerResults: results as unknown as Prisma.InputJsonValue,
      },
    });

    io.to(pin).emit('game_over', { podium, matchId: match.id });
  } catch (error) {
    console.error('[game_over] failed to persist match history:', error);
    // Still let players reach the podium if persistence fails.
    io.to(pin).emit('game_over', { podium });
  }
}

export function registerSocketHandlers(io: IO, rooms: RoomManager): void {
  io.on('connection', (socket: GameSocket) => {
    console.log(`[socket] connected: ${socket.id}`);

    socket.on('create_room', async (payload, ack) => {
      try {
        if (!isCreateRoomPayload(payload)) {
          ack({ error: 'INVALID_CREATE_ROOM_PAYLOAD' });
          return;
        }

        const questionSet = await prisma.questionSet.findUnique({
          where: { id: payload.setId },
          select: { id: true, gradeLevel: true },
        });

        if (!questionSet || questionSet.gradeLevel !== payload.gradeLevel) {
          ack({ error: 'QUESTION_SET_NOT_FOUND' });
          return;
        }

        const room = rooms.createRoom({
          socketId: socket.id,
          gradeLevel: payload.gradeLevel,
          setId: questionSet.id,
        });

        ack({ pin: room.pin });
      } catch (error) {
        console.error('[create_room] failed:', error);
        ack({ error: 'INTERNAL_ERROR' });
      }
    });

    socket.on('join_room', (payload, ack) => {
      const pin = payload?.pin?.trim();

      if (!pin || !/^\d{4}$/.test(pin)) {
        ack({ ok: false, error: 'INVALID_PIN' });
        return;
      }

      const result = rooms.joinRoom({
        socketId: socket.id,
        pin,
        nickname: payload.nickname ?? '',
        petId: payload.petId ?? '',
      });

      if (!result.ok) {
        ack({ ok: false, error: result.error });
        return;
      }

      void socket.join(pin);
      io.to(pin).emit('room_updated', rooms.toDTO(result.room));
      ack({ ok: true });
    });

    socket.on('start_game', async (payload) => {
      const pin = payload?.pin?.trim();

      if (!pin) {
        return;
      }

      const room = rooms.getRoom(pin);

      if (!room || room.hostId !== socket.id || room.status !== 'lobby') {
        return;
      }

      try {
        const questionSet = await prisma.questionSet.findUnique({
          where: { id: room.setId },
          include: { questions: { orderBy: { id: 'asc' } } },
        });

        if (!questionSet || questionSet.questions.length === 0) {
          console.warn(`[start_game] no questions for set ${room.setId}`);
          return;
        }

        const questions = questionSet.questions
          .map(toQuestionDTO)
          .filter((question): question is QuestionDTO => question !== null);

        if (questions.length === 0) {
          console.warn(`[start_game] all questions malformed for set ${room.setId}`);
          return;
        }

        const racingRoom = rooms.startRacing(pin);

        if (!racingRoom) {
          return;
        }

        io.to(pin).emit('game_started', { questions });
      } catch (error) {
        console.error('[start_game] failed:', error);
      }
    });

    socket.on('player_sync', (payload) => {
      if (!payload || !isLane(payload.lane)) {
        return;
      }

      const updated = rooms.updatePlayer({
        socketId: socket.id,
        lane: payload.lane,
        score: payload.score,
        combo: payload.combo,
        progress: payload.progress,
      });

      if (!updated) {
        return;
      }

      // Broadcast to the rest of the room only; the sender already knows.
      socket.to(updated.room.pin).emit('opponent_sync', {
        playerId: updated.player.id,
        lane: updated.player.lane,
        score: updated.player.score,
        combo: updated.player.combo,
        progress: updated.player.progress,
      });
    });

    socket.on('game_over', (payload) => {
      if (!payload) {
        return;
      }

      const result = rooms.recordResult({
        socketId: socket.id,
        score: payload.score,
        correct: payload.correct,
        wrong: payload.wrong,
        wrongQuestionIds: Array.isArray(payload.wrongQuestionIds)
          ? payload.wrongQuestionIds
          : [],
      });

      if (!result) {
        return;
      }

      if (result.allFinished) {
        void finalizeRoom(io, rooms, result.room.pin);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[socket] disconnected: ${socket.id}`);

      const removed = rooms.removePlayer(socket.id);

      if (!removed || !removed.room) {
        return;
      }

      io.to(removed.pin).emit('room_updated', rooms.toDTO(removed.room));

      // A player leaving mid-race can unblock the last remaining finisher.
      if (
        removed.room.status === 'racing' &&
        rooms.allFinished(removed.room)
      ) {
        void finalizeRoom(io, rooms, removed.pin);
      }
    });
  });
}
