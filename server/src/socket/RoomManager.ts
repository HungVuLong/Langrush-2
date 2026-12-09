import { randomInt } from 'node:crypto';

import type {
  GradeLevel,
  Lane,
  PodiumEntry,
  PlayerResult,
  PlayerState,
  RoomStateDTO,
  RoomStatus,
} from '@langrush/shared';

export interface RoomPlayer extends PlayerState {
  socketId: string;
  finished: boolean;
  correct: number;
  wrong: number;
  wrongQuestionIds: string[];
}

export interface Room {
  pin: string;
  gradeLevel: GradeLevel;
  setId: string;
  /** Socket id of the host (the player allowed to start the race). */
  hostId: string;
  status: RoomStatus;
  players: Map<string, RoomPlayer>;
}

export interface CreateRoomParams {
  socketId: string;
  gradeLevel: GradeLevel;
  setId: string;
}

export interface JoinRoomParams {
  socketId: string;
  pin: string;
  nickname: string;
  petId: string;
}

export interface UpdatePlayerParams {
  socketId: string;
  lane: Lane;
  score: number;
  combo: number;
  progress: number;
}

export interface GameResultInput {
  socketId: string;
  score: number;
  correct: number;
  wrong: number;
  wrongQuestionIds: string[];
}

export type JoinRoomResult =
  | { ok: true; room: Room }
  | { ok: false; error: string };

export interface RemovedPlayer {
  pin: string;
  room: Room | null;
}

const MAX_PLAYERS = 8;
const NICKNAME_MAX_LENGTH = 20;

function toSafeInt(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function toProgress(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

/**
 * In-memory source of truth for active rooms (AGENTS.md §3.2).
 * Nothing here touches the database; persistence happens in the handlers.
 */
export class RoomManager {
  private readonly rooms = new Map<string, Room>();

  /** Reverse index so socket events can find their room by socket id. */
  private readonly socketRooms = new Map<string, string>();

  getRoom(pin: string): Room | undefined {
    return this.rooms.get(pin);
  }

  getRoomForSocket(socketId: string): Room | undefined {
    const pin = this.socketRooms.get(socketId);
    return pin ? this.rooms.get(pin) : undefined;
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  createRoom({ socketId, gradeLevel, setId }: CreateRoomParams): Room {
    // A socket may only own one pending room.
    if (this.socketRooms.has(socketId)) {
      this.removePlayer(socketId);
    }

    const room: Room = {
      pin: this.generatePin(),
      gradeLevel,
      setId,
      hostId: socketId,
      status: 'lobby',
      players: new Map(),
    };

    this.rooms.set(room.pin, room);
    this.socketRooms.set(socketId, room.pin);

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

    const name = nickname.trim();

    if (name.length < 1 || name.length > NICKNAME_MAX_LENGTH) {
      return { ok: false, error: 'INVALID_NICKNAME' };
    }

    if (petId.trim().length < 1) {
      return { ok: false, error: 'INVALID_PET' };
    }

    const isAlreadyInRoom = room.players.has(socketId);

    if (!isAlreadyInRoom && room.players.size >= MAX_PLAYERS) {
      return { ok: false, error: 'ROOM_FULL' };
    }

    const nicknameTaken = [...room.players.values()].some(
      (player) =>
        player.socketId !== socketId &&
        player.nickname.toLowerCase() === name.toLowerCase(),
    );

    if (nicknameTaken) {
      return { ok: false, error: 'NICKNAME_TAKEN' };
    }

    // Leave any previous room this socket was in.
    const previousPin = this.socketRooms.get(socketId);
    if (previousPin && previousPin !== pin) {
      this.removePlayer(socketId);
    }

    const existing = room.players.get(socketId);

    if (existing) {
      existing.nickname = name;
      existing.petId = petId;
    } else {
      room.players.set(socketId, {
        id: socketId,
        socketId,
        nickname: name,
        petId,
        lane: 'center',
        score: 0,
        combo: 0,
        progress: 0,
        finished: false,
        correct: 0,
        wrong: 0,
        wrongQuestionIds: [],
      });
    }

    this.socketRooms.set(socketId, pin);

    return { ok: true, room };
  }

  startRacing(pin: string): Room | null {
    const room = this.rooms.get(pin);

    if (!room || room.status !== 'lobby' || room.players.size === 0) {
      return null;
    }

    room.status = 'racing';
    return room;
  }

  updatePlayer({
    socketId,
    lane,
    score,
    combo,
    progress,
  }: UpdatePlayerParams): { room: Room; player: RoomPlayer } | null {
    const room = this.getRoomForSocket(socketId);

    if (!room || room.status !== 'racing') {
      return null;
    }

    const player = room.players.get(socketId);

    if (!player || player.finished) {
      return null;
    }

    player.lane = lane;
    player.score = toSafeInt(score);
    player.combo = toSafeInt(combo);
    player.progress = toProgress(progress);

    return { room, player };
  }

  recordResult({
    socketId,
    score,
    correct,
    wrong,
    wrongQuestionIds,
  }: GameResultInput): { room: Room; allFinished: boolean } | null {
    const room = this.getRoomForSocket(socketId);

    if (!room || room.status !== 'racing') {
      return null;
    }

    const player = room.players.get(socketId);

    if (!player || player.finished) {
      return null;
    }

    player.finished = true;
    player.progress = 1;
    player.score = toSafeInt(score);
    player.correct = toSafeInt(correct);
    player.wrong = toSafeInt(wrong);
    player.wrongQuestionIds = wrongQuestionIds.filter(
      (id) => typeof id === 'string' && id.length > 0,
    );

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
      rank: result.rank,
    }));
  }

  toDTO(room: Room): RoomStateDTO {
    return {
      pin: room.pin,
      gradeLevel: room.gradeLevel,
      setId: room.setId,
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

  removePlayer(socketId: string): RemovedPlayer | null {
    const pin = this.socketRooms.get(socketId);

    if (!pin) {
      return null;
    }

    this.socketRooms.delete(socketId);

    const room = this.rooms.get(pin);

    if (!room) {
      return { pin, room: null };
    }

    room.players.delete(socketId);

    if (room.players.size === 0) {
      this.rooms.delete(pin);
      return { pin, room: null };
    }

    if (room.hostId === socketId) {
      const nextHost = room.players.values().next();
      if (!nextHost.done) {
        room.hostId = nextHost.value.socketId;
      }
    }

    return { pin, room };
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
