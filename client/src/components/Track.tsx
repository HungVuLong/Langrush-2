import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { InstancedMesh, Object3D } from 'three';
import type { Group } from 'three';

import { curvedWorldCacheKey, curvedWorldHook } from '../game/curvedWorld';
import { feverSpeedMultiplier } from '../game/fever';
import { Scenery } from './Scenery';

const DASH_SPACING = 4;
const DASH_LENGTH = 2;
const DASH_WIDTH = 0.12;
const DASH_Z_FROM = -100;
const DASH_Z_TO = 20;
const DASH_X = 1.25;

const RAIL_X = 3.9;
const RAIL_LENGTH = 140;

function buildDashPositions(): number[] {
  const positions: number[] = [];

  for (let z = DASH_Z_FROM; z <= DASH_Z_TO; z += DASH_SPACING) {
    positions.push(z);
  }

  return positions;
}

const DASH_POSITIONS = buildDashPositions();
const DASH_INSTANCES = DASH_POSITIONS.length * 2;

interface TrackProps {
  speedRef: { current: number };
}

/**
 * The whole environment is 7 draw calls: grass, road, one instanced rail mesh,
 * one instanced dash mesh, plus three instanced meshes for trees and clouds.
 * Materials use the curved-world vertex hook for the toy-planet horizon.
 */
export function Track({ speedRef }: TrackProps) {
  const dashesRef = useRef<Group>(null);
  const dashMeshRef = useRef<InstancedMesh>(null);
  const railMeshRef = useRef<InstancedMesh>(null);
  const layoutDummy = useMemo(() => new Object3D(), []);

  useLayoutEffect(() => {
    const dashes = dashMeshRef.current;
    const rails = railMeshRef.current;

    if (!dashes || !rails) {
      return;
    }

    for (let index = 0; index < DASH_POSITIONS.length; index += 1) {
      const z = DASH_POSITIONS[index];

      layoutDummy.position.set(-DASH_X, 0.02, z);
      layoutDummy.rotation.set(0, 0, 0);
      layoutDummy.scale.set(1, 1, 1);
      layoutDummy.updateMatrix();
      dashes.setMatrixAt(index * 2, layoutDummy.matrix);

      layoutDummy.position.x = DASH_X;
      layoutDummy.updateMatrix();
      dashes.setMatrixAt(index * 2 + 1, layoutDummy.matrix);
    }

    dashes.instanceMatrix.needsUpdate = true;

    for (let index = 0; index < 2; index += 1) {
      layoutDummy.position.set(index === 0 ? -RAIL_X : RAIL_X, 0.05, -40);
      layoutDummy.rotation.set(0, 0, 0);
      layoutDummy.scale.set(1, 1, 1);
      layoutDummy.updateMatrix();
      rails.setMatrixAt(index, layoutDummy.matrix);
    }

    rails.instanceMatrix.needsUpdate = true;
  }, [layoutDummy]);

  useFrame((_, delta) => {
    const group = dashesRef.current;

    if (!group) {
      return;
    }

    const step =
      Math.min(delta, 0.1) * speedRef.current * feverSpeedMultiplier();
    group.position.z = (group.position.z + step) % DASH_SPACING;
  });

  return (
    <group>
      {/* Grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.21, -40]}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial
          color="#86efac"
          onBeforeCompile={curvedWorldHook}
          customProgramCacheKey={curvedWorldCacheKey}
        />
      </mesh>

      {/* Road slab */}
      <mesh position={[0, -0.1, -40]} receiveShadow={false} castShadow={false}>
        <boxGeometry args={[7.6, 0.2, 140]} />
        <meshStandardMaterial
          color="#334155"
          onBeforeCompile={curvedWorldHook}
          customProgramCacheKey={curvedWorldCacheKey}
        />
      </mesh>

      {/* Side rails: 2 instances, 1 draw call */}
      <instancedMesh
        ref={railMeshRef}
        args={[undefined, undefined, 2]}
        castShadow={false}
        receiveShadow={false}
      >
        <boxGeometry args={[0.25, 0.3, RAIL_LENGTH]} />
        <meshStandardMaterial
          color="#f8fafc"
          onBeforeCompile={curvedWorldHook}
          customProgramCacheKey={curvedWorldCacheKey}
        />
      </instancedMesh>

      {/* Scrolling lane dividers: 1 draw call for every dash on the track */}
      <group ref={dashesRef}>
        <instancedMesh
          ref={dashMeshRef}
          args={[undefined, undefined, DASH_INSTANCES]}
          castShadow={false}
          receiveShadow={false}
          frustumCulled={false}
        >
          <boxGeometry args={[DASH_WIDTH, 0.04, DASH_LENGTH]} />
          <meshStandardMaterial
            color="#e2e8f0"
            onBeforeCompile={curvedWorldHook}
            customProgramCacheKey={curvedWorldCacheKey}
          />
        </instancedMesh>
      </group>

      <Scenery speedRef={speedRef} />
    </group>
  );
}
