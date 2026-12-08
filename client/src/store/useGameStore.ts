import { create } from 'zustand';

import type {
  Lane,
  PlayerState,
  QuestionDTO,
  RoomStateDTO,
} from '@langrush/shared';

export type GamePhase = 'home' | 'lobby' | 'racing' | 'finished';
export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

interface RaceState {
  questions: QuestionDTO[];
  questionIndex: number;
  lane: Lane;
  score: number;
  combo: number;
  opponents: Record<string, PlayerState>;
}

interface GameState extends RaceState {
  connection: ConnectionStatus;
  phase: GamePhase;
  playerId: string | null;
  nickname: string;
  petId: string;
  room: RoomStateDTO | null;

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
  addScore: (points: number) => void;
  setCombo: (combo: number) => void;
  syncOpponent: (player: PlayerState) => void;
  removeOpponent: (playerId: string) => void;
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
  opponents: {},
};

const initialGameState = {
  connection: 'disconnected' as ConnectionStatus,
  phase: 'home' as GamePhase,
  playerId: null,
  nickname: '',
  petId: '',
  room: null,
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

  addScore: (points) =>
    set((state) => ({
      score: state.score + Math.max(0, Math.round(points)),
    })),

  setCombo: (combo) => set({ combo: Math.max(0, Math.floor(combo)) }),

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

  startRace: () =>
    set((state) => ({
      phase: 'racing',
      questions: state.questions,
      questionIndex: 0,
      lane: 'center',
      score: 0,
      combo: 0,
      opponents: {},
    })),

  resetRace: () => set({ ...initialRaceState }),

  reset: () => set({ ...initialGameState, ...initialRaceState }),
}));
