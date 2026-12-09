import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { TouchEvent } from 'react';

import {
  BASE_SPEED,
  BOOST_FACTOR,
  MAX_SPEED,
  STUN_MS,
  SWIPE_THRESHOLD,
  laneFromIndex,
  laneIndex,
  type LaneIndex,
} from '../game/constants';
import { useSpeech } from '../hooks/useSpeech';
import { socket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';
import { AnswerGates } from './AnswerGates';
import { PlayerPet } from './PlayerPet';
import { RaceHUD, type LeaderboardEntry } from './RaceHUD';
import { Track } from './Track';

interface RaceSceneProps {
  pin: string;
}

type StoreSnapshot = ReturnType<typeof useGameStore.getState>;

export function RaceScene({ pin }: RaceSceneProps) {
  const navigate = useNavigate();

  const questions = useGameStore((state) => state.questions);
  const questionIndex = useGameStore((state) => state.questionIndex);
  const lane = useGameStore((state) => state.lane);
  const score = useGameStore((state) => state.score);
  const combo = useGameStore((state) => state.combo);
  const phase = useGameStore((state) => state.phase);
  const petId = useGameStore((state) => state.petId);
  const nickname = useGameStore((state) => state.nickname);
  const playerId = useGameStore((state) => state.playerId);
  const room = useGameStore((state) => state.room);
  const opponents = useGameStore((state) => state.opponents);

  const [stunned, setStunned] = useState(false);
  const stunnedRef = useRef(false);
  const stunTimer = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const speedRef = useRef(BASE_SPEED);
  const touchStartX = useRef<number | null>(null);
  const speech = useSpeech();

  const total = questions.length;
  const currentQuestion = questions[questionIndex];
  const myProgress =
    total === 0
      ? 0
      : Math.min(1, (questionIndex + (phase === 'finished' ? 1 : 0)) / total);

  const emitSync = useCallback(
    (state: StoreSnapshot, progress: number) => {
      if (!state.room) {
        return;
      }

      socket.emit('player_sync', {
        pin,
        lane: state.lane,
        score: state.score,
        combo: state.combo,
        progress,
      });
    },
    [pin],
  );

  const finishRace = useCallback(() => {
    if (finishedRef.current) {
      return;
    }

    finishedRef.current = true;

    const state = useGameStore.getState();
    state.setPhase('finished');

    if (state.room) {
      // The server waits for every connected racer, then broadcasts the podium.
      socket.emit('game_over', {
        pin,
        score: state.score,
        correct: state.correctCount,
        wrong: state.wrongCount,
        wrongQuestionIds: state.wrongQuestionIds,
      });
      return;
    }

    // Practice fallback: build a one-player podium locally.
    state.setPodium([
      {
        playerId: state.playerId ?? 'solo',
        nickname: state.nickname || 'Bạn',
        petId: state.petId,
        score: state.score,
        rank: 1,
      },
    ]);
    navigate(`/podium/${pin}`);
  }, [navigate, pin]);

  const move = useCallback(
    (direction: -1 | 1) => {
      if (stunnedRef.current) {
        return;
      }

      const state = useGameStore.getState();
      const next = laneIndex(state.lane) + direction;

      if (next < 0 || next > 2) {
        return;
      }

      state.setLane(laneFromIndex(next));

      const updated = useGameStore.getState();
      emitSync(
        updated,
        updated.questionIndex / Math.max(1, updated.questions.length),
      );
    },
    [emitSync],
  );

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

  // Auto-pronounce each new question in English.
  useEffect(() => {
    if (!currentQuestion) {
      return;
    }

    speech.speak(currentQuestion.audioText ?? currentQuestion.promptText);
  }, [currentQuestion, speech.speak]);

  const handleAnswered = useCallback(
    (answerIndex: LaneIndex) => {
      const state = useGameStore.getState();
      const question = state.questions[state.questionIndex];

      if (!question) {
        return;
      }

      const correct = answerIndex === question.correctIndex;
      state.recordAnswer(question.id, correct);

      if (correct) {
        speedRef.current = Math.min(MAX_SPEED, speedRef.current * BOOST_FACTOR);
      } else {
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

      const updated = useGameStore.getState();
      const nextIndex = updated.questionIndex + 1;
      const finished = nextIndex >= updated.questions.length;

      emitSync(
        updated,
        finished ? 1 : nextIndex / Math.max(1, updated.questions.length),
      );

      if (finished) {
        finishRace();
      } else {
        updated.setQuestionIndex(nextIndex);
      }
    },
    [emitSync, finishRace],
  );

  const handleExit = useCallback(() => {
    if (!window.confirm('Thoát phòng đua? Kết quả hiện tại sẽ được ghi nhận.')) {
      return;
    }

    const state = useGameStore.getState();

    if (state.room) {
      socket.emit('game_over', {
        pin,
        score: state.score,
        correct: state.correctCount,
        wrong: state.wrongCount,
        wrongQuestionIds: state.wrongQuestionIds,
      });
    }

    state.reset();
    navigate('/');
  }, [navigate, pin]);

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

  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    const self: LeaderboardEntry = {
      id: 'self',
      nickname: nickname || 'Bạn',
      petId,
      score,
      progress: myProgress,
      isSelf: true,
    };

    const others = (room?.players ?? [])
      .filter((player) => player.id !== playerId)
      .map((player) => {
        const synced = opponents[player.id];
        return {
          id: player.id,
          nickname: player.nickname,
          petId: player.petId,
          score: Math.max(player.score, synced?.score ?? 0),
          progress: Math.max(player.progress, synced?.progress ?? 0),
          isSelf: false,
        };
      });

    return [self, ...others].sort(
      (a, b) =>
        b.progress - a.progress ||
        b.score - a.score ||
        a.nickname.localeCompare(b.nickname),
    );
  }, [nickname, petId, score, myProgress, room, opponents, playerId]);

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
          // Look ahead down the track so gates sit mid-screen, below the HUD.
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

      <RaceHUD
        question={phase === 'racing' ? currentQuestion ?? null : null}
        questionIndex={questionIndex}
        totalQuestions={total}
        progress={Math.round(myProgress * 100)}
        score={score}
        combo={combo}
        leaderboard={leaderboard}
        speaking={speech.speaking}
        speechEnabled={speech.enabled}
        speechSupported={speech.supported}
        onSpeak={() => {
          if (currentQuestion) {
            speech.speak(currentQuestion.audioText ?? currentQuestion.promptText);
          }
        }}
        onToggleSpeech={speech.toggle}
        onExit={handleExit}
      />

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
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-900/70 p-6 text-center text-white">
          <h2 className="text-3xl font-black">🏁 Về đích!</h2>
          <p className="text-lg font-semibold">Tổng điểm: {score}</p>
          <p className="animate-pulse text-sm font-semibold text-sky-200">
            Đang chờ các tay đua khác...
          </p>
          <button
            type="button"
            onClick={() => {
              useGameStore.getState().reset();
              navigate('/');
            }}
            className="rounded-full bg-white/15 px-6 py-2 text-sm font-bold text-white transition hover:bg-white/25"
          >
            Về trang chủ
          </button>
        </div>
      )}
    </div>
  );
}
