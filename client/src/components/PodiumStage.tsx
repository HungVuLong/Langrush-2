import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

import type { PodiumEntry } from '@langrush/shared';

import { getPet } from '../game/pets';
import { PetModel } from './PetModel';
import { TextSprite } from './TextSprite';

interface PodiumStageProps {
  entries: PodiumEntry[];
}

const FALLBACK_SLOT = {
  x: 0,
  height: 0.55,
  color: '#d97706',
  medal: '🏅',
};

const SLOTS: Record<
  number,
  { x: number; height: number; color: string; medal: string }
> = {
  1: { x: 0, height: 1.15, color: '#facc15', medal: '🥇' },
  2: { x: -2.55, height: 0.8, color: '#cbd5e1', medal: '🥈' },
  3: { x: 2.55, height: 0.55, color: '#d97706', medal: '🥉' },
};

/** 3D Top-3 stage: one pedestal per rank, pet standing on top. */
export function PodiumStage({ entries }: PodiumStageProps) {
  const top3 = entries.filter((entry) => entry.rank <= 3);

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 3.7, 9.4], fov: 44 }}
      onCreated={({ camera }) => {
        camera.lookAt(0, 1.6, 0);
      }}
    >
      <color attach="background" args={['#0f172a']} />
      <fog attach="fog" args={['#0f172a', 16, 40]} />

      <ambientLight intensity={0.8} />
      <directionalLight position={[5, 11, 8]} intensity={1.7} />
      <pointLight position={[-7, 4, 4]} intensity={28} color="#38bdf8" />
      <pointLight position={[7, 4, 4]} intensity={28} color="#f472b6" />

      {/* Stage floor */}
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[6.6, 6.9, 0.34, 56]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>

      <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.9, 6.5, 56]} />
        <meshBasicMaterial color="#0ea5e9" transparent opacity={0.12} />
      </mesh>

      {top3.map((entry) => (
        <PodiumSlot key={entry.playerId} entry={entry} />
      ))}
    </Canvas>
  );
}

function PodiumSlot({ entry }: { entry: PodiumEntry }) {
  const petRef = useRef<Group>(null);
  const slot = SLOTS[entry.rank] ?? FALLBACK_SLOT;
  const pet = getPet(entry.petId);

  useFrame((state) => {
    const group = petRef.current;

    if (!group) {
      return;
    }

    const time = state.clock.elapsedTime;
    group.position.y = slot.height + 0.08 + Math.abs(Math.sin(time * 2)) * 0.08;

    if (entry.rank === 1) {
      group.rotation.y = Math.PI + Math.sin(time * 0.8) * 0.25;
    }
  });

  return (
    <group position={[slot.x, 0, 0]}>
      {/* Pedestal */}
      <mesh position={[0, slot.height / 2, 0]}>
        <cylinderGeometry args={[1.18, 1.28, slot.height, 32]} />
        <meshStandardMaterial color={slot.color} />
      </mesh>

      <mesh position={[0, slot.height + 0.02, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 0.08, 32]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>

      {/* Rank number on the pedestal */}
      <TextSprite
        text={`${entry.rank}`}
        position={[0, slot.height * 0.55, 1.29]}
        scale={[0.7, 0.7, 1]}
        background="rgba(15, 23, 42, 0.35)"
        fontSize={110}
      />

      <group
        ref={petRef}
        position={[0, slot.height + 0.08, 0]}
        rotation={[0, Math.PI, 0]}
      >
        <group scale={entry.rank === 1 ? 1.2 : 1.05}>
          <PetModel petId={entry.petId} />
        </group>
      </group>

      <TextSprite
        text={`${slot.medal} ${entry.nickname}`}
        position={[0, slot.height + 2.75, 0]}
        scale={[2.8, 0.7, 1]}
        background="rgba(255, 255, 255, 0.94)"
        color="#0f172a"
      />

      <TextSprite
        text={`${pet.emoji} ${entry.score} điểm`}
        position={[0, slot.height + 2.05, 0]}
        scale={[2.1, 0.5, 1]}
        background="rgba(15, 23, 42, 0.6)"
        fontSize={56}
      />
    </group>
  );
}
