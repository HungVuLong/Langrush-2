import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { PodiumStage } from '../components/PodiumStage';
import { laneColor } from '../game/constants';
import { buildScoreboardCsv, downloadScoreboardCsv } from '../lib/reportCsv';
import { clearSession } from '../lib/session';
import { socket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

export function PodiumPage() {
  const navigate = useNavigate();
  const { pin } = useParams<{ pin: string }>();
  const podium = useGameStore((state) => state.podium);
  const playerId = useGameStore((state) => state.playerId);
  const nickname = useGameStore((state) => state.nickname);
  const score = useGameStore((state) => state.score);
  const correctCount = useGameStore((state) => state.correctCount);
  const wrongCount = useGameStore((state) => state.wrongCount);
  const wrongQuestionIds = useGameStore((state) => state.wrongQuestionIds);
  const questions = useGameStore((state) => state.questions);
  const restoring = useGameStore((state) => state.restoring);
  const room = useGameStore((state) => state.room);
  const hardestQuestion = useGameStore((state) => state.hardestQuestion);
  const funTitles = useGameStore((state) => state.funTitles);

  const [reviewOpen, setReviewOpen] = useState(false);

  const isHost = Boolean(room && playerId && room.hostId === playerId);

  const handleExportScoreboard = () => {
    const csv = buildScoreboardCsv(podium, questions.length);
    downloadScoreboardCsv(
      `langrush-${pin ?? 'match'}-bang-diem.csv`,
      csv,
    );
  };

  const myEntry =
    podium.find((entry) => entry.playerId === playerId) ??
    podium.find((entry) => nickname.length > 0 && entry.nickname === nickname);

  const wrongQuestions = useMemo(
    () => questions.filter((question) => wrongQuestionIds.includes(question.id)),
    [questions, wrongQuestionIds],
  );

  const coins = useMemo(() => {
    const rank = myEntry?.rank ?? 4;
    const rankBonus = rank === 1 ? 100 : rank === 2 ? 60 : rank === 3 ? 30 : 10;
    return Math.floor(score / 10) + rankBonus;
  }, [myEntry, score]);

  const goHome = () => {
    clearSession();
    useGameStore.getState().reset();
    socket.disconnect();
    socket.connect();
    navigate('/');
  };

  if (restoring && podium.length === 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-800 to-slate-950 p-6 text-center text-white">
        <div className="rounded-3xl bg-white/10 p-6 shadow-xl backdrop-blur">
          <p className="animate-pulse text-4xl">🔄</p>
          <p className="mt-2 text-sm font-bold text-slate-200">
            Đang khôi phục kết quả trận đua...
          </p>
        </div>
      </div>
    );
  }

  if (podium.length === 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-800 to-slate-950 p-6 text-center text-white">
        <div className="rounded-3xl bg-white/10 p-6 shadow-xl backdrop-blur">
          <p className="text-4xl">🏆</p>
          <p className="mt-2 text-sm font-bold text-slate-200">
            Chưa có kết quả cho phòng này.
          </p>
          <button
            type="button"
            onClick={goHome}
            className="btn-toy mt-4 rounded-2xl bg-sky-500 px-6 py-2.5 text-sm font-extrabold text-white hover:bg-sky-400"
          >
            Về trang chủ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-900">
      <div className="absolute inset-0">
        <PodiumStage entries={podium} />
      </div>

      {/* Confetti accents */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {['🎉', '✨', '🎊', '⭐', '🎈'].map((emoji, index) => (
          <span
            key={emoji}
            className="absolute animate-bounce text-2xl sm:text-3xl"
            style={{
              left: `${8 + index * 19}%`,
              top: `${6 + (index % 3) * 9}%`,
              animationDelay: `${index * 220}ms`,
              animationDuration: `${2200 + index * 250}ms`,
            }}
          >
            {emoji}
          </span>
        ))}
      </div>

      <header className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-3 text-white sm:p-5">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-sky-300/80">
            LangRush
          </p>
          <h1 className="text-2xl font-black sm:text-3xl">Bảng xếp hạng</h1>
        </div>
        <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-200">
          Phòng {pin}
        </span>
      </header>

      <section className="toy-panel animate-spring-up absolute inset-x-0 bottom-0 z-10 max-h-[46%] overflow-y-auto rounded-t-[2rem] p-4 shadow-[0_-10px_30px_rgba(0,0,0,0.35)] backdrop-blur sm:p-5">
        <div className="mx-auto w-full max-w-2xl">
          {myEntry ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-b from-amber-300 to-amber-500 text-3xl shadow-inner">
                    {rankMedal(myEntry.rank)}
                  </span>
                  <div>
                    <p className="text-lg font-black text-slate-800">
                      {myEntry.nickname}
                    </p>
                    <p className="text-xs font-bold text-slate-400">
                      Hạng #{myEntry.rank} • {myEntry.score} điểm
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-600">
                    ✓ {correctCount} đúng
                  </span>
                  <span className="rounded-full bg-rose-50 px-3 py-1.5 text-xs font-extrabold text-rose-500">
                    ✗ {wrongCount} sai
                  </span>
                  <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-600">
                    🪙 +{coins} xu
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setReviewOpen(true)}
                  disabled={wrongQuestions.length === 0}
                  className="btn-toy flex-1 rounded-2xl bg-gradient-to-b from-violet-400 to-violet-500 px-5 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300"
                >
                  🔍 Ôn lại từ sai ({wrongQuestions.length})
                </button>
                <button
                  type="button"
                  onClick={goHome}
                  className="btn-toy flex-1 rounded-2xl bg-slate-800 px-5 py-3 text-sm font-black text-white"
                >
                  🏠 Về trang chủ
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-center text-sm font-bold text-slate-500">
                Trận đua đã kết thúc. Bạn không có trong bảng xếp hạng.
              </p>
              <button
                type="button"
                onClick={goHome}
                className="btn-toy mt-3 w-full rounded-2xl bg-slate-800 px-5 py-3 text-sm font-black text-white"
              >
                🏠 Về trang chủ
              </button>
            </>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {podium.slice(0, 6).map((entry) => {
              const badges = funTitles
                .filter((award) => award.playerIds.includes(entry.playerId))
                .map((award) => award.emoji)
                .join(' ');

              return (
                <div
                  key={entry.playerId}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 ${
                    entry.playerId === playerId
                      ? 'bg-sky-50 ring-1 ring-sky-200'
                      : 'bg-slate-50'
                  }`}
                >
                  <span className="text-sm font-black text-slate-400">
                    {rankMedal(entry.rank)}
                  </span>
                  <span className="truncate text-xs font-bold text-slate-700">
                    {entry.nickname}
                    {badges ? ` ${badges}` : ''}
                  </span>
                  <span className="ml-auto text-xs font-extrabold text-amber-600">
                    {entry.score}
                  </span>
                </div>
              );
            })}
          </div>

          {funTitles.length > 0 && (
            <div className="mt-3">
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                🏅 Danh hiệu vui của trận đấu
              </p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {funTitles.map((award) => {
                  const names = award.playerIds
                    .map(
                      (id) =>
                        podium.find((entry) => entry.playerId === id)
                          ?.nickname ?? 'Tay đua',
                    )
                    .join(', ');

                  return (
                    <div
                      key={award.id}
                      className="card-toy flex items-center gap-2 bg-white px-3 py-2"
                    >
                      <span className="text-xl">{award.emoji}</span>
                      <div>
                        <p className="text-xs font-black text-slate-800">
                          {award.label}{' '}
                          <span className="text-amber-600">{award.value}</span>
                        </p>
                        <p className="text-[11px] font-semibold text-slate-500">
                          {names} · {award.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {isHost && (
            <div className="card-toy mt-3 border-amber-200 bg-amber-50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-black uppercase tracking-wider text-amber-700">
                  👩‍🏫 Báo cáo lớp học
                </p>
                <button
                  type="button"
                  onClick={handleExportScoreboard}
                  className="btn-toy rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-400"
                >
                  ⬇️ Xuất bảng điểm CSV
                </button>
              </div>

              {hardestQuestion ? (
                <>
                  <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-amber-700/80">
                    Câu hỏi cả lớp hay sai nhất
                  </p>
                  <p className="mt-0.5 text-sm font-extrabold text-slate-800">
                    {hardestQuestion.promptText}
                  </p>
                  <p className="mt-1 text-xs font-bold text-amber-700">
                    {hardestQuestion.correctCount}/{hardestQuestion.answerCount}{' '}
                    trả lời đúng ·{' '}
                    {Math.round(hardestQuestion.correctRate * 100)}%
                  </p>
                </>
              ) : (
                <p className="mt-2 text-xs font-semibold text-amber-700/80">
                  Chưa có câu trả lời nào để phân tích.
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {reviewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm">
          <div className="card-toy toy-panel animate-spring-up max-h-[85vh] w-full max-w-xl overflow-y-auto p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-slate-800">
                  Ôn lại từ sai
                </h2>
                <p className="mt-1 text-xs font-semibold text-slate-400">
                  Đáp án đúng được tô xanh để bạn ghi nhớ.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewOpen(false)}
                className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-black text-slate-500 transition hover:bg-slate-200"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {wrongQuestions.length === 0 && (
                <p className="rounded-2xl bg-emerald-50 px-4 py-6 text-center text-sm font-bold text-emerald-600">
                  Tuyệt vời, bạn không sai câu nào! 🎉
                </p>
              )}

              {wrongQuestions.map((question, questionIndex) => (
                <div
                  key={question.id}
                  className="card-toy rounded-2xl p-3"
                >
                  <p className="text-sm font-extrabold text-slate-800">
                    {questionIndex + 1}. {question.promptText}
                  </p>

                  <div className="mt-2 space-y-1">
                    {question.options.map((option, index) => {
                      const correct = index === question.correctIndex;

                      return (
                        <div
                          key={`${question.id}-${index}`}
                          className={`flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs font-bold ${
                            correct
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-50 text-slate-500'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: laneColor(index) }}
                            />
                            {option}
                          </span>
                          {correct && <span>✓ Đáp án đúng</span>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function rankMedal(rank: number): string {
  if (rank === 1) {
    return '🥇';
  }

  if (rank === 2) {
    return '🥈';
  }

  if (rank === 3) {
    return '🥉';
  }

  return `#${rank}`;
}
