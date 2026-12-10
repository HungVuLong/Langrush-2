import { randomInt, randomUUID } from 'node:crypto';

import type {
  FunTitleAward,
  GradeLevel,
  Lane,
  PlayerResult,
  PlayerSessionState,
  PlayerState,
  PodiumEntry,
  QuestionAccuracy,
  QuestionDTO,
  RoomStateDTO,
  RoomStatus,
} from '@langrush/shared';

export interface RoomPlayer extends PlayerState {
  /** Current socket id; empty while the player is temporarily disconnected. */
  socketId: string;
  disconnected: boolean;
  finished: boolean;
  questionIndex: number;
  correct: number;
  wrong: number;
  wrongQuestionIds: string[];
  /** Guards against replaying the same question for extra points. */
  answeredQuestionIds: string[];
  /** Reaction time (ms) for every submitted answer, drives the "Thần tốc" badge. */
  reactionTimes: number[];
  /** Count of lane changes, drives the "Vua cua làn" badge. */
  laneSwitches: number;
  /** Epoch ms of the last cloud sent, used for the power-up cooldown. */
  cloudSentAt?: number;
}

export interface Room {
  pin: string;
  gradeLevel: GradeLevel;
  setId: string;
  /** Question set language ('en' | 'ja'), picked from the DB at creation. */
  language: string;
  /** Socket that called `create_room`; its first join becomes the host. */
  creatorSocketId: string;
  /** Stable player id of the host (survives reconnects). */
  hostId: string;
  status: RoomStatus;
  /** Keyed by stable player id, not socket id. */
  players: Map<string, RoomPlayer>;
  /** Loaded once at `start_game` so rejoin/validation never hit the DB. */
  questions: QuestionDTO[];
  matchId?: string;
  matchStartedAt?: number;
  /** Epoch ms when Fever Rush fired (last 10s of the match). */
  feverStartedAt?: number;
}

export interface CreateRoomParams {
  socketId: string;
  gradeLevel: GradeLevel;
  setId: string;
  language?: string;
}

export interface JoinRoomParams {
  socketId: string;
  pin: string;
  nickname: string;
  petId: string;
}

export interface RejoinRoomParams {
  socketId: string;
  pin: string;
  playerId: string;
  nickname?: string;
  petId?: string;
}

export interface UpdatePlayerParams {
  socketId: string;
  lane: Lane;
  progress: number;
  questionIndex?: number;
}

export interface AnswerInput {
  socketId: string;
  questionId: string;
  chosenIndex: number;
  reactionTimeMs: number;
}

export interface GameResultInput {
  socketId: string;
}

export interface SendCloudInput {
  socketId: string;
  cloudId: string;
}

export type SendCloudResult =
  | {
      ok: true;
      room: Room;
      sender: RoomPlayer;
      target: RoomPlayer;
      cloudId: string;
    }
  | { ok: false; error: string };

export type JoinRoomResult =
  | { ok: true; room: Room; playerId: string; nickname: string }
  | { ok: false; error: string };

export type RejoinRoomResult =
  | { ok: true; room: Room; player: RoomPlayer }
  | { ok: false; error: string };

export type AnswerResult =
  | {
      ok: true;
      room: Room;
      player: RoomPlayer;
      correct: boolean;
      correctIndex: 0 | 1 | 2;
      pointsAwarded: number;
    }
  | { ok: false; error: string };

export interface DetachedSession {
  pin: string;
  room: Room | null;
  player: RoomPlayer | null;
}

export interface RemovedPlayer {
  pin: string;
  room: Room | null;
}

const MAX_PLAYERS = 8;
const NICKNAME_MAX_LENGTH = 20;

const BASE_POINTS = 100;
const MAX_SPEED_BONUS = 50;
const FAST_ANSWER_MS = 3_000;
const SLOW_ANSWER_MS = 6_000;

/** Fever Rush power-up rules (Phase 8). */
export const FEVER_DURATION_MS = 10_000;
export const CLOUD_COMBO_REQUIRED = 3;
export const CLOUD_COOLDOWN_MS = 8_000;

/** Basic VN + EN profanity list (whole-word matching, diacritics kept). */
const PROFANITY_WORDS = new Set([
  'dm',
  'đm',
  'dmm',
  'đmm',
  'dcm',
  'đcm',
  'cặc',
  'lồn',
  'buồi',
  'địt',
  'đĩ',
  'fuck',
  'fucking',
  'shit',
  'bitch',
  'dick',
  'pussy',
  'cunt',
  'asshole',
  'bastard',
]);

function toSafeInt(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function toProgress(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function laneFromIndex(index: number): Lane {
  if (index <= 0) {
    return 'left';
  }

  if (index >= 2) {
    return 'right';
  }

  return 'center';
}

function maskProfanity(value: string): string {
  return value
    .split(/(\s+)/)
    .map((token) => {
      const word = token
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, '');

      if (!word || !PROFANITY_WORDS.has(word)) {
        return token;
      }

      return '*'.repeat(Math.max(3, token.length));
    })
    .join('');
}

/** Trims, collapses whitespace, strips control chars and masks profanity. */
export function sanitizeNickname(value: string): string {
  const collapsed = value
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!collapsed) {
    return '';
  }

  return maskProfanity(collapsed)
    .slice(0, NICKNAME_MAX_LENGTH)
    .trim();
}

/**
 * In-memory source of truth for active rooms (AGENTS.md §3.2).
 * Nothing here touches the database; persistence happens in the handlers.
 */
export class RoomManager {
  private readonly rooms = new Map<string, Room>();

  /** Reverse indexes so socket events can resolve their stable player. */
  private readonly socketRooms = new Map<string, string>();
  private readonly socketPlayers = new Map<string, string>();

  getRoom(pin: string): Room | undefined {
    return this.rooms.get(pin);
  }

  getRoomForSocket(socketId: string): Room | undefined {
    const pin = this.socketRooms.get(socketId);
    return pin ? this.rooms.get(pin) : undefined;
  }

  getPlayerForSocket(socketId: string): RoomPlayer | undefined {
    const pin = this.socketRooms.get(socketId);
    const playerId = this.socketPlayers.get(socketId);

    if (!pin || !playerId) {
      return undefined;
    }

    return this.rooms.get(pin)?.players.get(playerId);
  }

  getPlayer(pin: string, playerId: string): RoomPlayer | undefined {
    return this.rooms.get(pin)?.players.get(playerId);
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  createRoom({
    socketId,
    gradeLevel,
    setId,
    language,
  }: CreateRoomParams): Room {
    // A socket may only own one pending room.
    if (this.socketRooms.has(socketId)) {
      const previous = this.detachSocket(socketId);

      if (previous?.room && previous.player) {
        this.removePlayer(previous.pin, previous.player.id);
      }
    }

    const room: Room = {
      pin: this.generatePin(),
      gradeLevel,
      setId,
      language: language ?? 'en',
      creatorSocketId: socketId,
      hostId: '',
      status: 'lobby',
      players: new Map(),
      questions: [],
    };

    this.rooms.set(room.pin, room);

    return room;
  }

  joinRoom({
    socketId,
    pin,
    nickname,
    petId,
  }: JoinRoomParams): JoinRoomResult {
    const room = this.rooms.get(pin);

    if (!room) {
      return { ok: false, error: 'ROOM_NOT_FOUND' };
    }

    if (room.status !== 'lobby') {
      return { ok: false, error: 'ROOM_ALREADY_STARTED' };
    }

    const name = sanitizeNickname(nickname);

    if (name.length < 1 || name.length > NICKNAME_MAX_LENGTH) {
      return { ok: false, error: 'INVALID_NICKNAME' };
    }

    if (petId.trim().length < 1) {
      return { ok: false, error: 'INVALID_PET' };
    }

    // A socket already sitting in this room only updates its identity.
    const existingId = this.socketPlayers.get(socketId);
    const existing = existingId ? room.players.get(existingId) : undefined;

    if (existing) {
      const uniqueName = this.uniqueNickname(room, name, existing.id);
      existing.nickname = uniqueName;
      existing.petId = petId;

      return {
        ok: true,
        room,
        playerId: existing.id,
        nickname: uniqueName,
      };
    }

    if (room.players.size >= MAX_PLAYERS) {
      return { ok: false, error: 'ROOM_FULL' };
    }

    // Leave any previous room this socket was in.
    const previousPin = this.socketRooms.get(socketId);
    if (previousPin && previousPin !== pin) {
      const previous = this.detachSocket(socketId);

      if (previous?.room && previous.player) {
        this.removePlayer(previous.pin, previous.player.id);
      }
    }

    const uniqueName = this.uniqueNickname(room, name);
    const player: RoomPlayer = {
      id: randomUUID(),
      socketId,
      disconnected: false,
      nickname: uniqueName,
      petId,
      lane: 'center',
      score: 0,
      combo: 0,
      progress: 0,
      questionIndex: 0,
      finished: false,
      correct: 0,
      wrong: 0,
      wrongQuestionIds: [],
      answeredQuestionIds: [],
      reactionTimes: [],
      laneSwitches: 0,
    };

    room.players.set(player.id, player);
    this.bindSocket(socketId, pin, player.id);

    if (!room.hostId || !room.players.has(room.hostId)) {
      room.hostId = player.id;
    }

    return { ok: true, room, playerId: player.id, nickname: uniqueName };
  }

  rejoinRoom({
    socketId,
    pin,
    playerId,
    nickname,
    petId,
  }: RejoinRoomParams): RejoinRoomResult {
    const room = this.rooms.get(pin);

    if (!room) {
      return { ok: false, error: 'ROOM_NOT_FOUND' };
    }

    const player = room.players.get(playerId);

    if (!player) {
      return { ok: false, error: 'PLAYER_SESSION_NOT_FOUND' };
    }

    if (nickname !== undefined) {
      const name = sanitizeNickname(nickname);

      if (name) {
        player.nickname = this.uniqueNickname(room, name, player.id);
      }
    }

    if (petId && petId.trim().length > 0) {
      player.petId = petId;
    }

    // If this browser/socket was bound to another room, leave it first.
    const previousPin = this.socketRooms.get(socketId);
    if (previousPin && previousPin !== pin) {
      const previous = this.detachSocket(socketId);

      if (previous?.room && previous.player) {
        this.removePlayer(previous.pin, previous.player.id);
      }
    }

    // A second tab claiming the same player takes over the original socket.
    if (player.socketId && player.socketId !== socketId) {
      this.socketRooms.delete(player.socketId);
      this.socketPlayers.delete(player.socketId);
    }

    player.socketId = socketId;
    player.disconnected = false;
    this.bindSocket(socketId, pin, player.id);

    if (!room.hostId) {
      room.hostId = player.id;
    }

    return { ok: true, room, player };
  }

  startRacing(pin: string, questions: QuestionDTO[]): Room | null {
    const room = this.rooms.get(pin);

    if (!room || room.status !== 'lobby' || room.players.size === 0) {
      return null;
    }

    room.status = 'racing';
    room.questions = questions;
    room.matchStartedAt = Date.now();

    return room;
  }

  /** Called 10 seconds before the hard match timeout (Fever Rush). */
  markFever(room: Room): number {
    room.feverStartedAt = Date.now();
    return room.feverStartedAt + FEVER_DURATION_MS;
  }

  feverEndsAt(room: Room): number | undefined {
    return room.feverStartedAt
      ? room.feverStartedAt + FEVER_DURATION_MS
      : undefined;
  }

  updatePlayer({
    socketId,
    lane,
    progress,
    questionIndex,
  }: UpdatePlayerParams): { room: Room; player: RoomPlayer } | null {
    const room = this.getRoomForSocket(socketId);
    const player = this.getPlayerForSocket(socketId);

    if (!room || !player || room.status !== 'racing' || player.finished) {
      return null;
    }

    if (player.lane !== lane) {
      player.laneSwitches += 1;
    }

    player.lane = lane;
    player.progress = toProgress(progress);

    if (questionIndex !== undefined) {
      const maxIndex = Math.max(0, room.questions.length - 1);
      player.questionIndex = Math.min(
        maxIndex,
        toSafeInt(questionIndex),
      );
    }

    return { room, player };
  }

  submitAnswer({
    socketId,
    questionId,
    chosenIndex,
    reactionTimeMs,
  }: AnswerInput): AnswerResult {
    const room = this.getRoomForSocket(socketId);
    const player = this.getPlayerForSocket(socketId);

    if (!room || !player || room.status !== 'racing') {
      return { ok: false, error: 'NOT_RACING' };
    }

    if (player.finished) {
      return { ok: false, error: 'PLAYER_FINISHED' };
    }

    if (player.answeredQuestionIds.includes(questionId)) {
      return { ok: false, error: 'ALREADY_ANSWERED' };
    }

    const questionIndex = room.questions.findIndex(
      (question) => question.id === questionId,
    );
    const question = room.questions[questionIndex];

    if (!question) {
      return { ok: false, error: 'QUESTION_NOT_FOUND' };
    }

    const index = Math.min(2, Math.max(0, Math.floor(chosenIndex))) as
      | 0
      | 1
      | 2;
    const reaction = Math.min(
      30_000,
      Math.max(0, Number.isFinite(reactionTimeMs) ? reactionTimeMs : 0),
    );
    const correct = index === question.correctIndex;
    const combo = correct ? player.combo + 1 : 0;
    let pointsAwarded = 0;

    if (correct) {
      const speedRatio =
        (SLOW_ANSWER_MS - reaction) / (SLOW_ANSWER_MS - FAST_ANSWER_MS);
      const speedBonus = Math.round(
        MAX_SPEED_BONUS * Math.min(1, Math.max(0, speedRatio)),
      );
      pointsAwarded = BASE_POINTS * combo + speedBonus;
      player.correct += 1;
    } else {
      player.wrong += 1;

      if (!player.wrongQuestionIds.includes(question.id)) {
        player.wrongQuestionIds.push(question.id);
      }
    }

    player.score += pointsAwarded;
    player.combo = combo;

    const answerLane = laneFromIndex(index);

    if (player.lane !== answerLane) {
      player.laneSwitches += 1;
    }

    player.lane = answerLane;
    player.reactionTimes.push(reaction);
    player.answeredQuestionIds.push(question.id);
    player.questionIndex = Math.min(
      room.questions.length,
      questionIndex + 1,
    );
    player.progress =
      room.questions.length === 0
        ? 0
        : player.questionIndex / room.questions.length;

    return {
      ok: true,
      room,
      player,
      correct,
      correctIndex: question.correctIndex,
      pointsAwarded,
    };
  }

  recordResult({ socketId }: GameResultInput): {
    room: Room;
    allFinished: boolean;
  } | null {
    const room = this.getRoomForSocket(socketId);
    const player = this.getPlayerForSocket(socketId);

    if (!room || !player || room.status !== 'racing' || player.finished) {
      return null;
    }

    // Score/correct/wrong come from the server-side answer log only; any
    // numbers sent by the client in `game_over` are deliberately ignored.
    player.finished = true;
    player.progress = 1;

    return { room, allFinished: this.allFinished(room) };
  }

  allFinished(room: Room): boolean {
    if (room.players.size === 0) {
      return false;
    }

    return [...room.players.values()].every((player) => player.finished);
  }

  /**
   * Atomically claims the finalization of a room so only one caller persists
   * the match and broadcasts the podium.
   */
  beginFinalize(room: Room): boolean {
    if (room.status === 'finished') {
      return false;
    }

    room.status = 'finished';
    return true;
  }

  setMatchId(room: Room, matchId: string): void {
    room.matchId = matchId;
  }

  buildResults(room: Room): PlayerResult[] {
    return [...room.players.values()]
      .sort(
        (a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname),
      )
      .map((player, index) => ({
        playerId: player.id,
        nickname: player.nickname,
        petId: player.petId,
        score: player.score,
        correct: player.correct,
        wrong: player.wrong,
        rank: index + 1,
      }));
  }

  buildPodium(room: Room): PodiumEntry[] {
    return this.buildResults(room).map((result) => ({
      playerId: result.playerId,
      nickname: result.nickname,
      petId: result.petId,
      score: result.score,
      correct: result.correct,
      wrong: result.wrong,
      rank: result.rank,
    }));
  }

  /**
   * Finds the question with the lowest correct-answer ratio across the class.
   * Questions nobody answered (AFK / timeout) are ignored so the report always
   * points at a question the class actually attempted.
   */
  buildHardestQuestion(room: Room): QuestionAccuracy | undefined {
    const players = [...room.players.values()];
    let hardest: QuestionAccuracy | undefined;

    for (const question of room.questions) {
      let answerCount = 0;
      let wrongCount = 0;

      for (const player of players) {
        if (!player.answeredQuestionIds.includes(question.id)) {
          continue;
        }

        answerCount += 1;

        if (player.wrongQuestionIds.includes(question.id)) {
          wrongCount += 1;
        }
      }

      if (answerCount === 0) {
        continue;
      }

      const correctCount = answerCount - wrongCount;
      const correctRate = correctCount / answerCount;

      if (!hardest || correctRate < hardest.correctRate) {
        hardest = {
          questionId: question.id,
          promptText: question.promptText,
          correctCount,
          answerCount,
          correctRate,
        };
      }
    }

    return hardest;
  }

  /**
   * Behaviour badges for the podium (Phase 8). Ties award every player sharing
   * the best value; players who never answered are ignored.
   */
  buildFunTitles(room: Room): FunTitleAward[] {
    const players = [...room.players.values()].filter(
      (player) =>
        player.answeredQuestionIds.length > 0 ||
        player.reactionTimes.length > 0,
    );
    const awards: FunTitleAward[] = [];

    let fastest = Number.POSITIVE_INFINITY;
    let fastestIds: string[] = [];

    for (const player of players) {
      if (player.reactionTimes.length === 0) {
        continue;
      }

      const average =
        player.reactionTimes.reduce((sum, value) => sum + value, 0) /
        player.reactionTimes.length;

      if (average < fastest - 50) {
        fastest = average;
        fastestIds = [player.id];
      } else if (Number.isFinite(fastest) && Math.abs(average - fastest) <= 50) {
        fastestIds.push(player.id);
      }
    }

    if (fastestIds.length > 0 && Number.isFinite(fastest)) {
      awards.push({
        id: 'fastest',
        emoji: '⚡',
        label: 'Thần tốc',
        description: 'Phản xạ trung bình nhanh nhất',
        value: `${(fastest / 1000).toFixed(1)}s/câu`,
        playerIds: fastestIds,
      });
    }

    const perfect = players.filter(
      (player) =>
        player.wrong === 0 &&
        room.questions.length > 0 &&
        player.correct >= room.questions.length,
    );

    if (perfect.length > 0) {
      awards.push({
        id: 'perfect',
        emoji: '🎯',
        label: 'Bách phát bách trúng',
        description: 'Đúng toàn bộ câu hỏi',
        value: `${room.questions.length}/${room.questions.length}`,
        playerIds: perfect.map((player) => player.id),
      });
    }

    let mostSwitches = 0;
    let switchIds: string[] = [];

    for (const player of players) {
      if (player.laneSwitches > mostSwitches) {
        mostSwitches = player.laneSwitches;
        switchIds = [player.id];
      } else if (
        player.laneSwitches === mostSwitches &&
        mostSwitches > 0
      ) {
        switchIds.push(player.id);
      }
    }

    if (mostSwitches > 0) {
      awards.push({
        id: 'laneMaster',
        emoji: '🏎️',
        label: 'Vua cua làn',
        description: 'Đổi làn nhiều nhất',
        value: `${mostSwitches} lần`,
        playerIds: switchIds,
      });
    }

    return awards;
  }

  /**
   * Cloud Mist power-up: a combo-x3 racer can pelt the current leader with a
   * harmless cartoon cloud. Cooldown + combo are validated here, never trusted
   * from the client.
   */
  sendCloud({ socketId, cloudId }: SendCloudInput): SendCloudResult {
    const room = this.getRoomForSocket(socketId);
    const player = this.getPlayerForSocket(socketId);

    if (!room || !player || room.status !== 'racing') {
      return { ok: false, error: 'NOT_RACING' };
    }

    if (player.finished) {
      return { ok: false, error: 'PLAYER_FINISHED' };
    }

    if (player.combo < CLOUD_COMBO_REQUIRED) {
      return { ok: false, error: 'CLOUD_COMBO_TOO_LOW' };
    }

    if (
      player.cloudSentAt !== undefined &&
      Date.now() - player.cloudSentAt < CLOUD_COOLDOWN_MS
    ) {
      return { ok: false, error: 'CLOUD_COOLDOWN' };
    }

    const candidates = [...room.players.values()].filter(
      (candidate) =>
        candidate.id !== player.id &&
        !candidate.finished &&
        !candidate.disconnected &&
        candidate.socketId.length > 0,
    );

    if (candidates.length === 0) {
      return { ok: false, error: 'NO_CLOUD_TARGET' };
    }

    candidates.sort(
      (a, b) => b.score - a.score || b.progress - a.progress,
    );

    const target = candidates[0]!;
    player.cloudSentAt = Date.now();

    return { ok: true, room, sender: player, target, cloudId };
  }

  toSession(player: RoomPlayer): PlayerSessionState {
    return {
      id: player.id,
      nickname: player.nickname,
      petId: player.petId,
      lane: player.lane,
      score: player.score,
      combo: player.combo,
      progress: player.progress,
      questionIndex: player.questionIndex,
      correct: player.correct,
      wrong: player.wrong,
      wrongQuestionIds: [...player.wrongQuestionIds],
      finished: player.finished,
    };
  }

  toDTO(room: Room): RoomStateDTO {
    return {
      pin: room.pin,
      gradeLevel: room.gradeLevel,
      setId: room.setId,
      language: room.language,
      hostId: room.hostId,
      status: room.status,
      players: [...room.players.values()].map(
        (player): PlayerState => ({
          id: player.id,
          nickname: player.nickname,
          petId: player.petId,
          lane: player.lane,
          score: player.score,
          combo: player.combo,
          progress: player.progress,
        }),
      ),
    };
  }

  /** Unbind a socket but keep its player around for the reconnect grace period. */
  detachSocket(socketId: string): DetachedSession | null {
    const pin = this.socketRooms.get(socketId);
    const playerId = this.socketPlayers.get(socketId);

    if (!pin || !playerId) {
      return null;
    }

    this.socketRooms.delete(socketId);
    this.socketPlayers.delete(socketId);

    const room = this.rooms.get(pin);

    if (!room) {
      return { pin, room: null, player: null };
    }

    const player = room.players.get(playerId);

    if (player && player.socketId === socketId) {
      player.socketId = '';
      player.disconnected = true;
    }

    return { pin, room, player: player ?? null };
  }

  removePlayer(pin: string, playerId: string): RemovedPlayer | null {
    const room = this.rooms.get(pin);

    if (!room) {
      return null;
    }

    const player = room.players.get(playerId);

    if (!player) {
      return null;
    }

    if (player.socketId) {
      this.socketRooms.delete(player.socketId);
      this.socketPlayers.delete(player.socketId);
    }

    player.socketId = '';
    player.disconnected = true;
    room.players.delete(playerId);

    if (room.players.size === 0) {
      this.rooms.delete(pin);
      return { pin, room: null };
    }

    if (room.hostId === playerId || !room.players.has(room.hostId)) {
      this.transferHost(room, playerId);
    }

    return { pin, room };
  }

  /** Hands the crown to the next connected player (classroom host migration). */
  transferHost(room: Room, fromPlayerId?: string): string | null {
    const candidates = [...room.players.values()].filter(
      (player) => player.id !== fromPlayerId,
    );
    const next =
      candidates.find((player) => !player.disconnected) ?? candidates[0];

    if (!next) {
      room.hostId = '';
      return null;
    }

    room.hostId = next.id;
    return next.id;
  }

  private bindSocket(socketId: string, pin: string, playerId: string): void {
    this.socketRooms.set(socketId, pin);
    this.socketPlayers.set(socketId, playerId);
  }

  private uniqueNickname(
    room: Room,
    desired: string,
    currentPlayerId?: string,
  ): string {
    const taken = (candidate: string): boolean =>
      [...room.players.values()].some(
        (player) =>
          player.id !== currentPlayerId &&
          player.nickname.toLowerCase() === candidate.toLowerCase(),
      );

    if (!taken(desired)) {
      return desired;
    }

    for (let suffixNumber = 2; suffixNumber <= 99; suffixNumber += 1) {
      const suffix = ` (${suffixNumber})`;
      const base = desired
        .slice(0, Math.max(1, NICKNAME_MAX_LENGTH - suffix.length))
        .trimEnd();
      const candidate = `${base}${suffix}`;

      if (!taken(candidate)) {
        return candidate;
      }
    }

    return `${desired.slice(0, NICKNAME_MAX_LENGTH - 6)} (99)`;
  }

  private generatePin(): string {
    for (let attempt = 0; attempt < 10_000; attempt += 1) {
      const pin = String(randomInt(1000, 10_000));

      if (!this.rooms.has(pin)) {
        return pin;
      }
    }

    throw new Error('Could not allocate a unique 4-digit room PIN');
  }
}
