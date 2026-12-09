import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import type { JoinRoomResponse, PlayerState } from '@langrush/shared';

import { PetStage } from '../components/PetStage';
import { DEFAULT_PET, PETS } from '../game/pets';
import { errorMessage } from '../lib/messages';
import { normalizeNickname, randomNickname } from '../lib/nickname';
import { clearSession, loadSession, saveSession } from '../lib/session';
import { emitWithAck, ensureSocketConnected, socket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

export function LobbyPage() {
  const navigate = useNavigate();
  const { pin: pinParam } = useParams<{ pin: string }>();
  const pin = pinParam ?? '';

  const room = useGameStore((state) => state.room);
  const playerId = useGameStore((state) => state.playerId);
  const nickname = useGameStore((state) => state.nickname);
  const petId = useGameStore((state) => state.petId);
  const connection = useGameStore((state) => state.connection);
  const restoring = useGameStore((state) => state.restoring);

  const [nameDraft, setNameDraft] = useState(nickname);
  const [selectedPet, setSelectedPet] = useState(petId || DEFAULT_PET.id);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number | null>(null);
  const lastAutoJoin = useRef<string | null>(null);

  useEffect(() => {
    setNameDraft(nickname);
  }, [nickname]);

  useEffect(() => {
    if (petId) {
      setSelectedPet(petId);
    }
  }, [petId]);

  useEffect(
    () => () => {
      if (copyTimer.current !== null) {
        window.clearTimeout(copyTimer.current);
      }
    },
    [],
  );

  const join = useCallback(
    async (name: string, pet: string): Promise<boolean> => {
      const normalized = normalizeNickname(name);

      if (!normalized) {
        setJoinError(errorMessage('INVALID_NICKNAME'));
        return false;
      }

      setJoining(true);

      try {
        await ensureSocketConnected();

        const response = await emitWithAck<JoinRoomResponse>((ack) => {
          socket.emit(
            'join_room',
            { pin, nickname: normalized, petId: pet },
            ack,
          );
        });

        if (!response.ok) {
          setJoinError(errorMessage(response.error));
          return false;
        }

        const finalName = response.nickname ?? normalized;
        const finalPlayerId = response.playerId ?? null;

        useGameStore.getState().setIdentity({
          playerId: finalPlayerId,
          nickname: finalName,
          petId: pet,
        });

        if (finalPlayerId) {
          saveSession({
            pin,
            playerId: finalPlayerId,
            nickname: finalName,
            petId: pet,
          });
        }

        setJoinError(null);
        return true;
      } catch (caught) {
        setJoinError(
          errorMessage(caught instanceof Error ? caught.message : undefined),
        );
        return false;
      } finally {
        setJoining(false);
      }
    },
    [pin],
  );

  // Auto-join on entry (and re-join after a reconnect) with zero typing.
  useEffect(() => {
    if (!/^\d{4}$/.test(pin)) {
      return;
    }

    // SocketBridge is restoring this player from sessionStorage; let
    // `rejoin_room` finish so we do not create a duplicate player.
    if (restoring) {
      return;
    }

    const session = loadSession();

    if (session && session.pin === pin) {
      return;
    }

    const state = useGameStore.getState();
    const name = state.nickname || randomNickname();
    const pet = state.petId || DEFAULT_PET.id;

    if (!state.nickname || !state.petId) {
      state.setIdentity({ nickname: name, petId: pet });
    }

    // Skip the duplicate join that StrictMode/connection updates would trigger.
    const joinKey = `${pin}|${name}|${pet}|${connection}`;

    if (lastAutoJoin.current === joinKey) {
      return;
    }

    lastAutoJoin.current = joinKey;
    state.setPhase('lobby');
    void join(name, pet);
  }, [pin, connection, join, restoring]);

  const stagePlayers = useMemo<PlayerState[]>(() => {
    if (room && room.players.length > 0) {
      return room.players;
    }

    return [
      {
        id: 'preview',
        nickname: nameDraft || 'Bạn',
        petId: selectedPet,
        lane: 'center',
        score: 0,
        combo: 0,
        progress: 0,
      },
    ];
  }, [room, nameDraft, selectedPet]);

  const isHost = Boolean(room && playerId && room.hostId === playerId);

  const handleSaveName = () => {
    void join(nameDraft, selectedPet);
  };

  const handlePickPet = (pet: string) => {
    setSelectedPet(pet);
    void join(nameDraft, pet);
  };

  const handleDice = () => {
    const name = randomNickname();
    setNameDraft(name);
    void join(name, selectedPet);
  };

  const handleCopyPin = async () => {
    try {
      await navigator.clipboard.writeText(pin);
      setCopied(true);

      if (copyTimer.current !== null) {
        window.clearTimeout(copyTimer.current);
      }

      copyTimer.current = window.setTimeout(() => {
        setCopied(false);
        copyTimer.current = null;
      }, 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleStart = () => {
    if (!isHost || !room || room.players.length === 0) {
      return;
    }

    socket.emit('start_game', { pin });
  };

  const handleLeave = () => {
    clearSession();
    useGameStore.getState().reset();
    // Dropping the socket removes this player from the in-memory room.
    socket.disconnect();
    socket.connect();
    navigate('/');
  };

  if (!/^\d{4}$/.test(pin)) {
    return (
      <ErrorScreen
        message="Mã phòng không hợp lệ. Mã phòng gồm 4 chữ số."
        onHome={handleLeave}
      />
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-sky-300">
      <div className="absolute inset-0">
        <PetStage players={stagePlayers} highlightId={playerId} />
      </div>

      {/* Top bar */}
      <header className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3 sm:p-5">
        <button
          type="button"
          onClick={handleLeave}
          className="rounded-full bg-white/90 px-4 py-2 text-sm font-extrabold text-slate-500 shadow transition hover:bg-white active:scale-95"
        >
          ← Thoát
        </button>

        <div className="flex flex-col items-end gap-1">
          <button
            type="button"
            onClick={handleCopyPin}
            className="rounded-2xl bg-white/95 px-4 py-2 text-right shadow transition hover:bg-white"
            title="Sao chép mã phòng"
          >
            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Mã phòng
            </span>
            <span className="text-2xl font-black tracking-[0.25em] text-sky-600">
              {pin}
            </span>
            <span className="ml-2 text-[11px] font-bold text-slate-400">
              {copied ? '✓ Đã chép' : '📋 Chép'}
            </span>
          </button>

          <span className="rounded-full bg-slate-900/50 px-3 py-1 text-[11px] font-bold text-white">
            👥 {room?.players.length ?? 0}/8 tay đua
            {connection !== 'connected' ? ' • đang kết nối...' : ''}
          </span>
        </div>
      </header>

      {/* Bottom control sheet */}
      <section className="absolute inset-x-0 bottom-0 z-10 max-h-[58%] overflow-y-auto rounded-t-[2rem] bg-white/95 p-4 shadow-[0_-10px_30px_rgba(15,23,42,0.15)] backdrop-blur sm:p-5">
        <div className="mx-auto w-full max-w-3xl">
          {joinError && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-rose-50 px-3 py-2">
              <p className="text-xs font-bold text-rose-500">{joinError}</p>
              <button
                type="button"
                onClick={() => void join(nameDraft, selectedPet)}
                className="shrink-0 rounded-full bg-rose-500 px-3 py-1 text-xs font-extrabold text-white"
              >
                Thử lại
              </button>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="nickname"
                className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400"
              >
                Tên của bạn
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="nickname"
                  value={nameDraft}
                  onChange={(event) =>
                    setNameDraft(event.target.value.slice(0, 20))
                  }
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      handleSaveName();
                    }
                  }}
                  maxLength={20}
                  placeholder="Nhập tên..."
                  className="w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-800 outline-none transition focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={handleDice}
                  className="shrink-0 rounded-xl bg-violet-100 px-3 py-2 text-lg transition hover:bg-violet-200 active:scale-95"
                  aria-label="Tên ngẫu nhiên"
                  title="Tên ngẫu nhiên"
                >
                  🎲
                </button>
                <button
                  type="button"
                  onClick={handleSaveName}
                  disabled={joining}
                  className="shrink-0 rounded-xl bg-sky-500 px-3 py-2 text-xs font-extrabold text-white transition hover:bg-sky-400 active:scale-95 disabled:opacity-50"
                >
                  Lưu
                </button>
              </div>

              <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Linh vật
              </p>
              <div className="mt-1 grid grid-cols-3 gap-2">
                {PETS.map((pet) => {
                  const active = pet.id === selectedPet;

                  return (
                    <button
                      key={pet.id}
                      type="button"
                      onClick={() => handlePickPet(pet.id)}
                      className={`rounded-2xl border-2 px-2 py-2 text-center transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-50'
                          : 'border-slate-200 bg-white hover:border-emerald-200'
                      }`}
                      aria-pressed={active}
                    >
                      <span className="block text-2xl">{pet.emoji}</span>
                      <span className="block text-[11px] font-extrabold text-slate-600">
                        {pet.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Trong phòng
              </p>
              <ul className="mt-1 flex-1 space-y-1.5">
                {(room?.players ?? []).map((player) => (
                  <li
                    key={player.id}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 ${
                      player.id === playerId
                        ? 'bg-sky-50 ring-1 ring-sky-200'
                        : 'bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate text-sm font-bold text-slate-700">
                      <span>{PETS.find((pet) => pet.id === player.petId)?.emoji ?? '🐾'}</span>
                      <span className="truncate">{player.nickname}</span>
                      {player.id === playerId && (
                        <span className="shrink-0 rounded-full bg-sky-500 px-1.5 py-0.5 text-[9px] font-black text-white">
                          BẠN
                        </span>
                      )}
                    </span>
                    {room?.hostId === player.id && (
                      <span className="shrink-0 text-xs" title="Chủ phòng">
                        👑
                      </span>
                    )}
                  </li>
                ))}

                {(!room || room.players.length === 0) && (
                  <li className="rounded-xl bg-slate-50 px-3 py-3 text-center text-xs font-bold text-slate-400">
                    {joining ? 'Đang vào phòng...' : 'Chưa có ai trong phòng'}
                  </li>
                )}
              </ul>

              {isHost ? (
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={joining || (room?.players.length ?? 0) === 0}
                  className="mt-3 w-full rounded-2xl bg-gradient-to-b from-orange-400 to-orange-500 px-4 py-3.5 text-base font-black text-white shadow-[0_5px_0_#c2410c] transition active:translate-y-0.5 active:shadow-[0_2px_0_#c2410c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  🏁 BẮT ĐẦU ĐUA
                </button>
              ) : (
                <div className="mt-3 rounded-2xl bg-slate-100 px-4 py-3 text-center text-xs font-bold text-slate-500">
                  ⏳ Chờ chủ phòng bắt đầu...
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function ErrorScreen({
  message,
  onHome,
}: {
  message: string;
  onHome: () => void;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-gradient-to-b from-sky-300 to-emerald-200 p-6 text-center">
      <div className="rounded-3xl bg-white p-6 shadow-xl">
        <p className="text-4xl">🧭</p>
        <p className="mt-2 max-w-xs text-sm font-bold text-slate-600">{message}</p>
        <button
          type="button"
          onClick={onHome}
          className="mt-4 rounded-2xl bg-sky-500 px-6 py-2.5 text-sm font-extrabold text-white shadow transition hover:bg-sky-400"
        >
          Về trang chủ
        </button>
      </div>
    </div>
  );
}
