import type { QuestionDTO } from '@langrush/shared';

import { laneColor } from '../game/constants';
import { getPet } from '../game/pets';

export interface LeaderboardEntry {
  id: string;
  nickname: string;
  petId: string;
  score: number;
  /** 0..1 */
  progress: number;
  isSelf: boolean;
}

interface RaceHUDProps {
  question: QuestionDTO | null;
  questionIndex: number;
  totalQuestions: number;
  progress: number;
  score: number;
  combo: number;
  leaderboard: LeaderboardEntry[];
  speaking: boolean;
  speechEnabled: boolean;
  speechSupported: boolean;
  voiceAvailable: boolean;
  onSpeak: () => void;
  onToggleSpeech: () => void;
  onExit: () => void;
}

export function RaceHUD({
  question,
  questionIndex,
  totalQuestions,
  progress,
  score,
  combo,
  leaderboard,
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
          className="pointer-events-auto rounded-full bg-white/90 px-3 py-2 text-sm font-extrabold text-slate-500 shadow transition hover:bg-white active:scale-95"
          aria-label="Thoát phòng"
        >
          ✕
        </button>

        <div className="flex items-center gap-2">
          <div className="rounded-full bg-white/95 px-4 py-2 text-sm font-extrabold text-amber-600 shadow sm:text-base">
            ⭐ {score}
          </div>
          <div className="rounded-full bg-white/95 px-4 py-2 text-sm font-extrabold text-orange-600 shadow sm:text-base">
            🔥 x{combo}
          </div>
          {speechSupported && voiceAvailable && (
            <button
              type="button"
              onClick={onToggleSpeech}
              className="pointer-events-auto rounded-full bg-white/95 px-3 py-2 text-sm font-extrabold text-slate-600 shadow transition hover:bg-white active:scale-95"
              aria-label={speechEnabled ? 'Tắt đọc câu hỏi' : 'Bật đọc câu hỏi'}
              title={speechEnabled ? 'Tắt đọc câu hỏi' : 'Bật đọc câu hỏi'}
            >
              {speechEnabled ? '🔊' : '🔇'}
            </button>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-2xl rounded-3xl bg-white/92 p-3 text-center shadow-xl backdrop-blur sm:p-4">
        <div className="flex items-start justify-center gap-2">
          <p className="text-base font-extrabold text-slate-800 sm:text-xl">
            {question?.promptText ?? 'Sẵn sàng...'}
          </p>
          {question && speechSupported && voiceAvailable && (
            <button
              type="button"
              onClick={onSpeak}
              className={`pointer-events-auto shrink-0 rounded-full px-2.5 py-1 text-lg shadow transition active:scale-95 ${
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
                className="rounded-full px-3 py-1 text-xs font-bold text-white sm:text-sm"
                style={{ backgroundColor: laneColor(index) }}
              >
                {option}
              </span>
            ))}
          </div>
        )}

        <div className="mt-2 flex items-center gap-2">
          <span className="shrink-0 text-[11px] font-bold text-slate-500 sm:text-xs">
            Câu {Math.min(questionIndex + 1, totalQuestions)}/{totalQuestions}
          </span>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-sky-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {(!speechSupported || !voiceAvailable) && question && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-700">
            🔇 Thiết bị chưa có giọng đọc phù hợp — câu hỏi hiển thị to trên
            màn hình.
          </p>
        )}
      </div>

      {leaderboard.length > 0 && (
        <div className="mx-auto w-full max-w-2xl space-y-1 rounded-2xl bg-white/80 p-2 shadow backdrop-blur">
          {leaderboard.map((entry, index) => {
            const width = Math.max(4, Math.round(entry.progress * 100));

            return (
              <div key={entry.id} className="flex items-center gap-2">
                <span className="w-5 shrink-0 text-center text-xs font-black text-slate-500">
                  {index + 1}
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
                    className={`h-full rounded-full transition-all duration-300 ${
                      entry.isSelf ? 'bg-sky-500' : 'bg-slate-400'
                    }`}
                    style={{ width: `${width}%` }}
                  />
                </div>
                <span className="w-10 shrink-0 text-right text-xs font-extrabold text-amber-600">
                  {entry.score}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
