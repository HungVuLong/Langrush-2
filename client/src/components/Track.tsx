import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group } from 'three';

const DASH_SPACING = 4;
const DASH_LENGTH = 2;

interface TrackProps {
  speedRef: { current: number };
}

export function Track({ speedRef }: TrackProps) {
  const dashesRef = useRef<Group>(null);

  const dashPositions = useMemo(() => {
    const positions: number[] = [];

    for (let z = -100; z <= 20; z += DASH_SPACING) {
      positions.push(z);
    }

    return positions;
  }, []);

  useFrame((_, delta) => {
    const group = dashesRef.current;

    if (!group) {
      return;
    }

    const step = Math.min(delta, 0.1) * speedRef.current;
    group.position.z = (group.position.z + step) % DASH_SPACING;
  });

  return (
    <group>
      {/* Grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.21, -40]}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#86efac" />
      </mesh>

      {/* Road slab */}
      <mesh position={[0, -0.1, -40]}>
        <boxGeometry args={[7.6, 0.2, 140]} />
        <meshStandardMaterial color="#334155" />
      </mesh>

      {/* Side rails */}
      <mesh position={[-3.9, 0.05, -40]}>
        <boxGeometry args={[0.25, 0.3, 140]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      <mesh position={[3.9, 0.05, -40]}>
        <boxGeometry args={[0.25, 0.3, 140]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>

      {/* Scrolling lane dividers */}
      <group ref={dashesRef}>
        {dashPositions.map((z) => (
          <group key={z} position={[0, 0.02, z]}>
            <mesh position={[-1.25, 0, 0]}>
              <boxGeometry args={[0.12, 0.04, DASH_LENGTH]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
            <mesh position={[1.25, 0, 0]}>
              <boxGeometry args={[0.12, 0.04, DASH_LENGTH]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
