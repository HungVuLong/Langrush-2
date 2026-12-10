import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { TouchEvent } from 'react';

import type { SubmitAnswerResponse } from '@langrush/shared';

import {
  BASE_SPEED,
  BOOST_FACTOR,
  LANE_LOCK_MS,
  MAX_SPEED,
  STUN_MS,
  SWIPE_THRESHOLD,
  laneColor,
  laneFromIndex,
  laneIndex,
  laneX,
  type LaneIndex,
} from '../game/constants';
import { useSpeech } from '../hooks/useSpeech';
import { clearSession } from '../lib/session';
import { emitWithAck, socket } from '../lib/socket';
import { useGameStore } from '../store/useGameStore';
import { AnswerGates } from './AnswerGates';
import { CameraRig } from './CameraRig';
import { CloudMist } from './CloudMist';
import { FeverSky } from './FeverSky';
import { ParticleBurst, type ParticleBurstHandle } from './ParticleBurst';
import { PerfProbe } from './PerfProbe';
import { PlayerPet } from './PlayerPet';
import { RaceHUD } from './RaceHUD';
import { SpeedLines } from './SpeedLines';
import { Track } from './Track';

interface RaceSceneProps {
  pin: string;
}

type StoreSnapshot = ReturnType<typeof useGameStore.getState>;

/**
 * Phase 7: this component subscribes only to the values that change the scene
 * graph (question, phase, pet, language). Score, combo, lane and rivals are read
 * inside R3F frames or written into the DOM by `RaceHUD`, so answering a
 * question no longer re-renders React while the race is running.
 */
export function RaceScene({ pin }: RaceSceneProps) {
  const navigate = useNavigate();

  const questions = useGameStore((state) => state.questions);
  const questionIndex = useGameStore((state) => state.questionIndex);
  const phase = useGameStore((state) => state.phase);
  const petId = useGameStore((state) => state.petId);
  const language = useGameStore((state) => state.language);

  const [stunned, setStunned] = useState(false);
  const stunnedRef = useRef(false);
  const stunTimer = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const speedRef = useRef(BASE_SPEED);
  const touchStartX = useRef<number | null>(null);
  const questionStartedAt = useRef(0);
  const answerInFlight = useRef(false);
  const laneLockRef = useRef(false);
  const laneLockTimer = useRef<number | null>(null);
  const burstRef = useRef<ParticleBurstHandle>(null);
  const speech = useSpeech(language);

  const total = questions.length;
  const currentQuestion = questions[questionIndex];

  const fireBurst = useCallback((answerIndex: LaneIndex, correct: boolean) => {
    burstRef.current?.burst(
      laneX(laneFromIndex(answerIndex)),
      correct ? laneColor(answerIndex) : '#f43f5e',
    );
  }, []);

  const emitSync = useCallback(
    (state: StoreSnapshot, progress: number) => {
      if (!state.room) {
        return;
      }

      socket.emit('player_sync', {
        pin,
        lane: state.lane,
        progress,
        questionIndex: state.questionIndex,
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
      // Score/correct/wrong are read from the server-side answer log.
      socket.emit('game_over', { pin });
      return;
    }

    // Practice fallback: build a one-player podium locally.
    state.setPodium([
      {
        playerId: state.playerId ?? 'solo',
        nickname: state.nickname || 'Bạn',
        petId: state.petId,
        score: state.score,
        correct: state.correctCount,
        wrong: state.wrongCount,
        rank: 1,
      },
    ]);
    navigate(`/podium/${pin}`);
  }, [navigate, pin]);

  const triggerStun = useCallback(() => {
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
  }, []);

  const changeLane = useCallback(
    (target: LaneIndex) => {
      const state = useGameStore.getState();

      if (stunnedRef.current || laneIndex(state.lane) === target) {
        return;
      }

      state.setLane(laneFromIndex(target));

      const updated = useGameStore.getState();
      emitSync(
        updated,
        updated.questionIndex / Math.max(1, updated.questions.length),
      );
    },
    [emitSync],
  );

  /** 150 ms lane lock so excited taps cannot skip across the whole track. */
  const beginLaneChange = useCallback(
    (target: LaneIndex) => {
      if (laneLockRef.current || stunnedRef.current) {
        return;
      }

      laneLockRef.current = true;
      changeLane(target);

      laneLockTimer.current = window.setTimeout(() => {
        laneLockRef.current = false;
        laneLockTimer.current = null;
      }, LANE_LOCK_MS);
    },
    [changeLane],
  );

  const move = useCallback(
    (direction: -1 | 1) => {
      const state = useGameStore.getState();
      const next = laneIndex(state.lane) + direction;

      if (next < 0 || next > 2) {
        return;
      }

      beginLaneChange(next as LaneIndex);
    },
    [beginLaneChange],
  );

  const handleLaneTap = useCallback(
    (index: LaneIndex) => {
      beginLaneChange(index);
    },
    [beginLaneChange],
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

      if (laneLockTimer.current !== null) {
        window.clearTimeout(laneLockTimer.current);
      }
    },
    [],
  );

  // Restart the reaction timer whenever a new question reaches the gates.
  useEffect(() => {
    questionStartedAt.current = performance.now();
    answerInFlight.current = false;
  }, [currentQuestion?.id]);

  // A rejoin can land after the last answer but before `game_over` was sent
  // (or before the refresh completed). Finish immediately in that case.
  useEffect(() => {
    if (phase === 'racing' && total > 0 && questionIndex >= total) {
      finishRace();
    }
  }, [finishRace, phase, questionIndex, total]);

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

      if (!question || answerInFlight.current) {
        return;
      }

      answerInFlight.current = true;
      const reactionTimeMs = Math.max(
        0,
        performance.now() - questionStartedAt.current,
      );

      void (async () => {
        try {
          const response = await emitWithAck<SubmitAnswerResponse>((ack) => {
            socket.emit(
              'submit_answer',
              {
                pin,
                questionId: question.id,
                chosenIndex: answerIndex,
                reactionTimeMs,
              },
              ack,
            );
          });

          if (!response.ok) {
            throw new Error(response.error ?? 'SUBMIT_FAILED');
          }

          fireBurst(answerIndex, response.correct === true);

          if (response.correct) {
            speedRef.current = Math.min(
              MAX_SPEED,
              speedRef.current * BOOST_FACTOR,
            );
          } else {
            triggerStun();
          }

          const updated = useGameStore.getState();
          updated.applyAnswerResult(response);

          if (response.finished) {
            finishRace();
          }
        } catch {
          // Offline / server hiccup: keep the race playable with the local
          // answer, but the server remains authoritative when reachable.
          const correct = answerIndex === question.correctIndex;
          fireBurst(answerIndex, correct);

          const fallback = useGameStore.getState();
          fallback.recordAnswer(question.id, correct);

          if (correct) {
            speedRef.current = Math.min(
              MAX_SPEED,
              speedRef.current * BOOST_FACTOR,
            );
          } else {
            triggerStun();
          }

          const nextIndex = fallback.questionIndex + 1;

          if (nextIndex >= fallback.questions.length) {
            finishRace();
          } else {
            fallback.setQuestionIndex(nextIndex);
          }
        } finally {
          answerInFlight.current = false;
        }
      })();
    },
    [finishRace, fireBurst, pin, triggerStun],
  );

  const handleExit = useCallback(() => {
    if (!window.confirm('Thoát phòng đua? Kết quả hiện tại sẽ được ghi nhận.')) {
      return;
    }

    const state = useGameStore.getState();

    if (state.room) {
      socket.emit('game_over', { pin });
    }

    clearSession();
    state.reset();
    // Drop the socket so the server frees this player's seat immediately.
    socket.disconnect();
    socket.connect();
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

  return (
    <div
      className="relative h-full w-full touch-none select-none overflow-hidden bg-sky-200"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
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

        <CameraRig />
        <FeverSky />
        <Track speedRef={speedRef} />
        <PlayerPet stunned={stunned} petId={petId} />
        <ParticleBurst ref={burstRef} />

        {/* Direct 3D lane tap targets (Grade 1–2 mouse / tablet users). */}
        {([0, 1, 2] as const).map((index) => (
          <mesh
            key={`lane-tap-${index}`}
            position={[laneX(laneFromIndex(index)), 0.04, -10]}
            rotation={[-Math.PI / 2, 0, 0]}
            onPointerUp={(event) => {
              // Ignore the tail of a swipe so it does not change lanes twice.
              if (event.delta > SWIPE_THRESHOLD) {
                return;
              }

              event.stopPropagation();
              handleLaneTap(index);
            }}
          >
            <planeGeometry args={[2.4, 44]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        ))}

        {phase === 'racing' && currentQuestion && (
          <AnswerGates
            key={currentQuestion.id}
            question={currentQuestion}
            speedRef={speedRef}
            onAnswered={handleAnswered}
          />
        )}

        <PerfProbe />
      </Canvas>

      <SpeedLines />
      <CloudMist />

      <RaceHUD
        pin={pin}
        question={phase === 'racing' ? currentQuestion ?? null : null}
        questionIndex={questionIndex}
        totalQuestions={total}
        speaking={speech.speaking}
        speechEnabled={speech.enabled}
        speechSupported={speech.supported}
        voiceAvailable={speech.voiceAvailable}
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
          ← → / A D • chạm vào làn • vuốt để đổi làn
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
          <FinalScore />
          <p className="animate-pulse text-sm font-semibold text-sky-200">
            Đang chờ các tay đua khác...
          </p>
          <button
            type="button"
            onClick={() => {
              clearSession();
              useGameStore.getState().reset();
              navigate('/');
            }}
            className="btn-toy rounded-full bg-white/15 px-6 py-2 text-sm font-bold text-white transition hover:bg-white/25"
          >
            Về trang chủ
          </button>
        </div>
      )}
    </div>
  );
}

/** Final score printed through a ref so the live score never re-renders. */
function FinalScore() {
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const sync = () => {
      if (ref.current) {
        ref.current.textContent = `Tổng điểm: ${useGameStore.getState().score}`;
      }
    };

    sync();

    return useGameStore.subscribe(sync);
  }, []);

  return <p ref={ref} className="text-lg font-semibold" />;
}
