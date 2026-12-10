import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, InstancedMesh, Object3D } from 'three';

import { curvedWorldCacheKey, curvedWorldHook } from '../game/curvedWorld';
import { feverSpeedMultiplier } from '../game/fever';

const TREES_PER_SIDE = 12;
const TREE_COUNT = TREES_PER_SIDE * 2;
const TREE_SPAN = 132;
const TREE_RECYCLE_Z = 16;

const CLOUD_COUNT = 8;
const CLOUD_SPAN = 190;
const CLOUD_RECYCLE_Z = 20;

const CANOPY_COLORS = ['#34d399', '#4ade80', '#22c55e'];

interface TreeField {
  z: Float32Array;
  x: Float32Array;
  scale: Float32Array;
  spin: Float32Array;
}

interface CloudField {
  z: Float32Array;
  x: Float32Array;
  y: Float32Array;
  scale: Float32Array;
}

interface SceneryProps {
  speedRef: { current: number };
}

function writeTreeMatrices(
  dummy: Object3D,
  trees: TreeField,
  index: number,
  trunk: InstancedMesh,
  canopy: InstancedMesh,
): void {
  const scale = trees.scale[index]!;

  dummy.position.set(trees.x[index]!, 0.75 * scale, trees.z[index]!);
  dummy.rotation.set(0, trees.spin[index]!, 0);
  dummy.scale.set(scale, scale, scale);
  dummy.updateMatrix();
  trunk.setMatrixAt(index, dummy.matrix);

  dummy.position.y = 1.9 * scale;
  dummy.updateMatrix();
  canopy.setMatrixAt(index, dummy.matrix);
}

/**
 * Roadside trees and clouds as two instanced meshes + one cloud mesh. Positions
 * live in preallocated typed arrays and recycle behind the camera, so a full
 * race never creates a mesh, vector or matrix.
 */
export function Scenery({ speedRef }: SceneryProps) {
  const trunkRef = useRef<InstancedMesh>(null);
  const canopyRef = useRef<InstancedMesh>(null);
  const cloudRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);

  const trees = useMemo<TreeField>(() => {
    const z = new Float32Array(TREE_COUNT);
    const x = new Float32Array(TREE_COUNT);
    const scale = new Float32Array(TREE_COUNT);
    const spin = new Float32Array(TREE_COUNT);

    for (let index = 0; index < TREE_COUNT; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2);

      z[index] = 14 - row * (TREE_SPAN / TREES_PER_SIDE) - Math.random() * 5;
      x[index] = side * (6.6 + Math.random() * 3.6);
      scale[index] = 0.85 + Math.random() * 0.7;
      spin[index] = Math.random() * Math.PI;
    }

    return { z, x, scale, spin };
  }, []);

  const clouds = useMemo<CloudField>(() => {
    const z = new Float32Array(CLOUD_COUNT);
    const x = new Float32Array(CLOUD_COUNT);
    const y = new Float32Array(CLOUD_COUNT);
    const scale = new Float32Array(CLOUD_COUNT);

    for (let index = 0; index < CLOUD_COUNT; index += 1) {
      z[index] = 8 - index * (CLOUD_SPAN / CLOUD_COUNT) - Math.random() * 12;
      x[index] = (Math.random() - 0.5) * 48;
      y[index] = 9 + Math.random() * 5;
      scale[index] = 1.5 + Math.random() * 1.7;
    }

    return { z, x, y, scale };
  }, []);

  useLayoutEffect(() => {
    const trunk = trunkRef.current;
    const canopy = canopyRef.current;
    const cloud = cloudRef.current;

    if (!trunk || !canopy || !cloud) {
      return;
    }

    const color = new Color();

    for (let index = 0; index < TREE_COUNT; index += 1) {
      writeTreeMatrices(dummy, trees, index, trunk, canopy);
      canopy.setColorAt(
        index,
        color.set(CANOPY_COLORS[index % CANOPY_COLORS.length]!),
      );
    }

    trunk.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;

    if (canopy.instanceColor) {
      canopy.instanceColor.needsUpdate = true;
    }

    for (let index = 0; index < CLOUD_COUNT; index += 1) {
      const scale = clouds.scale[index]!;

      dummy.position.set(clouds.x[index]!, clouds.y[index]!, clouds.z[index]!);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(scale * 1.9, scale * 0.75, scale);
      dummy.updateMatrix();
      cloud.setMatrixAt(index, dummy.matrix);
    }

    cloud.instanceMatrix.needsUpdate = true;
  }, [clouds, dummy, trees]);

  useFrame((_, delta) => {
    const trunk = trunkRef.current;
    const canopy = canopyRef.current;
    const cloud = cloudRef.current;

    if (!trunk || !canopy || !cloud) {
      return;
    }

    // Clamp so a background tab does not teleport the scenery.
    const step =
      Math.min(delta, 0.1) * speedRef.current * feverSpeedMultiplier();

    for (let index = 0; index < TREE_COUNT; index += 1) {
      let z = trees.z[index]! + step;

      if (z > TREE_RECYCLE_Z) {
        z -= TREE_SPAN;
        trees.x[index] =
          (index % 2 === 0 ? -1 : 1) * (6.6 + Math.random() * 3.6);
        trees.scale[index] = 0.85 + Math.random() * 0.7;
        trees.spin[index] = Math.random() * Math.PI;
      }

      trees.z[index] = z;
      writeTreeMatrices(dummy, trees, index, trunk, canopy);
    }

    trunk.instanceMatrix.needsUpdate = true;
    canopy.instanceMatrix.needsUpdate = true;

    const cloudStep = step * 0.12;

    for (let index = 0; index < CLOUD_COUNT; index += 1) {
      let z = clouds.z[index]! + cloudStep;

      if (z > CLOUD_RECYCLE_Z) {
        z -= CLOUD_SPAN;
        clouds.x[index] = (Math.random() - 0.5) * 48;
        clouds.y[index] = 9 + Math.random() * 5;
      }

      clouds.z[index] = z;

      const scale = clouds.scale[index]!;

      dummy.position.set(clouds.x[index]!, clouds.y[index]!, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(scale * 1.9, scale * 0.75, scale);
      dummy.updateMatrix();
      cloud.setMatrixAt(index, dummy.matrix);
    }

    cloud.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, TREE_COUNT]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.13, 0.19, 1.5, 6]} />
        <meshStandardMaterial
          color="#a16207"
          flatShading
          onBeforeCompile={curvedWorldHook}
          customProgramCacheKey={curvedWorldCacheKey}
        />
      </instancedMesh>

      <instancedMesh
        ref={canopyRef}
        args={[undefined, undefined, TREE_COUNT]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[1.05, 0]} />
        <meshStandardMaterial
          color="#ffffff"
          flatShading
          onBeforeCompile={curvedWorldHook}
          customProgramCacheKey={curvedWorldCacheKey}
        />
      </instancedMesh>

      <instancedMesh
        ref={cloudRef}
        args={[undefined, undefined, CLOUD_COUNT]}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      >
        <icosahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color="#f8fafc"
          onBeforeCompile={curvedWorldHook}
          customProgramCacheKey={curvedWorldCacheKey}
        />
      </instancedMesh>
    </group>
  );
}
