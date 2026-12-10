import { useEffect, useRef, useState } from 'react';

import type { QuestionDTO } from '@langrush/shared';

import { laneColor } from '../game/constants';
import { getPet } from '../game/pets';
import { useGameStore } from '../store/useGameStore';

interface RaceHUDProps {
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
          <p className="text-base font-extrabold text-slate-800 sm:text-xl">
            {question?.promptText ?? 'Sẵn sàng...'}
          </p>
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

        {question?.imageUrl && (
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

      <RaceLeaderboard />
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
