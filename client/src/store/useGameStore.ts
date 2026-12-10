import { create } from 'zustand';

import type {
  CloudIncomingPayload,
  FunTitleAward,
  Lane,
  PlayerSessionState,
  PlayerState,
  PodiumEntry,
  QuestionAccuracy,
  QuestionDTO,
  RoomStateDTO,
  RoomStatus,
  SubmitAnswerResponse,
} from '@langrush/shared';

export type GamePhase = 'home' | 'lobby' | 'racing' | 'finished';
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

interface HydratePayload {
  player: PlayerSessionState;
  room: RoomStateDTO;
  questions: QuestionDTO[];
  status: RoomStatus;
  podium?: PodiumEntry[];
  matchId?: string;
  hardestQuestion?: QuestionAccuracy;
  funTitles?: FunTitleAward[];
  feverEndsAt?: number;
}

interface RaceState {
  questions: QuestionDTO[];
  questionIndex: number;
  lane: Lane;
  score: number;
  combo: number;
  correctCount: number;
  wrongCount: number;
  wrongQuestionIds: string[];
  opponents: Record<string, PlayerState>;
}

interface GameState extends RaceState {
  connection: ConnectionStatus;
  phase: GamePhase;
  /** True while a stored session is being restored after refresh/reconnect. */
  restoring: boolean;
  playerId: string | null;
  nickname: string;
  petId: string;
  room: RoomStateDTO | null;
  podium: PodiumEntry[];
  matchId: string | null;
  /** Question set language ('en' | 'ja'), drives TTS voice selection. */
  language: string;
  hardestQuestion: QuestionAccuracy | null;
  /** Playful behaviour badges awarded on `game_over`. */
  funTitles: FunTitleAward[];
  /** Epoch ms when the Fever Rush finale ends (`null` while not active). */
  feverEndsAt: number | null;
  /** Cartoon cloud mist dropped on this player, waiting to be tapped away. */
  incomingCloud: CloudIncomingPayload | null;

  setConnection: (status: ConnectionStatus) => void;
  setPhase: (phase: GamePhase) => void;
  setRestoring: (restoring: boolean) => void;
  setIdentity: (identity: {
    playerId?: string | null;
    nickname?: string;
    petId?: string;
  }) => void;
  setRoom: (room: RoomStateDTO | null) => void;
  setQuestions: (questions: QuestionDTO[], language?: string) => void;
  setQuestionIndex: (index: number) => void;
  setLane: (lane: Lane) => void;
  recordAnswer: (questionId: string, correct: boolean) => void;
  applyAnswerResult: (result: SubmitAnswerResponse) => void;
  hydrateSession: (payload: HydratePayload) => void;
  syncOpponent: (player: PlayerState) => void;
  removeOpponent: (playerId: string) => void;
  setPodium: (
    podium: PodiumEntry[],
    matchId?: string,
    hardestQuestion?: QuestionAccuracy,
    funTitles?: FunTitleAward[],
  ) => void;
  startFever: (endsAt: number) => void;
  clearFever: () => void;
  receiveCloud: (cloud: CloudIncomingPayload) => void;
  popCloud: () => void;
  startRace: () => void;
  resetRace: () => void;
  reset: () => void;
}

const initialRaceState: RaceState = {
  questions: [],
  questionIndex: 0,
  lane: 'center',
  score: 0,
  combo: 0,
  correctCount: 0,
  wrongCount: 0,
  wrongQuestionIds: [],
  opponents: {},
};

const initialGameState = {
  connection: 'disconnected' as ConnectionStatus,
  phase: 'home' as GamePhase,
  restoring: false,
  playerId: null,
  nickname: '',
  petId: '',
  room: null,
  podium: [] as PodiumEntry[],
  matchId: null,
  language: 'en',
  hardestQuestion: null as QuestionAccuracy | null,
  funTitles: [] as FunTitleAward[],
  feverEndsAt: null as number | null,
  incomingCloud: null as CloudIncomingPayload | null,
};

export const useGameStore = create<GameState>((set) => ({
  ...initialGameState,
  ...initialRaceState,

  setConnection: (connection) => set({ connection }),

  setPhase: (phase) => set({ phase }),

  setRestoring: (restoring) => set({ restoring }),

  setIdentity: (identity) =>
    set((state) => ({
      playerId:
        identity.playerId !== undefined ? identity.playerId : state.playerId,
      nickname: identity.nickname ?? state.nickname,
      petId: identity.petId ?? state.petId,
    })),

  setRoom: (room) => set({ room }),

  setQuestions: (questions, language) =>
    set((state) => ({
      questions,
      questionIndex: 0,
      language: language ?? state.language,
    })),

  setQuestionIndex: (questionIndex) => set({ questionIndex }),

  setLane: (lane) => set({ lane }),

  recordAnswer: (questionId, correct) =>
    set((state) => {
      if (correct) {
        const combo = state.combo + 1;

        return {
          combo,
          score: state.score + 100 * combo,
          correctCount: state.correctCount + 1,
        };
      }

      return {
        combo: 0,
        wrongCount: state.wrongCount + 1,
        wrongQuestionIds: state.wrongQuestionIds.includes(questionId)
          ? state.wrongQuestionIds
          : [...state.wrongQuestionIds, questionId],
      };
    }),

  applyAnswerResult: (result) =>
    set((state) => {
      if (!result.ok) {
        return state;
      }

      return {
        score: result.score ?? state.score,
        combo: result.combo ?? state.combo,
        correctCount: result.correctCount ?? state.correctCount,
        wrongCount: result.wrongCount ?? state.wrongCount,
        wrongQuestionIds: result.wrongQuestionIds ?? state.wrongQuestionIds,
        questionIndex: result.questionIndex ?? state.questionIndex,
      };
    }),

  hydrateSession: ({
    player,
    room,
    questions,
    status,
    podium,
    matchId,
    hardestQuestion,
    funTitles,
    feverEndsAt,
  }) =>
    set({
      restoring: false,
      playerId: player.id,
      nickname: player.nickname,
      petId: player.petId,
      room,
      language: room.language,
      questions: status === 'lobby' ? [] : questions,
      questionIndex:
        status === 'lobby'
          ? 0
          : Math.min(player.questionIndex, questions.length),
      lane: player.lane,
      score: player.score,
      combo: player.combo,
      correctCount: player.correct,
      wrongCount: player.wrong,
      wrongQuestionIds: player.wrongQuestionIds,
      opponents: {},
      podium: podium ?? [],
      hardestQuestion: hardestQuestion ?? null,
      funTitles: funTitles ?? [],
      feverEndsAt: feverEndsAt ?? null,
      incomingCloud: null,
      matchId: matchId ?? null,
      phase:
        status === 'finished'
          ? 'finished'
          : status === 'lobby'
            ? 'lobby'
            : player.finished
              ? 'finished'
              : 'racing',
    }),

  syncOpponent: (player) =>
    set((state) => ({
      opponents: { ...state.opponents, [player.id]: player },
    })),

  removeOpponent: (playerId) =>
    set((state) => {
      const opponents = { ...state.opponents };
      delete opponents[playerId];
      return { opponents };
    }),

  setPodium: (podium, matchId, hardestQuestion, funTitles) =>
    set({
      podium,
      matchId: matchId ?? null,
      hardestQuestion: hardestQuestion ?? null,
      funTitles: funTitles ?? [],
    }),

  startFever: (endsAt) => set({ feverEndsAt: endsAt }),

  clearFever: () => set({ feverEndsAt: null }),

  receiveCloud: (incomingCloud) => set({ incomingCloud }),

  popCloud: () => set({ incomingCloud: null }),

  startRace: () =>
    set((state) => ({
      phase: 'racing',
      questions: state.questions,
      questionIndex: 0,
      lane: 'center',
      score: 0,
      combo: 0,
      correctCount: 0,
      wrongCount: 0,
      wrongQuestionIds: [],
      opponents: {},
      podium: [],
      matchId: null,
      hardestQuestion: null,
      funTitles: [],
      feverEndsAt: null,
      incomingCloud: null,
    })),

  resetRace: () => set({ ...initialRaceState }),

  reset: () => set({ ...initialGameState, ...initialRaceState }),
}));
