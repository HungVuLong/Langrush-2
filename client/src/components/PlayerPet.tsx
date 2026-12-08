import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { MathUtils } from 'three';
import type { Group } from 'three';

import type { Lane } from '@langrush/shared';

import { laneX } from '../game/constants';

interface PlayerPetProps {
  lane: Lane;
  stunned: boolean;
  petId?: string;
}

const PET_COLORS: Record<string, { body: string; accent: string }> = {
  'pet-fox': { body: '#f97316', accent: '#fed7aa' },
  'pet-bunny': { body: '#f8fafc', accent: '#fda4af' },
  'pet-dino': { body: '#22c55e', accent: '#bbf7d0' },
};

const DEFAULT_COLORS = { body: '#0ea5e9', accent: '#bae6fd' };

export function PlayerPet({ lane, stunned, petId }: PlayerPetProps) {
  const groupRef = useRef<Group>(null);
  const colors = (petId ? PET_COLORS[petId] : undefined) ?? DEFAULT_COLORS;

  useFrame((state, delta) => {
    const group = groupRef.current;

    if (!group) {
      return;
    }

    const time = state.clock.elapsedTime;
    const targetX = laneX(lane);
    const x = MathUtils.damp(group.position.x, targetX, 12, delta);
    group.position.x = x;

    // Lean into the lane change.
    const lean = MathUtils.clamp((targetX - x) * 0.5, -0.4, 0.4);
    group.rotation.y = MathUtils.damp(group.rotation.y, lean, 12, delta);

    if (stunned) {
      group.rotation.z = Math.sin(time * 28) * 0.18;
      group.position.y = 0;
    } else {
      group.rotation.z = MathUtils.damp(group.rotation.z, 0, 12, delta);
      group.position.y = Math.abs(Math.sin(time * 12)) * 0.05;
    }
  });

  return (
    <group ref={groupRef} position={[laneX(lane), 0, 0]}>
      {/* Body */}
      <mesh position={[0, 0.75, 0]}>
        <boxGeometry args={[0.9, 0.7, 1.2]} />
        <meshStandardMaterial color={colors.body} />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.15, -0.75]}>
        <boxGeometry args={[0.65, 0.6, 0.6]} />
        <meshStandardMaterial color={colors.body} />
      </mesh>

      {/* Ears */}
      <mesh position={[-0.2, 1.55, -0.75]}>
        <boxGeometry args={[0.15, 0.3, 0.12]} />
        <meshStandardMaterial color={colors.accent} />
      </mesh>
      <mesh position={[0.2, 1.55, -0.75]}>
        <boxGeometry args={[0.15, 0.3, 0.12]} />
        <meshStandardMaterial color={colors.accent} />
      </mesh>

      {/* Eyes */}
      <mesh position={[-0.18, 1.2, -1.06]}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.18, 1.2, -1.06]}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>

      {/* Legs */}
      {[-0.3, 0.3].map((x) =>
        [-0.35, 0.35].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.25, z]}>
            <boxGeometry args={[0.16, 0.5, 0.16]} />
            <meshStandardMaterial color={colors.accent} />
          </mesh>
        )),
      )}

      {/* Tail */}
      <mesh position={[0, 1, 0.72]} rotation={[0.8, 0, 0]}>
        <cylinderGeometry args={[0.07, 0.1, 0.55, 8]} />
        <meshStandardMaterial color={colors.accent} />
      </mesh>
    </group>
  );
}
