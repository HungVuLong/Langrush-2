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

/** Language a question set is written in; drives TTS voice selection. */
export type QuestionLanguage = 'en' | 'ja';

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

/** One question supplied by the teacher in the quick set builder. */
export interface QuestionInputDTO {
  promptText: string;
  /** Optional TTS override; defaults to the prompt text. */
  audioText?: string | null;
  imageUrl?: string | null;
  /** Blind-listening question: hide the prompt text/image during the race. */
  isAudioOnly?: boolean;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
}

export interface CreateQuestionSetPayload {
  title: string;
  gradeLevel: GradeLevel;
  language: QuestionLanguage;
  /** 4-digit code the teacher uses to edit this set later. */
  editCode: string;
  questions: QuestionInputDTO[];
}

export interface UpdateQuestionSetPayload
  extends Omit<CreateQuestionSetPayload, 'editCode'> {
  editCode: string;
}

export interface QuestionSetMutationResponse {
  ok: boolean;
  error?: string;
  set?: QuestionSetDTO;
}

/** Per-question accuracy aggregated across the class at `game_over`. */
export interface QuestionAccuracy {
  questionId: string;
  promptText: string;
  correctCount: number;
  answerCount: number;
  /** 0..1 */
  correctRate: number;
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
  /** Blind Audio Challenge: the HUD hides the text/image and plays TTS only. */
  isAudioOnly?: boolean;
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

/**
 * Full authoritative snapshot of a player, used to restore a race after a
 * refresh / reconnect (`rejoin_room`). Never trust the copy held by the client.
 */
export interface PlayerSessionState extends PlayerState {
  questionIndex: number;
  correct: number;
  wrong: number;
  wrongQuestionIds: string[];
  finished: boolean;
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
  /** Question set language ('en' | 'ja'), used to pick a TTS voice. */
  language: string;
  hostId: string;
  status: RoomStatus;
  players: PlayerState[];
}

export interface PodiumEntry {
  playerId: string;
  nickname: string;
  petId: string;
  score: number;
  correct: number;
  wrong: number;
  rank: number;
}

/* -------------------------------------------------------------------------- */
/*                          Phase 8 signature extras                          */
/* -------------------------------------------------------------------------- */

export type FunTitleId = 'fastest' | 'perfect' | 'laneMaster';

/**
 * Playful end-of-match badge derived from behaviour (not just score).
 * `playerIds` may hold several players when a stat is tied.
 */
export interface FunTitleAward {
  id: FunTitleId;
  label: string;
  emoji: string;
  description: string;
  /** Human-readable stat value, e.g. "1.8s" or "12 lần". */
  value: string;
  playerIds: string[];
}

/** Server-side trigger for the last-10-seconds Fever Rush finale. */
export interface FeverRushPayload {
  /** Epoch ms when the server-side finale ends (hard match timeout). */
  endsAt: number;
}

export interface SendCloudPayload {
  pin: string;
}

export interface SendCloudResponse {
  ok: boolean;
  error?: string;
  /** Nickname of the leading racer the cloud was sent to. */
  targetNickname?: string;
}

/** Harmless cartoon cloud mist dropped on the current race leader. */
export interface CloudIncomingPayload {
  cloudId: string;
  fromNickname: string;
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
  /** Stable player id, kept across reconnects and refreshes. */
  playerId?: string;
  /** Final nickname after duplicate numbering / profanity masking. */
  nickname?: string;
}

export interface RejoinRoomPayload {
  pin: string;
  playerId: string;
  nickname?: string;
  petId?: string;
}

export interface RejoinRoomResponse {
  ok: boolean;
  error?: string;
  player?: PlayerSessionState;
  room?: RoomStateDTO;
  /** Present while racing/finished so the client can rebuild the track. */
  questions?: QuestionDTO[];
  status?: RoomStatus;
  matchId?: string;
  /** Present when the room already finished, so the client can show the podium. */
  podium?: PodiumEntry[];
  /** Lowest-accuracy question, used by the teacher report card. */
  hardestQuestion?: QuestionAccuracy;
  totalQuestions?: number;
  /** Playful behaviour badges, only present once the room finished. */
  funTitles?: FunTitleAward[];
  /** Epoch ms when Fever Rush ends (`null` when it never triggered). */
  feverEndsAt?: number;
}

export interface StartGamePayload {
  pin: string;
}

export interface GameStartedPayload {
  questions: QuestionDTO[];
  /** Question set language ('en' | 'ja'). */
  language: string;
}

export interface PlayerSyncPayload {
  pin: string;
  lane: Lane;
  /** 0..1 race progress, drives the live HUD leaderboard. */
  progress: number;
  /** Question the player is currently racing towards. */
  questionIndex?: number;
}

export interface OpponentSyncPayload {
  playerId: string;
  lane: Lane;
  score: number;
  combo: number;
  /** 0..1 race progress, drives the live HUD leaderboard. */
  progress: number;
}

export interface SubmitAnswerPayload {
  pin: string;
  questionId: string;
  chosenIndex: 0 | 1 | 2;
  /** Time from question start to gate collision, used for the speed bonus. */
  reactionTimeMs: number;
}

export interface SubmitAnswerResponse {
  ok: boolean;
  error?: string;
  correct?: boolean;
  correctIndex?: 0 | 1 | 2;
  pointsAwarded?: number;
  score?: number;
  combo?: number;
  correctCount?: number;
  wrongCount?: number;
  wrongQuestionIds?: string[];
  /** Index of the next question; equals questions.length when finished. */
  questionIndex?: number;
  finished?: boolean;
}

export interface GameOverPayload {
  pin: string;
  /** Ignored by the server; kept for backwards-compatible clients. */
  score?: number;
  correct?: number;
  wrong?: number;
  wrongQuestionIds?: string[];
}

export interface GameOverBroadcastPayload {
  podium: PodiumEntry[];
  /** MatchHistory id, omitted if persistence failed. */
  matchId?: string;
  /** Lowest-accuracy question for the teacher report card. */
  hardestQuestion?: QuestionAccuracy;
  totalQuestions?: number;
  /** Behaviour badges ("Thần tốc", "Bách phát bách trúng", ...). */
  funTitles?: FunTitleAward[];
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
  rejoin_room: (
    payload: RejoinRoomPayload,
    ack: Ack<RejoinRoomResponse>,
  ) => void;
  start_game: (payload: StartGamePayload) => void;
  player_sync: (payload: PlayerSyncPayload) => void;
  submit_answer: (
    payload: SubmitAnswerPayload,
    ack: Ack<SubmitAnswerResponse>,
  ) => void;
  game_over: (payload: GameOverPayload) => void;
  send_cloud: (payload: SendCloudPayload, ack: Ack<SendCloudResponse>) => void;
}

/** Events emitted by the server and handled by the client. */
export interface ServerToClientEvents {
  room_updated: (room: RoomStateDTO) => void;
  game_started: (payload: GameStartedPayload) => void;
  opponent_sync: (payload: OpponentSyncPayload) => void;
  game_over: (payload: GameOverBroadcastPayload) => void;
  fever_rush: (payload: FeverRushPayload) => void;
  cloud_incoming: (payload: CloudIncomingPayload) => void;
}
