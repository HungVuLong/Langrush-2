import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { MathUtils } from 'three';
import type { Group } from 'three';

import type { Lane } from '@langrush/shared';

import { laneX } from '../game/constants';
import { PetModel } from './PetModel';

interface PlayerPetProps {
  lane: Lane;
  stunned: boolean;
  petId?: string;
}

export function PlayerPet({ lane, stunned, petId }: PlayerPetProps) {
  const groupRef = useRef<Group>(null);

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
      <PetModel petId={petId} />
    </group>
  );
}
