import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BoxGeometry, CanvasTexture, SRGBColorSpace } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BufferGeometry, Group } from 'three';

import type { QuestionDTO } from '@langrush/shared';

import {
  GATE_COLLISION_Z,
  SPAWN_Z,
  laneColor,
  laneFromIndex,
  laneIndex,
  laneX,
  type LaneIndex,
} from '../game/constants';
import { curvedWorldCacheKey, curvedWorldHook } from '../game/curvedWorld';
import {
  FEVER_GATE_SCALE,
  feverSpeedMultiplier,
  isFeverNow,
} from '../game/fever';
import { getMatcap } from '../game/matcaps';
import { useGameStore } from '../store/useGameStore';

interface AnswerGatesProps {
  question: QuestionDTO;
  speedRef: { current: number };
  onAnswered: (lane: LaneIndex) => void;
}

/**
 * Renders one gate per answer option and moves the gate wall toward the player.
 * The first frame where the wall reaches GATE_COLLISION_Z resolves the answer
 * for the lane the player is currently in (simple Z-axis collision).
 */
export function AnswerGates({
  question,
  speedRef,
  onAnswered,
}: AnswerGatesProps) {
  const groupRef = useRef<Group>(null);
  // Fever Rush spawns the wall closer, so vocabulary answers come rapid-fire.
  const spawnZRef = useRef(isFeverNow() ? SPAWN_Z * FEVER_GATE_SCALE : SPAWN_Z);
  const zRef = useRef(spawnZRef.current);
  const answeredRef = useRef(false);
  const frameGeometry = useGateFrameGeometry();

  useFrame((_, delta) => {
    const group = groupRef.current;

    if (!group || answeredRef.current) {
      return;
    }

    // Clamp delta so a background tab does not teleport the gates.
    const step =
      Math.min(delta, 0.1) * speedRef.current * feverSpeedMultiplier();
    zRef.current = Math.min(zRef.current + step, GATE_COLLISION_Z);
    group.position.z = zRef.current;

    if (zRef.current >= GATE_COLLISION_Z) {
      answeredRef.current = true;
      onAnswered(laneIndex(useGameStore.getState().lane));
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, spawnZRef.current]}>
      {([0, 1, 2] as const).map((index) => (
        <Gate
          key={index}
          index={index}
          x={laneX(laneFromIndex(index))}
          label={question.options[index]}
          frameGeometry={frameGeometry}
        />
      ))}
    </group>
  );
}

/**
 * The three frame bars are merged into one BufferGeometry, so a gate costs one
 * draw call for the frame, one for the glow panel and one for the label.
 */
function useGateFrameGeometry(): BufferGeometry | null {
  const geometry = useMemo(() => {
    const left = new BoxGeometry(0.16, 3, 0.16).translate(-1.05, 1.5, 0);
    const right = new BoxGeometry(0.16, 3, 0.16).translate(1.05, 1.5, 0);
    const arch = new BoxGeometry(2.26, 0.16, 0.16).translate(0, 2.95, 0);
    const merged = mergeGeometries([left, right, arch]);

    left.dispose();
    right.dispose();
    arch.dispose();

    return merged;
  }, []);

  useEffect(() => () => geometry?.dispose(), [geometry]);

  return geometry;
}

interface GateProps {
  index: LaneIndex;
  x: number;
  label: string;
  frameGeometry: BufferGeometry | null;
}

function Gate({ index, x, label, frameGeometry }: GateProps) {
  const color = laneColor(index);
  const matcap = useMemo(() => getMatcap(color), [color]);

  return (
    <group position={[x, 0, 0]}>
      {frameGeometry && (
        <mesh geometry={frameGeometry} castShadow={false} receiveShadow={false}>
          <meshMatcapMaterial
            matcap={matcap}
            onBeforeCompile={curvedWorldHook}
            customProgramCacheKey={curvedWorldCacheKey}
          />
        </mesh>
      )}

      <mesh position={[0, 1.3, 0]} castShadow={false}>
        <boxGeometry args={[1.9, 1.1, 0.08]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.32}
          onBeforeCompile={curvedWorldHook}
          customProgramCacheKey={curvedWorldCacheKey}
        />
      </mesh>

      <GateLabel label={label} />
    </group>
  );
}

/** Draws the answer text into a canvas texture (no external font assets). */
function GateLabel({ label }: { label: string }) {
  const texture = useMemo(() => createLabelTexture(label), [label]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={[0, 1.3, 0.06]}>
      <planeGeometry args={[1.9, 0.475]} />
      <meshBasicMaterial
        map={texture}
        transparent
        toneMapped={false}
        onBeforeCompile={curvedWorldHook}
        customProgramCacheKey={curvedWorldCacheKey}
      />
    </mesh>
  );
}

function createLabelTexture(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;

  const context = canvas.getContext('2d');

  if (context) {
    context.fillStyle = 'rgba(255, 255, 255, 0.96)';
    context.fillRect(8, 24, 496, 80);

    let fontSize = 56;
    context.font = `700 ${fontSize}px system-ui, sans-serif`;

    while (context.measureText(text).width > 460 && fontSize > 24) {
      fontSize -= 4;
      context.font = `700 ${fontSize}px system-ui, sans-serif`;
    }

    context.fillStyle = '#0f172a';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 256, 64);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  return texture;
}
