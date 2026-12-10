import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import type {
  CreateRoomResponse,
  GradeLevel,
  QuestionSetDTO,
} from '@langrush/shared';

import { DEFAULT_PET } from '../game/pets';
import { fetchQuestionSets } from '../lib/api';
import { errorMessage } from '../lib/messages';
import { randomNickname } from '../lib/nickname';
import { clearSession } from '../lib/session';
import { emitWithAck, ensureSocketConnected, socket } from '../lib/socket';
import { unlockSpeech } from '../lib/speech';
import { useGameStore } from '../store/useGameStore';

const GRADES: { id: GradeLevel; label: string; hint: string }[] = [
  { id: 'PRIMARY', label: 'Tiểu học', hint: 'Lớp 1 – 5' },
  { id: 'SECONDARY', label: 'THCS', hint: 'Lớp 6 – 9' },
];

export function HomePage() {
  const navigate = useNavigate();

  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const prepareIdentity = () => {
    clearSession();
    const state = useGameStore.getState();
    state.resetRace();
    state.setRoom(null);
    state.setPhase('lobby');
    state.setIdentity({
      nickname: state.nickname || randomNickname(),
      petId: state.petId || DEFAULT_PET.id,
    });
  };

  const handleJoin = () => {
    unlockSpeech();

    if (!/^\d{4}$/.test(pin)) {
      setPinError('Nhập đủ 4 chữ số của mã phòng nhé.');
      return;
    }

    setPinError(null);
    prepareIdentity();
    navigate(`/lobby/${pin}`);
  };

  return (
    <div className="relative h-full w-full overflow-y-auto bg-gradient-to-b from-sky-400 via-sky-200 to-emerald-200">
      {/* Decorative low-poly clouds / hills */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-10 top-10 h-32 w-32 rounded-full bg-white/50 blur-2xl" />
        <div className="absolute right-0 top-24 h-40 w-40 rounded-full bg-white/40 blur-2xl" />
        <div className="absolute -bottom-16 left-1/4 h-56 w-56 rounded-full bg-emerald-400/40 blur-2xl" />
        <div className="absolute -bottom-20 right-1/4 h-64 w-64 rounded-full bg-emerald-500/30 blur-2xl" />
      </div>

      <main className="relative mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center gap-6 px-5 py-10">
        <header className="text-center">
          <p className="text-sm font-black uppercase tracking-[0.35em] text-sky-700/70">
            Language Racing
          </p>
          <h1 className="mt-1 text-5xl font-black tracking-tight text-white drop-shadow-[0_4px_0_rgba(2,132,199,0.65)] sm:text-7xl">
            LangRush
          </h1>
          <p className="mt-2 text-sm font-bold text-sky-900/70 sm:text-base">
            Đua ngôn ngữ 3 làn – nhanh mắt, nhanh tay, rinh điểm!
          </p>
        </header>

        <section className="w-full max-w-md rounded-[2rem] bg-white/90 p-6 shadow-2xl shadow-sky-900/20 backdrop-blur">
          <label
            htmlFor="pin"
            className="block text-center text-sm font-extrabold uppercase tracking-wider text-slate-500"
          >
            Nhập mã phòng
          </label>

          <input
            id="pin"
            value={pin}
            onChange={(event) => {
              setPin(event.target.value.replace(/\D/g, '').slice(0, 4));
              setPinError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                handleJoin();
              }
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="0000"
            aria-label="Mã phòng 4 chữ số"
            className="mt-2 w-full rounded-2xl border-4 border-sky-100 bg-slate-50 px-4 py-4 text-center text-4xl font-black tracking-[0.4em] text-slate-800 outline-none transition focus:border-sky-400 focus:bg-white"
          />

          {pinError && (
            <p className="mt-2 text-center text-xs font-bold text-rose-500">
              {pinError}
            </p>
          )}

          <button
            type="button"
            onClick={handleJoin}
            className="mt-3 w-full rounded-2xl bg-gradient-to-b from-orange-400 to-orange-500 px-6 py-4 text-lg font-black text-white shadow-[0_6px_0_#c2410c] transition active:translate-y-1 active:shadow-[0_2px_0_#c2410c]"
          >
            VÀO ĐUA NGAY
          </button>

          <div className="my-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              hoặc
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="w-full rounded-2xl border-2 border-sky-200 bg-sky-50 px-6 py-3 text-base font-extrabold text-sky-700 transition hover:border-sky-300 hover:bg-sky-100 active:scale-[0.99]"
          >
            ➕ Tạo phòng mới
          </button>

          <p className="mt-4 text-center text-[11px] font-semibold leading-relaxed text-slate-400">
            Chủ phòng chọn bộ câu hỏi, cả lớp nhập mã PIN để vào.
            <br />
            Không cần đăng nhập, không cần tài khoản.
          </p>

          <button
            type="button"
            onClick={() => navigate('/create-set')}
            className="mt-3 w-full rounded-xl border-2 border-dashed border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100 active:scale-[0.99]"
          >
            👩‍🏫 Giáo viên: tạo bộ đề mới
          </button>
        </section>

        <footer className="text-center text-xs font-semibold text-sky-900/50">
          🦊 🐰 🦖 Chọn linh vật và đua cùng bạn bè
        </footer>
      </main>

      {modalOpen && (
        <CreateRoomModal
          onClose={() => setModalOpen(false)}
          onCreated={(newPin) => {
            prepareIdentity();
            navigate(`/lobby/${newPin}`);
          }}
        />
      )}
    </div>
  );
}

interface CreateRoomModalProps {
  onClose: () => void;
  onCreated: (pin: string) => void;
}

function CreateRoomModal({ onClose, onCreated }: CreateRoomModalProps) {
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>('PRIMARY');
  const [sets, setSets] = useState<QuestionSetDTO[]>([]);
  const [selectedSetId, setSelectedSetId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    fetchQuestionSets(gradeLevel)
      .then((data) => {
        if (cancelled) {
          return;
        }

        setSets(data);
        setSelectedSetId(data[0]?.id ?? null);
      })
      .catch(() => {
        if (!cancelled) {
          setError('Không tải được bộ câu hỏi. Kiểm tra máy chủ nhé.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [gradeLevel]);

  const handleCreate = async () => {
    unlockSpeech();

    if (!selectedSetId || creating) {
      return;
    }

    setCreating(true);
    setError(null);

    try {
      await ensureSocketConnected();

      const response = await emitWithAck<CreateRoomResponse>((ack) => {
        socket.emit(
          'create_room',
          { gradeLevel, setId: selectedSetId },
          ack,
        );
      });

      if (!response.pin) {
        setError(errorMessage(response.error));
        return;
      }

      onCreated(response.pin);
    } catch (caught) {
      setError(
        errorMessage(caught instanceof Error ? caught.message : undefined),
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[2rem] bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-slate-800">Tạo phòng mới</h2>
            <p className="mt-1 text-xs font-semibold text-slate-400">
              Chọn cấp học và bộ câu hỏi cho trận đua.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-black text-slate-500 transition hover:bg-slate-200"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
          {GRADES.map((grade) => {
            const active = grade.id === gradeLevel;

            return (
              <button
                key={grade.id}
                type="button"
                onClick={() => setGradeLevel(grade.id)}
                className={`rounded-xl px-3 py-2.5 text-center transition ${
                  active
                    ? 'bg-white shadow-md'
                    : 'text-slate-500 hover:bg-white/60'
                }`}
              >
                <span className="block text-sm font-extrabold text-slate-800">
                  {grade.label}
                </span>
                <span className="block text-[11px] font-semibold text-slate-400">
                  {grade.hint}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Bộ câu hỏi
          </p>

          <div className="mt-2 space-y-2">
            {loading && (
              <div className="rounded-2xl border-2 border-dashed border-slate-200 px-4 py-6 text-center text-sm font-bold text-slate-400">
                Đang tải bộ câu hỏi...
              </div>
            )}

            {!loading && sets.length === 0 && !error && (
              <div className="rounded-2xl border-2 border-dashed border-slate-200 px-4 py-6 text-center text-sm font-bold text-slate-400">
                Chưa có bộ câu hỏi cho cấp này.
              </div>
            )}

            {!loading &&
              sets.map((set) => {
                const active = set.id === selectedSetId;

                return (
                  <button
                    key={set.id}
                    type="button"
                    onClick={() => setSelectedSetId(set.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition ${
                      active
                        ? 'border-sky-400 bg-sky-50'
                        : 'border-slate-200 hover:border-sky-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>
                      <span className="block text-sm font-extrabold text-slate-800">
                        {set.title}
                      </span>
                      <span className="block text-[11px] font-semibold text-slate-400">
                        {set.language} • {set.gradeLevel === 'PRIMARY' ? 'Tiểu học' : 'THCS'}
                      </span>
                    </span>
                    <span
                      className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black ${
                        active
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      ✓
                    </span>
                  </button>
                );
              })}
          </div>
        </div>

        {error && (
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-500">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={handleCreate}
          disabled={!selectedSetId || creating}
          className="mt-4 w-full rounded-2xl bg-gradient-to-b from-sky-400 to-sky-500 px-6 py-3.5 text-base font-black text-white shadow-[0_5px_0_#0369a1] transition active:translate-y-0.5 active:shadow-[0_2px_0_#0369a1] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {creating ? 'Đang tạo phòng...' : 'Tạo phòng & vào sảnh'}
        </button>
      </div>
    </div>
  );
}
