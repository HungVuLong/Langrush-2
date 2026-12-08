import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TouchEvent } from 'react';

import {
  BASE_SPEED,
  BOOST_FACTOR,
  MAX_SPEED,
  STUN_MS,
  SWIPE_THRESHOLD,
  laneColor,
  laneFromIndex,
  laneIndex,
  type LaneIndex,
} from '../game/constants';
import { useGameStore } from '../store/useGameStore';
import { AnswerGates } from './AnswerGates';
import { PlayerPet } from './PlayerPet';
import { Track } from './Track';

export function RaceScene() {
  const questions = useGameStore((state) => state.questions);
  const questionIndex = useGameStore((state) => state.questionIndex);
  const lane = useGameStore((state) => state.lane);
  const score = useGameStore((state) => state.score);
  const combo = useGameStore((state) => state.combo);
  const phase = useGameStore((state) => state.phase);
  const petId = useGameStore((state) => state.petId);

  const [stunned, setStunned] = useState(false);
  const stunnedRef = useRef(false);
  const stunTimer = useRef<number | null>(null);
  const speedRef = useRef(BASE_SPEED);
  const touchStartX = useRef<number | null>(null);

  const currentQuestion = questions[questionIndex];
  const progress =
    questions.length === 0
      ? 0
      : Math.min(
          100,
          Math.round(
            ((questionIndex + (phase === 'finished' ? 1 : 0)) /
              questions.length) *
              100,
          ),
        );

  const move = useCallback((direction: -1 | 1) => {
    if (stunnedRef.current) {
      return;
    }

    const state = useGameStore.getState();
    const next = laneIndex(state.lane) + direction;

    if (next < 0 || next > 2) {
      return;
    }

    state.setLane(laneFromIndex(next));
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
        event.preventDefault();
        move(-1);
      } else if (
        event.key === 'ArrowRight' ||
        event.key === 'd' ||
        event.key === 'D'
      ) {
        event.preventDefault();
        move(1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move]);

  useEffect(
    () => () => {
      if (stunTimer.current !== null) {
        window.clearTimeout(stunTimer.current);
      }
    },
    [],
  );

  const handleAnswered = useCallback((answerIndex: LaneIndex) => {
    const state = useGameStore.getState();
    const question = state.questions[state.questionIndex];

    if (!question) {
      return;
    }

    if (answerIndex === question.correctIndex) {
      const nextCombo = state.combo + 1;
      state.setCombo(nextCombo);
      state.addScore(100 * nextCombo);
      speedRef.current = Math.min(MAX_SPEED, speedRef.current * BOOST_FACTOR);
    } else {
      state.setCombo(0);
      stunnedRef.current = true;
      setStunned(true);

      if (stunTimer.current !== null) {
        window.clearTimeout(stunTimer.current);
      }

      stunTimer.current = window.setTimeout(() => {
        stunnedRef.current = false;
        setStunned(false);
        stunTimer.current = null;
      }, STUN_MS);
    }

    const nextIndex = state.questionIndex + 1;

    if (nextIndex >= state.questions.length) {
      state.setPhase('finished');
    } else {
      state.setQuestionIndex(nextIndex);
    }
  }, []);

  const handleRestart = useCallback(() => {
    speedRef.current = BASE_SPEED;
    stunnedRef.current = false;
    setStunned(false);

    if (stunTimer.current !== null) {
      window.clearTimeout(stunTimer.current);
      stunTimer.current = null;
    }

    useGameStore.getState().startRace();
  }, []);

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartX.current;
    touchStartX.current = null;

    const end = event.changedTouches[0]?.clientX;

    if (start === null || end === undefined) {
      return;
    }

    const delta = end - start;

    if (Math.abs(delta) < SWIPE_THRESHOLD) {
      return;
    }

    move(delta < 0 ? -1 : 1);
  };

  return (
    <div
      className="relative h-full w-full touch-none select-none overflow-hidden bg-sky-200"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 4.8, 9], fov: 60 }}
        onCreated={({ camera }) => {
          // Look ahead down the track instead of at the player's feet so the
          // gates are visible in the middle of the screen (not behind the HUD).
          camera.lookAt(0, 1.5, -20);
        }}
      >
        <color attach="background" args={['#bae6fd']} />
        <fog attach="fog" args={['#bae6fd', 45, 95]} />

        <ambientLight intensity={0.9} />
        <directionalLight position={[8, 14, 6]} intensity={1.4} />

        <Track speedRef={speedRef} />
        <PlayerPet lane={lane} stunned={stunned} petId={petId} />

        {phase === 'racing' && currentQuestion && (
          <AnswerGates
            key={currentQuestion.id}
            question={currentQuestion}
            speedRef={speedRef}
            onAnswered={handleAnswered}
          />
        )}
      </Canvas>

      {/* Temporary HUD: Phase 4 replaces this with RaceHUD. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-3 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="rounded-full bg-white/90 px-4 py-2 text-sm font-extrabold text-amber-600 shadow">
            ⭐ {score}
          </div>
          <div className="rounded-full bg-white/90 px-4 py-2 text-sm font-extrabold text-orange-600 shadow">
            🔥 Combo x{combo}
          </div>
        </div>

        <div className="mx-auto w-full max-w-xl rounded-3xl bg-white/90 p-4 text-center shadow-xl backdrop-blur">
          <p className="text-base font-extrabold text-slate-800 sm:text-lg">
            {currentQuestion?.promptText ??
              (phase === 'finished' ? 'Hoàn thành!' : 'Sẵn sàng...')}
          </p>

          {currentQuestion && (
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {currentQuestion.options.map((option, index) => (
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

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-sky-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-4">
        <p className="rounded-full bg-slate-900/60 px-4 py-2 text-xs font-semibold text-white sm:text-sm">
          ← → hoặc vuốt để đổi làn
        </p>
      </div>

      {stunned && phase === 'racing' && (
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-rose-500/90 px-6 py-3 text-xl font-black text-white shadow-lg">
          Choáng!
        </div>
      )}

      {phase === 'finished' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-slate-900/70 p-6 text-center text-white">
          <h2 className="text-3xl font-black">🏁 Hoàn thành!</h2>
          <p className="text-lg font-semibold">Tổng điểm: {score}</p>
          <button
            type="button"
            onClick={handleRestart}
            className="rounded-full bg-sky-500 px-8 py-3 text-lg font-extrabold text-white shadow-lg transition hover:bg-sky-400 active:scale-95"
          >
            Đua lại
          </button>
        </div>
      )}
    </div>
  );
}
