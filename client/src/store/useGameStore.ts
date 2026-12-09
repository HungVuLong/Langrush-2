import { create } from 'zustand';

import type { Lane, PlayerState, PodiumEntry, QuestionDTO, RoomStateDTO } from '@langrush/shared';

export type GamePhase = 'home' | 'lobby' | 'racing' | 'finished';
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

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
  playerId: string | null;
  nickname: string;
  petId: string;
  room: RoomStateDTO | null;
  podium: PodiumEntry[];
  matchId: string | null;

  setConnection: (status: ConnectionStatus) => void;
  setPhase: (phase: GamePhase) => void;
  setIdentity: (identity: {
    playerId?: string | null;
    nickname?: string;
    petId?: string;
  }) => void;
  setRoom: (room: RoomStateDTO | null) => void;
  setQuestions: (questions: QuestionDTO[]) => void;
  setQuestionIndex: (index: number) => void;
  setLane: (lane: Lane) => void;
  recordAnswer: (questionId: string, correct: boolean) => void;
  syncOpponent: (player: PlayerState) => void;
  removeOpponent: (playerId: string) => void;
  setPodium: (podium: PodiumEntry[], matchId?: string) => void;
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
  playerId: null,
  nickname: '',
  petId: '',
  room: null,
  podium: [] as PodiumEntry[],
  matchId: null,
};

export const useGameStore = create<GameState>((set) => ({
  ...initialGameState,
  ...initialRaceState,

  setConnection: (connection) => set({ connection }),

  setPhase: (phase) => set({ phase }),

  setIdentity: (identity) =>
    set((state) => ({
      playerId:
        identity.playerId !== undefined ? identity.playerId : state.playerId,
      nickname: identity.nickname ?? state.nickname,
      petId: identity.petId ?? state.petId,
    })),

  setRoom: (room) => set({ room }),

  setQuestions: (questions) => set({ questions, questionIndex: 0 }),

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

  setPodium: (podium, matchId) =>
    set({ podium, matchId: matchId ?? null }),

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
    })),

  resetRace: () => set({ ...initialRaceState }),

  reset: () => set({ ...initialGameState, ...initialRaceState }),
}));
