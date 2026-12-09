import { Canvas, useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { Group } from 'three';

import type { PlayerState } from '@langrush/shared';

import { PetModel } from './PetModel';
import { TextSprite } from './TextSprite';

interface PetStageProps {
  players: PlayerState[];
  highlightId?: string | null;
}

/** 3D grass stage for the lobby: pets stand in rows facing the camera. */
export function PetStage({ players, highlightId }: PetStageProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 3.5, 9.2], fov: 46 }}
      onCreated={({ camera }) => {
        camera.lookAt(0, 0.35, 0);
      }}
    >
      <color attach="background" args={['#93c5fd']} />
      <fog attach="fog" args={['#93c5fd', 16, 34]} />

      <ambientLight intensity={0.95} />
      <directionalLight position={[6, 12, 8]} intensity={1.5} />
      <directionalLight position={[-6, 6, -4]} intensity={0.4} />

      {/* Stage platform */}
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <cylinderGeometry args={[7.4, 7.8, 0.32, 48]} />
        <meshStandardMaterial color="#4ade80" />
      </mesh>

      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[5.9, 5.9, 0.04, 48]} />
        <meshStandardMaterial color="#86efac" />
      </mesh>

      {players.map((player, index) => (
        <StagePet
          key={player.id}
          player={player}
          index={index}
          total={players.length}
          highlight={player.id === highlightId}
        />
      ))}
    </Canvas>
  );
}

interface StagePetProps {
  player: PlayerState;
  index: number;
  total: number;
  highlight: boolean;
}

const SPACING = 2.6;
const ROW_SPACING = 2.3;

function StagePet({ player, index, total, highlight }: StagePetProps) {
  const groupRef = useRef<Group>(null);
  const row = Math.floor(index / 2);
  const column = index % 2;
  const totalRows = Math.max(1, Math.ceil(total / 2));
  const itemsInRow = Math.min(2, total - row * 2);
  const x = itemsInRow === 1 ? 0 : (column - 0.5) * SPACING;
  const z = (row - (totalRows - 1) / 2) * ROW_SPACING;
  const phase = index * 0.7;

  useFrame((state) => {
    const group = groupRef.current;

    if (!group) {
      return;
    }

    const time = state.clock.elapsedTime;
    group.position.y = Math.abs(Math.sin(time * 2.2 + phase)) * 0.16;
    // Keep the base Math.PI turn so pets face the camera; add a small sway.
    group.rotation.y = Math.PI + Math.sin(time * 0.9 + phase) * 0.12;
  });

  return (
    <group position={[x, 0, z]}>
      <group ref={groupRef} rotation={[0, Math.PI, 0]}>
        <group scale={highlight ? 1.05 : 0.95}>
          <PetModel petId={player.petId} />
        </group>
        <TextSprite
          text={player.nickname}
          position={[0, 2.05, 0]}
          scale={[2, 0.5, 1]}
          background={
            highlight ? 'rgba(14, 116, 144, 0.92)' : 'rgba(15, 23, 42, 0.78)'
          }
        />
      </group>

      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.95, 32]} />
        <meshStandardMaterial
          color={highlight ? '#fde047' : '#bbf7d0'}
          transparent
          opacity={highlight ? 0.85 : 0.55}
        />
      </mesh>
    </group>
  );
}
