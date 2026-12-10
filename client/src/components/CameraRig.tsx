import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import type { PerspectiveCamera } from 'three';

import { useGameStore } from '../store/useGameStore';

const BASE_FOV = 60;
const BOOST_FOV = 72;

/**
 * Widens the field of view while a combo is running, then eases back to 60.
 * Runs outside React state so a combo never re-renders the scene graph.
 */
export function CameraRig() {
  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;

    if (!('fov' in camera)) {
      return;
    }

    const { combo, phase } = useGameStore.getState();
    const boost =
      phase === 'racing' ? MathUtils.clamp((combo - 1) / 4, 0, 1) : 0;
    const target = BASE_FOV + (BOOST_FOV - BASE_FOV) * boost;
    const next = MathUtils.damp(camera.fov, target, 3.5, delta);

    if (Math.abs(next - camera.fov) > 0.01) {
      camera.fov = next;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
