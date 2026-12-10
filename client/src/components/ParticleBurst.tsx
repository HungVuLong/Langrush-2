import { useFrame } from '@react-three/fiber';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import {
  BufferGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
} from 'three';

const PARTICLE_COUNT = 26;
const PARTICLE_LIFE = 0.62;
const GRAVITY = 9.5;

export interface ParticleBurstHandle {
  /** Fires the whole pool from `x` at gate height. */
  burst: (x: number, color: string) => void;
}

interface BurstPool {
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  vz: Float32Array;
  life: Float32Array;
}

/**
 * Pooled 3D confetti burst: 26 instances in one draw call. Every particle and
 * matrix lives in preallocated memory, so answering a question never allocates.
 */
export const ParticleBurst = forwardRef<ParticleBurstHandle>(
  function ParticleBurst(_props, ref) {
    const meshRef = useRef<InstancedMesh<BufferGeometry, MeshBasicMaterial>>(
      null,
    );
    const dummy = useMemo(() => new Object3D(), []);
    const activeRef = useRef(false);

    const pool = useMemo<BurstPool>(
      () => ({
        x: new Float32Array(PARTICLE_COUNT),
        y: new Float32Array(PARTICLE_COUNT),
        z: new Float32Array(PARTICLE_COUNT),
        vx: new Float32Array(PARTICLE_COUNT),
        vy: new Float32Array(PARTICLE_COUNT),
        vz: new Float32Array(PARTICLE_COUNT),
        life: new Float32Array(PARTICLE_COUNT),
      }),
      [],
    );

    // Start hidden: every instance is scaled to zero until the first burst.
    useEffect(() => {
      const mesh = meshRef.current;

      if (!mesh) {
        return;
      }

      dummy.position.set(0, -60, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();

      for (let index = 0; index < PARTICLE_COUNT; index += 1) {
        mesh.setMatrixAt(index, dummy.matrix);
      }

      mesh.instanceMatrix.needsUpdate = true;
    }, [dummy]);

    useImperativeHandle(
      ref,
      () => ({
        burst: (x, color) => {
          const mesh = meshRef.current;

          if (mesh) {
            mesh.material.color.set(color);
          }

          for (let index = 0; index < PARTICLE_COUNT; index += 1) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2.2 + Math.random() * 3.8;

            pool.x[index] = x;
            pool.y[index] = 1.45;
            pool.z[index] = 0.35;
            pool.vx[index] = Math.cos(angle) * speed;
            pool.vz[index] = Math.sin(angle) * speed * 0.7;
            pool.vy[index] = 3 + Math.random() * 3.6;
            pool.life[index] = PARTICLE_LIFE * (0.6 + Math.random() * 0.7);
          }

          activeRef.current = true;
        },
      }),
      [pool],
    );

    useFrame((_, delta) => {
      const mesh = meshRef.current;

      if (!mesh || !activeRef.current) {
        return;
      }

      const dt = Math.min(delta, 0.05);
      let alive = false;

      for (let index = 0; index < PARTICLE_COUNT; index += 1) {
        const life = pool.life[index]!;

        if (life <= 0) {
          dummy.position.set(0, -60, 0);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          mesh.setMatrixAt(index, dummy.matrix);
          continue;
        }

        const remaining = Math.max(0, life - dt);

        pool.life[index] = remaining;
        pool.x[index] = pool.x[index]! + pool.vx[index]! * dt;
        pool.y[index] = pool.y[index]! + pool.vy[index]! * dt;
        pool.z[index] = pool.z[index]! + pool.vz[index]! * dt;
        pool.vy[index] = pool.vy[index]! - GRAVITY * dt;

        dummy.position.set(pool.x[index]!, pool.y[index]!, pool.z[index]!);
        dummy.rotation.set(remaining * 8, remaining * 6, 0);
        dummy.scale.setScalar(0.07 + remaining * 0.4);
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);

        if (remaining > 0) {
          alive = true;
        }
      }

      mesh.instanceMatrix.needsUpdate = true;

      if (!alive) {
        activeRef.current = false;
      }
    });

    return (
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, PARTICLE_COUNT]}
        frustumCulled={false}
        castShadow={false}
        receiveShadow={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#22c55e" toneMapped={false} />
      </instancedMesh>
    );
  },
);
