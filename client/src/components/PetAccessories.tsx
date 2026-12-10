import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

import { getMatcap } from '../game/matcaps';
import { getPet } from '../game/pets';
import { useGameStore } from '../store/useGameStore';

interface PetAccessoriesProps {
  petId?: string;
}

/**
 * Phase 8 combo evolution, rendered once and toggled by visibility:
 *   combo 0–2 → base pet only
 *   combo 3–5 → Junior: glowing speed trail
 *   combo 6+  → Evolved: wings + pulsing aura ring
 *
 * Tier changes happen inside `useFrame`, so evolving never re-renders React.
 */
export function PetAccessories({ petId }: PetAccessoriesProps) {
  const { accent } = getPet(petId);
  const accentMatcap = getMatcap(accent);

  const trailRef = useRef<Group>(null);
  const wingsRef = useRef<Group>(null);
  const auraRef = useRef<Group>(null);
  const tierRef = useRef(-1);

  useFrame((state) => {
    const combo = useGameStore.getState().combo;
    const tier = combo >= 6 ? 2 : combo >= 3 ? 1 : 0;
    const time = state.clock.elapsedTime;

    if (tier !== tierRef.current) {
      tierRef.current = tier;

      if (trailRef.current) {
        trailRef.current.visible = tier >= 1;
      }

      if (wingsRef.current) {
        wingsRef.current.visible = tier >= 2;
      }

      if (auraRef.current) {
        auraRef.current.visible = tier >= 2;
      }
    }

    if (trailRef.current) {
      trailRef.current.rotation.z = Math.sin(time * 9) * 0.12;
      trailRef.current.position.x = Math.sin(time * 11) * 0.06;
    }

    if (wingsRef.current) {
      // Flap the two wing groups outward/inward.
      wingsRef.current.children[0]?.rotation.set(
        0,
        Math.sin(time * 10) * 0.35,
        -0.35 - Math.sin(time * 10) * 0.25,
      );
      wingsRef.current.children[1]?.rotation.set(
        0,
        -Math.sin(time * 10) * 0.35,
        0.35 + Math.sin(time * 10) * 0.25,
      );
    }

    if (auraRef.current) {
      auraRef.current.rotation.z = time * 1.4;
      const pulse = 1 + Math.sin(time * 6) * 0.06;
      auraRef.current.scale.set(pulse, 1, pulse);
    }
  });

  return (
    <>
      {/* Junior tier: speed trail behind the pet */}
      <group ref={trailRef} visible={false} position={[0, 0.7, 0.85]}>
        {[0.6, 0.95, 1.3].map((z, index) => (
          <mesh key={`trail-${z}`} position={[0, 0, z]} castShadow={false}>
            <boxGeometry args={[0.42 - index * 0.08, 0.18, 0.28]} />
            <meshBasicMaterial
              color={accent}
              transparent
              opacity={0.42 - index * 0.1}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Evolved tier: two flapping wings */}
      <group ref={wingsRef} visible={false} position={[0, 1.05, 0.1]}>
        <mesh position={[-0.62, 0, 0]} castShadow={false}>
          <boxGeometry args={[0.5, 0.08, 0.72]} />
          <meshMatcapMaterial matcap={accentMatcap} />
        </mesh>
        <mesh position={[0.62, 0, 0]} castShadow={false}>
          <boxGeometry args={[0.5, 0.08, 0.72]} />
          <meshMatcapMaterial matcap={accentMatcap} />
        </mesh>
      </group>

      {/* Evolved tier: aura ring at the feet */}
      <group ref={auraRef} visible={false} position={[0, 0.06, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow={false}>
          <torusGeometry args={[0.85, 0.07, 6, 22]} />
          <meshBasicMaterial
            color={accent}
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>
      </group>
    </>
  );
}
