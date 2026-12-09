/**
 * Shared contracts for LangRush.
 *
 * Every Socket.io payload, API response and game entity MUST be defined here
 * first and then imported by `client` and `server` (see AGENTS.md §3.1).
 */

/* -------------------------------------------------------------------------- */
/*                                  Enums                                     */
/* -------------------------------------------------------------------------- */

export type GradeLevel = 'PRIMARY' | 'SECONDARY';

/** Logical lane of the 3-lane runner track (client maps to X: -2.5 / 0 / 2.5). */
export type Lane = 'left' | 'center' | 'right';

export type RoomStatus = 'lobby' | 'racing' | 'finished';

/* -------------------------------------------------------------------------- */
/*                                  Entities                                  */
/* -------------------------------------------------------------------------- */

export interface QuestionSetDTO {
  id: string;
  title: string;
  gradeLevel: GradeLevel;
  language: string;
}

export interface QuestionSetListResponse {
  sets: QuestionSetDTO[];
}

export interface ApiErrorResponse {
  error: string;
}

export interface QuestionDTO {
  id: string;
  setId: string;
  promptText: string;
  audioText: string | null;
  imageUrl: string | null;
  /** Exactly 3 answer options, rendered on the 3 gates. */
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
}

export interface PetDTO {
  id: string;
  name: string;
  /** Low-poly build description consumed by the R3F renderer. */
  modelConfig: Record<string, unknown>;
  unlockCost: number;
}

export interface PlayerState {
  id: string;
  nickname: string;
  petId: string;
  lane: Lane;
  score: number;
  combo: number;
  /** 0..1 race progress, used by the HUD leaderboard bar. */
  progress: number;
}

export interface PlayerResult {
  playerId: string;
  nickname: string;
  petId: string;
  score: number;
  correct: number;
  wrong: number;
  rank: number;
}

export interface MatchHistoryDTO {
  id: string;
  roomPin: string;
  setId: string;
  playerResults: PlayerResult[];
  /** ISO timestamp. */
  playedAt: string;
}

/* -------------------------------------------------------------------------- */
/*                                  Rooms                                     */
/* -------------------------------------------------------------------------- */

export interface RoomStateDTO {
  pin: string;
  gradeLevel: GradeLevel;
  setId: string;
  hostId: string;
  status: RoomStatus;
  players: PlayerState[];
}

export interface PodiumEntry {
  playerId: string;
  nickname: string;
  petId: string;
  score: number;
  rank: number;
}

/* -------------------------------------------------------------------------- */
/*                              Socket.io events                              */
/* -------------------------------------------------------------------------- */

export type Ack<T> = (response: T) => void;

export interface CreateRoomPayload {
  gradeLevel: GradeLevel;
  setId: string;
}

export interface CreateRoomResponse {
  /** Present on success. */
  pin?: string;
  error?: string;
}

export interface JoinRoomPayload {
  pin: string;
  nickname: string;
  petId: string;
}

export interface JoinRoomResponse {
  ok: boolean;
  error?: string;
}

export interface StartGamePayload {
  pin: string;
}

export interface GameStartedPayload {
  questions: QuestionDTO[];
}

export interface PlayerSyncPayload {
  pin: string;
  lane: Lane;
  score: number;
  combo: number;
  /** 0..1 race progress, drives the live HUD leaderboard. */
  progress: number;
}

export interface OpponentSyncPayload {
  playerId: string;
  lane: Lane;
  score: number;
  combo: number;
  /** 0..1 race progress, drives the live HUD leaderboard. */
  progress: number;
}

export interface GameOverPayload {
  pin: string;
  score: number;
  correct: number;
  wrong: number;
  wrongQuestionIds: string[];
}

export interface GameOverBroadcastPayload {
  podium: PodiumEntry[];
  /** MatchHistory id, omitted if persistence failed. */
  matchId?: string;
}

/** Events emitted by the client and handled by the server. */
export interface ClientToServerEvents {
  create_room: (
    payload: CreateRoomPayload,
    ack: Ack<CreateRoomResponse>,
  ) => void;
  join_room: (
    payload: JoinRoomPayload,
    ack: Ack<JoinRoomResponse>,
  ) => void;
  start_game: (payload: StartGamePayload) => void;
  player_sync: (payload: PlayerSyncPayload) => void;
  game_over: (payload: GameOverPayload) => void;
}

/** Events emitted by the server and handled by the client. */
export interface ServerToClientEvents {
  room_updated: (room: RoomStateDTO) => void;
  game_started: (payload: GameStartedPayload) => void;
  opponent_sync: (payload: OpponentSyncPayload) => void;
  game_over: (payload: GameOverBroadcastPayload) => void;
}
