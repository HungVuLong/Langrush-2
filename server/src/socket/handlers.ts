import { randomUUID } from 'node:crypto';

import type { Prisma } from '@prisma/client';
import type { Server, Socket } from 'socket.io';

import type {
  ClientToServerEvents,
  CreateRoomPayload,
  Lane,
  QuestionDTO,
  ServerToClientEvents,
  SubmitAnswerPayload,
} from '@langrush/shared';

import { toQuestionDTO } from '../lib/mappers';
import { prisma } from '../lib/prisma';
import {
  FEVER_DURATION_MS,
  type RoomManager,
} from './RoomManager';

type IO = Server<ClientToServerEvents, ServerToClientEvents>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

/** Reconnect grace period for a regular player (F5 / Wi-Fi hiccup). */
const DISCONNECT_GRACE_MS = 30_000;
/** Host who is alone in the lobby keeps the room alive a bit longer. */
const HOST_LONE_GRACE_MS = 60_000;
/** Hard ceiling so one AFK player cannot block the whole class. */
const MATCH_TIMEOUT_MS = 90_000;

/** Pending eviction timers keyed by stable player id. */
const disconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();
/** Hard match timeouts keyed by room PIN. */
const matchTimers = new Map<string, ReturnType<typeof setTimeout>>();
/** Fever Rush finale timers keyed by room PIN. */
const feverTimers = new Map<string, ReturnType<typeof setTimeout>>();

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

function clearDisconnectTimer(playerId: string): void {
  const timer = disconnectTimers.get(playerId);

  if (timer) {
    clearTimeout(timer);
    disconnectTimers.delete(playerId);
  }
}

function clearMatchTimer(pin: string): void {
  const timer = matchTimers.get(pin);

  if (timer) {
    clearTimeout(timer);
    matchTimers.delete(pin);
  }
}

function clearFeverTimer(pin: string): void {
  const timer = feverTimers.get(pin);

  if (timer) {
    clearTimeout(timer);
    feverTimers.delete(pin);
  }
}

async function finalizeRoom(
  io: IO,
  rooms: RoomManager,
  pin: string,
): Promise<void> {
  clearMatchTimer(pin);
  clearFeverTimer(pin);

  const room = rooms.getRoom(pin);

  if (!room || !rooms.beginFinalize(room)) {
    return;
  }

  const results = rooms.buildResults(room);
  const podium = rooms.buildPodium(room);
  const hardestQuestion = rooms.buildHardestQuestion(room);
  const funTitles = rooms.buildFunTitles(room);
  const totalQuestions = room.questions.length;

  try {
    const match = await prisma.matchHistory.create({
      data: {
        roomPin: pin,
        setId: room.setId,
        playerResults: results as unknown as Prisma.InputJsonValue,
      },
    });

    rooms.setMatchId(room, match.id);
    io.to(pin).emit('game_over', {
      podium,
      matchId: match.id,
      hardestQuestion,
      totalQuestions,
      funTitles,
    });
  } catch (error) {
    console.error('[game_over] failed to persist match history:', error);
    // Still let players reach the podium if persistence fails.
    io.to(pin).emit('game_over', {
      podium,
      hardestQuestion,
      totalQuestions,
      funTitles,
    });
  }
}

/**
 * Phase 8 Fever Rush: 10 seconds before the hard match timeout, broadcast the
 * finale so clients can switch to the sunset sky + 1.3x speed.
 */
function scheduleFever(
  io: IO,
  rooms: RoomManager,
  pin: string,
): void {
  clearFeverTimer(pin);

  const timer = setTimeout(() => {
    feverTimers.delete(pin);
    const room = rooms.getRoom(pin);

    if (!room || room.status !== 'racing') {
      return;
    }

    const endsAt = rooms.markFever(room);
    io.to(pin).emit('fever_rush', { endsAt });
  }, Math.max(0, MATCH_TIMEOUT_MS - FEVER_DURATION_MS));

  feverTimers.set(pin, timer);
}

function scheduleMatchTimeout(
  io: IO,
  rooms: RoomManager,
  pin: string,
): void {
  clearMatchTimer(pin);

  const timer = setTimeout(() => {
    matchTimers.delete(pin);
    console.warn(`[match_timeout] forcing game over for room ${pin}`);
    void finalizeRoom(io, rooms, pin);
  }, MATCH_TIMEOUT_MS);

  matchTimers.set(pin, timer);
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
          select: { id: true, gradeLevel: true, language: true },
        });

        if (!questionSet || questionSet.gradeLevel !== payload.gradeLevel) {
          ack({ error: 'QUESTION_SET_NOT_FOUND' });
          return;
        }

        const room = rooms.createRoom({
          socketId: socket.id,
          gradeLevel: payload.gradeLevel,
          setId: questionSet.id,
          language: questionSet.language,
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
      ack({ ok: true, playerId: result.playerId, nickname: result.nickname });
    });

    socket.on('rejoin_room', (payload, ack) => {
      const pin = payload?.pin?.trim();
      const playerId = payload?.playerId?.trim();

      if (
        !pin ||
        !/^\d{4}$/.test(pin) ||
        !playerId ||
        playerId.length > 128
      ) {
        ack({ ok: false, error: 'INVALID_REJOIN_PAYLOAD' });
        return;
      }

      const result = rooms.rejoinRoom({
        socketId: socket.id,
        pin,
        playerId,
        nickname:
          typeof payload.nickname === 'string'
            ? payload.nickname
            : undefined,
        petId:
          typeof payload.petId === 'string' ? payload.petId : undefined,
      });

      if (!result.ok) {
        ack({ ok: false, error: result.error });
        return;
      }

      clearDisconnectTimer(playerId);
      void socket.join(pin);
      io.to(pin).emit('room_updated', rooms.toDTO(result.room));

      ack({
        ok: true,
        player: rooms.toSession(result.player),
        room: rooms.toDTO(result.room),
        questions: result.room.questions,
        status: result.room.status,
        matchId: result.room.matchId,
        podium:
          result.room.status === 'finished'
            ? rooms.buildPodium(result.room)
            : undefined,
        hardestQuestion:
          result.room.status === 'finished'
            ? rooms.buildHardestQuestion(result.room)
            : undefined,
        totalQuestions:
          result.room.status === 'finished'
            ? result.room.questions.length
            : undefined,
        funTitles:
          result.room.status === 'finished'
            ? rooms.buildFunTitles(result.room)
            : undefined,
        feverEndsAt: rooms.feverEndsAt(result.room),
      });
    });

    socket.on('start_game', async (payload) => {
      const pin = payload?.pin?.trim();

      if (!pin) {
        return;
      }

      const room = rooms.getRoom(pin);
      const player = rooms.getPlayerForSocket(socket.id);

      if (
        !room ||
        !player ||
        room.hostId !== player.id ||
        room.status !== 'lobby'
      ) {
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

        const racingRoom = rooms.startRacing(pin, questions);

        if (!racingRoom) {
          return;
        }

        scheduleMatchTimeout(io, rooms, pin);
        scheduleFever(io, rooms, pin);
        io.to(pin).emit('game_started', {
          questions,
          language: racingRoom.language,
        });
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
        progress: payload.progress,
        questionIndex: payload.questionIndex,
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

    socket.on('submit_answer', (payload, ack) => {
      if (!isSubmitAnswerPayload(payload)) {
        ack({ ok: false, error: 'INVALID_ANSWER_PAYLOAD' });
        return;
      }

      const result = rooms.submitAnswer({
        socketId: socket.id,
        questionId: payload.questionId,
        chosenIndex: payload.chosenIndex,
        reactionTimeMs: payload.reactionTimeMs,
      });

      if (!result.ok) {
        ack({ ok: false, error: result.error });
        return;
      }

      socket.to(result.room.pin).emit('opponent_sync', {
        playerId: result.player.id,
        lane: result.player.lane,
        score: result.player.score,
        combo: result.player.combo,
        progress: result.player.progress,
      });

      ack({
        ok: true,
        correct: result.correct,
        correctIndex: result.correctIndex,
        pointsAwarded: result.pointsAwarded,
        score: result.player.score,
        combo: result.player.combo,
        correctCount: result.player.correct,
        wrongCount: result.player.wrong,
        wrongQuestionIds: [...result.player.wrongQuestionIds],
        questionIndex: result.player.questionIndex,
        finished: result.player.questionIndex >= result.room.questions.length,
      });
    });

    socket.on('send_cloud', (payload, ack) => {
      const pin = typeof payload?.pin === 'string' ? payload.pin.trim() : '';

      if (!pin) {
        ack({ ok: false, error: 'INVALID_CLOUD_PAYLOAD' });
        return;
      }

      const result = rooms.sendCloud({
        socketId: socket.id,
        cloudId: randomUUID(),
      });

      if (!result.ok) {
        ack({ ok: false, error: result.error });
        return;
      }

      if (result.room.pin !== pin) {
        ack({ ok: false, error: 'ROOM_MISMATCH' });
        return;
      }

      io.to(result.target.socketId).emit('cloud_incoming', {
        cloudId: result.cloudId,
        fromNickname: result.sender.nickname,
      });

      ack({ ok: true, targetNickname: result.target.nickname });
    });

    socket.on('game_over', () => {
      const result = rooms.recordResult({ socketId: socket.id });

      if (!result) {
        return;
      }

      if (result.allFinished) {
        void finalizeRoom(io, rooms, result.room.pin);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[socket] disconnected: ${socket.id}`);

      const detached = rooms.detachSocket(socket.id);

      if (!detached?.room || !detached.player) {
        return;
      }

      const { pin, room, player } = detached;
      let graceMs = DISCONNECT_GRACE_MS;

      // Classroom host migration: hand the crown to a connected player right
      // away so the lesson is never blocked by one flaky tablet.
      if (room.status === 'lobby' && room.hostId === player.id) {
        const nextHost = rooms.transferHost(room, player.id);

        if (nextHost) {
          io.to(pin).emit('room_updated', rooms.toDTO(room));
        } else {
          graceMs = HOST_LONE_GRACE_MS;
        }
      }

      clearDisconnectTimer(player.id);
      const timer = setTimeout(() => {
        disconnectTimers.delete(player.id);

        const removed = rooms.removePlayer(pin, player.id);

        if (!removed || !removed.room) {
          clearMatchTimer(pin);
          clearFeverTimer(pin);
          return;
        }

        io.to(pin).emit('room_updated', rooms.toDTO(removed.room));

        // A player leaving mid-race can unblock the last remaining finisher.
        if (
          removed.room.status === 'racing' &&
          rooms.allFinished(removed.room)
        ) {
          void finalizeRoom(io, rooms, pin);
        }
      }, graceMs);

      disconnectTimers.set(player.id, timer);
    });
  });
}

function isSubmitAnswerPayload(
  payload: SubmitAnswerPayload | undefined,
): payload is SubmitAnswerPayload {
  if (!payload) {
    return false;
  }

  return (
    typeof payload.questionId === 'string' &&
    payload.questionId.trim().length > 0 &&
    (payload.chosenIndex === 0 ||
      payload.chosenIndex === 1 ||
      payload.chosenIndex === 2) &&
    typeof payload.reactionTimeMs === 'number' &&
    Number.isFinite(payload.reactionTimeMs)
  );
}
