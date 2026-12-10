import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import type {
  CloudIncomingPayload,
  FeverRushPayload,
  GameOverBroadcastPayload,
  GameStartedPayload,
  OpponentSyncPayload,
  RejoinRoomResponse,
  RoomStateDTO,
} from '@langrush/shared';

import {
  clearSession,
  loadSession,
  saveSession,
} from '../lib/session';
import { emitWithAck, socket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

const PIN_IN_PATH = /\/(?:lobby|race|podium)\/(\d{4})/;

/**
 * Guards against duplicate `rejoin_room` emits (React StrictMode mounts the
 * bridge twice in development, and `connect` can fire again after HMR).
 */
let rejoinInFlight = false;

function currentPin(): string | null {
  const fromStore = useGameStore.getState().room?.pin;
  if (fromStore) {
    return fromStore;
  }

  return window.location.pathname.match(PIN_IN_PATH)?.[1] ?? null;
}

function pathKind(): 'lobby' | 'race' | 'podium' | 'home' {
  const path = window.location.pathname;

  if (path.startsWith('/lobby/')) {
    return 'lobby';
  }

  if (path.startsWith('/race/')) {
    return 'race';
  }

  if (path.startsWith('/podium/')) {
    return 'podium';
  }

  return 'home';
}

/**
 * Owns the shared socket connection and translates server events into store
 * updates + route transitions for the whole app. Also restores a stored
 * session after an F5 / Wi-Fi drop via `rejoin_room`.
 */
export function SocketBridge() {
  const navigate = useNavigate();

  useEffect(() => {
    const attemptRejoin = async () => {
      if (rejoinInFlight) {
        return;
      }

      const state = useGameStore.getState();
      const session = loadSession();
      const routePin = window.location.pathname.match(PIN_IN_PATH)?.[1] ?? null;
      const kind = pathKind();

      if (!session || !routePin || kind === 'home') {
        state.setRestoring(false);
        return;
      }

      if (session.pin !== routePin) {
        clearSession();
        state.setRestoring(false);
        return;
      }

      rejoinInFlight = true;
      state.setRestoring(true);

      try {
        const response = await emitWithAck<RejoinRoomResponse>((ack) => {
          socket.emit(
            'rejoin_room',
            {
              pin: session.pin,
              playerId: session.playerId,
              nickname: session.nickname,
              petId: session.petId,
            },
            ack,
          );
        });

        if (
          !response.ok ||
          !response.player ||
          !response.room ||
          !response.status
        ) {
          clearSession();
          useGameStore.getState().setRestoring(false);

          if (kind !== 'lobby') {
            useGameStore.getState().reset();
            navigate('/');
          }

          return;
        }

        useGameStore.getState().hydrateSession({
          player: response.player,
          room: response.room,
          questions: response.questions ?? [],
          status: response.status,
          podium: response.podium,
          matchId: response.matchId,
          hardestQuestion: response.hardestQuestion,
          funTitles: response.funTitles,
          feverEndsAt: response.feverEndsAt,
        });

        saveSession({
          pin: response.room.pin,
          playerId: response.player.id,
          nickname: response.player.nickname,
          petId: response.player.petId,
        });

        if (response.status === 'racing') {
          navigate(`/race/${response.room.pin}`);
        } else if (response.status === 'finished') {
          navigate(`/podium/${response.room.pin}`);
        } else {
          navigate(`/lobby/${response.room.pin}`);
        }
      } catch {
        clearSession();
        useGameStore.getState().setRestoring(false);
      } finally {
        rejoinInFlight = false;
      }
    };

    const onConnect = () => {
      const state = useGameStore.getState();
      state.setConnection('connected');
      void attemptRejoin();
    };

    const onDisconnect = () => {
      useGameStore.getState().setConnection('disconnected');
    };

    const onRoomUpdated = (room: RoomStateDTO) => {
      useGameStore.getState().setRoom(room);
    };

    const onGameStarted = ({
      questions,
      language,
    }: GameStartedPayload) => {
      const state = useGameStore.getState();
      const pin = currentPin();

      state.setQuestions(questions, language);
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

    const onGameOver = ({
      podium,
      matchId,
      hardestQuestion,
      funTitles,
    }: GameOverBroadcastPayload) => {
      const state = useGameStore.getState();
      const pin = currentPin();

      state.setPodium(podium, matchId, hardestQuestion, funTitles);
      state.clearFever();
      state.popCloud();
      state.setPhase('finished');

      if (pin) {
        navigate(`/podium/${pin}`);
      }
    };

    const onFeverRush = ({ endsAt }: FeverRushPayload) => {
      useGameStore.getState().startFever(endsAt);
    };

    const onCloudIncoming = (payload: CloudIncomingPayload) => {
      if (!payload?.cloudId) {
        return;
      }

      useGameStore.getState().receiveCloud(payload);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room_updated', onRoomUpdated);
    socket.on('game_started', onGameStarted);
    socket.on('opponent_sync', onOpponentSync);
    socket.on('game_over', onGameOver);
    socket.on('fever_rush', onFeverRush);
    socket.on('cloud_incoming', onCloudIncoming);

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
      socket.off('fever_rush', onFeverRush);
      socket.off('cloud_incoming', onCloudIncoming);
    };
  }, [navigate]);

  return null;
}
