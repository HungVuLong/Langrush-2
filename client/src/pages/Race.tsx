import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { RaceScene } from '../components/RaceScene';
import { clearSession } from '../lib/session';
import { socket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';

export function RacePage() {
  const navigate = useNavigate();
  const { pin } = useParams<{ pin: string }>();
  const questions = useGameStore((state) => state.questions);
  const room = useGameStore((state) => state.room);
  const restoring = useGameStore((state) => state.restoring);

  if (!pin || !/^\d{4}$/.test(pin)) {
    return (
      <Centered>
        <p className="text-4xl">🧭</p>
        <p className="mt-2 text-sm font-bold text-slate-600">
          Mã phòng không hợp lệ.
        </p>
        <HomeButton
          onClick={() => {
            navigate('/');
          }}
        />
      </Centered>
    );
  }

  if (restoring) {
    return (
      <Centered>
        <p className="animate-pulse text-4xl">🔄</p>
        <p className="mt-2 text-sm font-bold text-slate-600">
          Đang khôi phục trận đua của bạn...
        </p>
      </Centered>
    );
  }

  if (questions.length === 0) {
    return (
      <Centered>
        <p className="animate-pulse text-4xl">🏁</p>
        <p className="mt-2 text-sm font-bold text-slate-600">
          {room
            ? 'Đang chờ chủ phòng bắt đầu trận đua...'
            : 'Phiên đua đã kết thúc hoặc chưa bắt đầu.'}
        </p>

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {room && (
            <button
              type="button"
              onClick={() => navigate(`/lobby/${pin}`)}
              className="rounded-2xl bg-sky-500 px-5 py-2.5 text-sm font-extrabold text-white shadow transition hover:bg-sky-400"
            >
              Về sảnh chờ
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              clearSession();
              useGameStore.getState().reset();
              socket.disconnect();
              socket.connect();
              navigate('/');
            }}
            className="rounded-2xl bg-white px-5 py-2.5 text-sm font-extrabold text-slate-600 shadow transition hover:bg-slate-50"
          >
            Về trang chủ
          </button>
        </div>
      </Centered>
    );
  }

  return <RaceScene pin={pin} />;
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-sky-300 to-emerald-200 p-6 text-center">
      <div className="rounded-3xl bg-white/95 p-6 shadow-xl">{children}</div>
    </div>
  );
}

function HomeButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 rounded-2xl bg-sky-500 px-6 py-2.5 text-sm font-extrabold text-white shadow transition hover:bg-sky-400"
    >
      Về trang chủ
    </button>
  );
}
