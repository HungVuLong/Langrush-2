import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import type {
  GameOverBroadcastPayload,
  GameStartedPayload,
  OpponentSyncPayload,
  RoomStateDTO,
} from '@langrush/shared';

import { socket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

const PIN_IN_PATH = /\/(?:lobby|race|podium)\/(\d{4})/;

function currentPin(): string | null {
  const fromStore = useGameStore.getState().room?.pin;
  if (fromStore) {
    return fromStore;
  }

  return window.location.pathname.match(PIN_IN_PATH)?.[1] ?? null;
}

/**
 * Owns the shared socket connection and translates server events into store
 * updates + route transitions for the whole app.
 */
export function SocketBridge() {
  const navigate = useNavigate();

  useEffect(() => {
    const onConnect = () => {
      const state = useGameStore.getState();
      state.setConnection('connected');
      state.setIdentity({ playerId: socket.id ?? null });
    };

    const onDisconnect = () => {
      useGameStore.getState().setConnection('disconnected');
    };

    const onRoomUpdated = (room: RoomStateDTO) => {
      useGameStore.getState().setRoom(room);
    };

    const onGameStarted = ({ questions }: GameStartedPayload) => {
      const state = useGameStore.getState();
      const pin = currentPin();

      state.setQuestions(questions);
      state.startRace();

      if (pin) {
        navigate(`/race/${pin}`);
      }
    };

    const onOpponentSync = ({
      playerId,
      lane,
      score,
      combo,
      progress,
    }: OpponentSyncPayload) => {
      const state = useGameStore.getState();
      const known = state.room?.players.find(
        (player) => player.id === playerId,
      );

      state.syncOpponent({
        id: playerId,
        nickname: known?.nickname ?? 'Tay đua',
        petId: known?.petId ?? '',
        lane,
        score,
        combo,
        progress,
      });
    };

    const onGameOver = ({ podium, matchId }: GameOverBroadcastPayload) => {
      const state = useGameStore.getState();
      const pin = currentPin();

      state.setPodium(podium, matchId);
      state.setPhase('finished');

      if (pin) {
        navigate(`/podium/${pin}`);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room_updated', onRoomUpdated);
    socket.on('game_started', onGameStarted);
    socket.on('opponent_sync', onOpponentSync);
    socket.on('game_over', onGameOver);

    if (socket.connected) {
      onConnect();
    } else {
      useGameStore.getState().setConnection('connecting');
      socket.connect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room_updated', onRoomUpdated);
      socket.off('game_started', onGameStarted);
      socket.off('opponent_sync', onOpponentSync);
      socket.off('game_over', onGameOver);
    };
  }, [navigate]);

  return null;
}
