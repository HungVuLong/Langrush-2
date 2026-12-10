import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { MathUtils } from 'three';
import type { Group } from 'three';

import { laneX } from '../game/constants';
import { useGameStore } from '../store/useGameStore';
import { PetModel } from './PetModel';

interface PlayerPetProps {
  stunned: boolean;
  petId?: string;
}

const STUN_SCALE_X = 1.08;
const STUN_SCALE_Y = 0.84;

/**
 * Lane, combo and speed are read straight from the store inside `useFrame`, so
 * switching lanes or answering never re-renders the React tree.
 *
 * Juice: squash-and-stretch on the bob + combo pop, yaw/roll lean into turns.
 */
export function PlayerPet({ stunned, petId }: PlayerPetProps) {
  const groupRef = useRef<Group>(null);
  const popRef = useRef(0);
  const lastComboRef = useRef(0);
  const stunnedRef = useRef(stunned);

  stunnedRef.current = stunned;

  useFrame((state, delta) => {
    const group = groupRef.current;

    if (!group) {
      return;
    }

    const time = state.clock.elapsedTime;
    const combo = useGameStore.getState().combo;
    const targetX = laneX(useGameStore.getState().lane);
    const previousX = group.position.x;
    const x = MathUtils.damp(previousX, targetX, 12, delta);
    const lateralSpeed = delta > 0 ? (x - previousX) / delta : 0;

    group.position.x = x;

    if (combo > lastComboRef.current) {
      popRef.current = 1;
    }

    lastComboRef.current = combo;
    popRef.current = Math.max(0, popRef.current - delta * 3.2);

    // Yaw into the turn, roll the body like a toy carving a corner.
    group.rotation.y = MathUtils.damp(
      group.rotation.y,
      MathUtils.clamp(-lateralSpeed * 0.12, -0.45, 0.45),
      14,
      delta,
    );
    group.rotation.z = MathUtils.damp(
      group.rotation.z,
      MathUtils.clamp(-lateralSpeed * 0.09, -0.3, 0.3),
      14,
      delta,
    );

    if (stunnedRef.current) {
      group.rotation.z = Math.sin(time * 26) * 0.2;
      group.position.y = 0;
      group.scale.set(STUN_SCALE_X, STUN_SCALE_Y, STUN_SCALE_X);
      return;
    }

    const pop = Math.sin(popRef.current * Math.PI);
    const bob = Math.abs(Math.sin(time * 12)) * 0.04;
    const stretch = 1 + pop * 0.2 + bob * 0.8;
    const squash = 1 / Math.sqrt(stretch);

    group.position.y = bob;
    group.scale.set(squash, stretch, squash);
  });

  return (
    <group ref={groupRef} position={[laneX(useGameStore.getState().lane), 0, 0]}>
      <PetModel petId={petId} />
    </group>
  );
}
