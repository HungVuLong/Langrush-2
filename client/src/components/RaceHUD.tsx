import { useEffect, useRef, useState } from 'react';

import type { QuestionDTO, SendCloudResponse } from '@langrush/shared';

import { laneColor } from '../game/constants';
import {
  CLOUD_COMBO_REQUIRED,
  CLOUD_COOLDOWN_MS,
  feverSecondsLeft,
} from '../game/fever';
import { getPet } from '../game/pets';
import { emitWithAck, socket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

interface RaceHUDProps {
  /** Room PIN, required by the cloud power-up emit. */
  pin: string;
  question: QuestionDTO | null;
  questionIndex: number;
  totalQuestions: number;
  speaking: boolean;
  speechEnabled: boolean;
  speechSupported: boolean;
  voiceAvailable: boolean;
  onSpeak: () => void;
  onToggleSpeech: () => void;
  onExit: () => void;
}

/**
 * HUD chrome that only re-renders when the question or audio state changes.
 * Score, combo, progress and the live leaderboard are written straight into DOM
 * nodes from `useGameStore.subscribe`, so answering or a rival sync costs zero
 * React renders while the race is running.
 */
export function RaceHUD({
  pin,
  question,
  questionIndex,
  totalQuestions,
  speaking,
  speechEnabled,
  speechSupported,
  voiceAvailable,
  onSpeak,
  onToggleSpeech,
  onExit,
}: RaceHUDProps) {
  // Blind Audio hides the text/image, but a device without TTS still needs the
  // prompt, otherwise the question would be unanswerable.
  const blindAudio =
    question?.isAudioOnly === true && speechSupported && voiceAvailable;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-3 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="btn-toy pointer-events-auto rounded-full bg-white/90 px-3 py-2 text-sm font-extrabold text-slate-500"
          aria-label="Thoát phòng"
        >
          ✕
        </button>

        <div className="flex items-center gap-2">
          <CloudButton pin={pin} />
          <ScoreCluster />

          {speechSupported && voiceAvailable && (
            <button
              type="button"
              onClick={onToggleSpeech}
              className="btn-toy pointer-events-auto rounded-full bg-white/95 px-3 py-2 text-sm font-extrabold text-slate-600"
              aria-label={speechEnabled ? 'Tắt đọc câu hỏi' : 'Bật đọc câu hỏi'}
              title={speechEnabled ? 'Tắt đọc câu hỏi' : 'Bật đọc câu hỏi'}
            >
              {speechEnabled ? '🔊' : '🔇'}
            </button>
          )}
        </div>
      </div>

      <article
        key={question?.id ?? 'idle'}
        className="card-toy animate-pop-in pointer-events-auto mx-auto w-full max-w-2xl bg-white/95 p-3 text-center sm:p-4"
      >
        <div className="flex items-start justify-center gap-2">
          {blindAudio ? (
            <BlindAudioPrompt />
          ) : (
            <p className="text-base font-extrabold text-slate-800 sm:text-xl">
              {question?.promptText ?? 'Sẵn sàng...'}
            </p>
          )}
          {question && speechSupported && voiceAvailable && (
            <button
              type="button"
              onClick={onSpeak}
              className={`btn-toy shrink-0 rounded-full px-2.5 py-1 text-lg ${
                speaking
                  ? 'bg-sky-500 text-white'
                  : 'bg-sky-100 text-sky-600 hover:bg-sky-200'
              }`}
              aria-label="Đọc lại câu hỏi"
              title="Đọc lại câu hỏi"
            >
              {speaking ? '⏸' : '🔈'}
            </button>
          )}
        </div>

        {question?.imageUrl && !blindAudio && (
          <img
            src={question.imageUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="mx-auto mt-2 max-h-20 rounded-xl object-contain sm:max-h-24"
          />
        )}

        {question && (
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {question.options.map((option, index) => (
              <span
                key={`${option}-${index}`}
                className="chip-toy rounded-full px-3 py-1 text-xs font-bold text-white sm:text-sm"
                style={{ backgroundColor: laneColor(index) }}
              >
                {option}
              </span>
            ))}
          </div>
        )}

        <RaceProgress
          questionIndex={questionIndex}
          totalQuestions={totalQuestions}
        />

        {(!speechSupported || !voiceAvailable) && question && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-700">
            🔇 Thiết bị chưa có giọng đọc phù hợp — câu hỏi hiển thị to trên
            màn hình.
          </p>
        )}
      </article>

      <FeverBanner />
      <RaceLeaderboard />
    </div>
  );
}

/** Animated soundwave replacing the prompt for Blind Audio questions. */
function BlindAudioPrompt() {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="soundwave" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
          <span key={bar} style={{ animationDelay: `${bar * 90}ms` }} />
        ))}
      </div>
      <p className="text-sm font-black text-sky-600">
        🎧 Nghe và chọn đáp án đúng
      </p>
    </div>
  );
}

/**
 * Cloud Mist power-up: unlocked at combo x3. Sends a harmless cartoon cloud to
 * the current leader (server validates the combo and the 8s cooldown).
 */
function CloudButton({ pin }: { pin: string }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const cooldownUntil = useRef(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const sync = () => {
      const button = buttonRef.current;

      if (!button) {
        return;
      }

      const combo = useGameStore.getState().combo;
      const ready =
        combo >= CLOUD_COMBO_REQUIRED && Date.now() >= cooldownUntil.current;

      button.disabled = !ready || sending;
      button.dataset.ready = ready ? 'true' : 'false';
    };

    sync();

    const interval = window.setInterval(sync, 250);
    const unsubscribe = useGameStore.subscribe(sync);

    return () => {
      window.clearInterval(interval);
      unsubscribe();
    };
  }, [sending]);

  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(null), 2600);

    return () => window.clearTimeout(timer);
  }, [notice]);

  const send = async () => {
    if (sending) {
      return;
    }

    setSending(true);
    setNotice(null);

    try {
      const response = await emitWithAck<SendCloudResponse>((ack) => {
        socket.emit('send_cloud', { pin }, ack);
      });

      if (!response.ok) {
        setNotice(
          response.error === 'CLOUD_COMBO_TOO_LOW'
            ? 'Cần combo x3 để thả mây!'
            : response.error === 'CLOUD_COOLDOWN'
              ? 'Mây đang hồi... chờ chút nhé!'
              : 'Chưa thả mây được, thử lại nhé!',
        );
        return;
      }

      cooldownUntil.current = Date.now() + CLOUD_COOLDOWN_MS;
      setNotice(
        response.targetNickname
          ? `☁️ Đã thả mây lên ${response.targetNickname}!`
          : '☁️ Đã thả mây!',
      );
    } catch {
      setNotice('Mất kết nối, chưa thả được mây.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="pointer-events-auto relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => void send()}
        disabled
        data-ready="false"
        className="cloud-btn grid h-10 w-10 place-items-center rounded-full bg-white/95 text-lg shadow disabled:opacity-45"
        aria-label="Thả mây mù lên người dẫn đầu"
        title="Combo x3 để thả mây mù lên người dẫn đầu"
      >
        ☁️
      </button>
      {notice && (
        <span className="absolute right-0 top-12 w-max max-w-[12rem] rounded-xl bg-slate-900/90 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-lg">
          {notice}
        </span>
      )}
    </div>
  );
}

/** Last-10-seconds banner, updated through refs (no React re-renders). */
function FeverBanner() {
  const rootRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const sync = () => {
      const root = rootRef.current;
      const label = labelRef.current;

      if (!root || !label) {
        return;
      }

      const seconds = feverSecondsLeft();
      const active = seconds > 0;

      root.dataset.active = active ? 'true' : 'false';
      label.textContent = active
        ? `⚡ FEVER RUSH · ${Math.ceil(seconds)}s`
        : '';
    };

    sync();

    const interval = window.setInterval(sync, 200);
    const unsubscribe = useGameStore.subscribe(sync);

    return () => {
      window.clearInterval(interval);
      unsubscribe();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      data-active="false"
      className="fever-banner pointer-events-none mx-auto rounded-full px-4 py-1.5 text-sm font-black text-white sm:text-base"
      aria-live="polite"
    >
      <span ref={labelRef} />
    </div>
  );
}

/** Score + combo pills updated through refs, never through React state. */
function ScoreCluster() {
  const scoreRef = useRef<HTMLSpanElement>(null);
  const comboRef = useRef<HTMLSpanElement>(null);
  const comboPillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      const { score, combo } = useGameStore.getState();

      if (scoreRef.current) {
        scoreRef.current.textContent = String(score);
      }

      if (comboRef.current) {
        comboRef.current.textContent = `x${combo}`;
      }

      if (comboPillRef.current) {
        comboPillRef.current.dataset.hot = combo >= 2 ? 'true' : 'false';
      }
    };

    sync();

    return useGameStore.subscribe(sync);
  }, []);

  return (
    <>
      <div className="chip-toy rounded-full bg-white/95 px-4 py-2 text-sm font-extrabold text-amber-600 sm:text-base">
        ⭐ <span ref={scoreRef}>0</span>
      </div>
      <div
        ref={comboPillRef}
        className="combo-pill chip-toy rounded-full bg-white/95 px-4 py-2 text-sm font-extrabold text-orange-600 sm:text-base"
      >
        🔥 <span ref={comboRef}>x0</span>
      </div>
    </>
  );
}

/** Progress bar width follows the store without re-rendering the card. */
function RaceProgress({
  questionIndex,
  totalQuestions,
}: {
  questionIndex: number;
  totalQuestions: number;
}) {
  const fillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      const state = useGameStore.getState();
      const total = state.questions.length;
      const progress =
        total === 0 ? 0 : Math.min(1, state.questionIndex / total);

      if (fillRef.current) {
        fillRef.current.style.width = `${Math.round(progress * 100)}%`;
      }
    };

    sync();

    return useGameStore.subscribe(sync);
  }, []);

  return (
    <div className="mt-2 flex items-center gap-2">
      <span className="shrink-0 text-[11px] font-bold text-slate-500 sm:text-xs">
        Câu {Math.min(questionIndex + 1, totalQuestions)}/{totalQuestions}
      </span>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          ref={fillRef}
          className="h-full w-0 rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-[width] duration-300 ease-out"
        />
      </div>
    </div>
  );
}

interface RosterEntry {
  id: string;
  nickname: string;
  petId: string;
  isSelf: boolean;
}

function readRoster(): RosterEntry[] {
  const state = useGameStore.getState();

  const self: RosterEntry = {
    id: 'self',
    nickname: state.nickname || 'Bạn',
    petId: state.petId,
    isSelf: true,
  };

  const others: RosterEntry[] = (state.room?.players ?? [])
    .filter((player) => player.id !== state.playerId)
    .map((player) => ({
      id: player.id,
      nickname: player.nickname,
      petId: player.petId,
      isSelf: false,
    }));

  return [self, ...others];
}

/**
 * Rows are rendered once per roster change. Positions, bars and scores are then
 * written with refs + CSS `order`, so a sync storm only touches text/style.
 */
function RaceLeaderboard() {
  const [roster, setRoster] = useState<RosterEntry[]>(readRoster);
  const rosterRef = useRef<RosterEntry[]>(roster);
  const rootRefs = useRef(new Map<string, HTMLDivElement>());
  const rankRefs = useRef(new Map<string, HTMLSpanElement>());
  const barRefs = useRef(new Map<string, HTMLDivElement>());
  const scoreRefs = useRef(new Map<string, HTMLSpanElement>());

  rosterRef.current = roster;

  const applyRoster = () => {
    const state = useGameStore.getState();
    const total = Math.max(1, state.questions.length);
    const selfProgress = Math.min(1, state.questionIndex / total);

    const ordered = rosterRef.current.map((entry) => {
      if (entry.isSelf) {
        return { id: entry.id, progress: selfProgress, score: state.score };
      }

      const player = state.room?.players.find((item) => item.id === entry.id);
      const synced = state.opponents[entry.id];

      return {
        id: entry.id,
        progress: Math.max(player?.progress ?? 0, synced?.progress ?? 0),
        score: Math.max(player?.score ?? 0, synced?.score ?? 0),
      };
    });

    ordered.sort((a, b) => b.progress - a.progress || b.score - a.score);

    ordered.forEach((item, index) => {
      const root = rootRefs.current.get(item.id);

      if (root) {
        root.style.order = String(index);
      }

      const rank = rankRefs.current.get(item.id);

      if (rank) {
        rank.textContent = String(index + 1);
      }

      const bar = barRefs.current.get(item.id);

      if (bar) {
        bar.style.width = `${Math.max(4, Math.round(item.progress * 100))}%`;
      }

      const score = scoreRefs.current.get(item.id);

      if (score) {
        score.textContent = String(item.score);
      }
    });
  };

  useEffect(() => {
    applyRoster();

    const sync = () => {
      const next = readRoster();
      const nextKey = next.map((entry) => entry.id).join('|');
      const currentKey = rosterRef.current
        .map((entry) => entry.id)
        .join('|');

      if (nextKey !== currentKey) {
        rosterRef.current = next;
        setRoster(next);
      }

      applyRoster();
    };

    return useGameStore.subscribe(sync);
    // applyRoster only touches refs + getState, so it is safe to keep one
    // subscription for the lifetime of the race.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    applyRoster();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-1 rounded-2xl bg-white/80 p-2 shadow backdrop-blur">
      {roster.map((entry) => (
        <div
          key={entry.id}
          ref={(node) => {
            if (node) {
              rootRefs.current.set(entry.id, node);
            } else {
              rootRefs.current.delete(entry.id);
            }
          }}
          className="flex items-center gap-2 rounded-xl bg-slate-50/80 px-2 py-1"
        >
          <span
            ref={(node) => {
              if (node) {
                rankRefs.current.set(entry.id, node);
              } else {
                rankRefs.current.delete(entry.id);
              }
            }}
            className="w-5 shrink-0 text-center text-xs font-black text-slate-500"
          >
            #
          </span>
          <span className="w-5 shrink-0 text-center text-sm">
            {getPet(entry.petId).emoji}
          </span>
          <span
            className={`w-20 shrink-0 truncate text-xs font-bold sm:w-28 ${
              entry.isSelf ? 'text-sky-600' : 'text-slate-600'
            }`}
          >
            {entry.nickname}
            {entry.isSelf ? ' (bạn)' : ''}
          </span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
            <div
              ref={(node) => {
                if (node) {
                  barRefs.current.set(entry.id, node);
                } else {
                  barRefs.current.delete(entry.id);
                }
              }}
              className={`h-full w-0 rounded-full transition-[width] duration-300 ease-out ${
                entry.isSelf ? 'bg-sky-500' : 'bg-slate-400'
              }`}
            />
          </div>
          <span
            ref={(node) => {
              if (node) {
                scoreRefs.current.set(entry.id, node);
              } else {
                scoreRefs.current.delete(entry.id);
              }
            }}
            className="w-10 shrink-0 text-right text-xs font-extrabold text-amber-600"
          >
            0
          </span>
        </div>
      ))}
    </div>
  );
}
