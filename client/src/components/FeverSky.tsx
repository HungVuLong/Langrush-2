import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, MathUtils } from 'three';
import type { Fog } from 'three';

import { useGameStore } from '../store/useGameStore';

const DAY_SKY = new Color('#bae6fd');
const FEVER_SKY = new Color('#fb7185');
const DAY_FOG = new Color('#bae6fd');
const FEVER_FOG = new Color('#fdba74');

/**
 * Phase 8 Fever Rush finale: lerps the sky/fog towards a sunset gradient during
 * the last 10 seconds and eases back afterwards. Only two colour copies run per
 * frame, so it costs effectively nothing.
 */
export function FeverSky() {
  const feverRef = useRef(0);
  const scratch = useMemo(() => new Color(), []);

  useFrame(({ scene }, delta) => {
    const { feverEndsAt } = useGameStore.getState();
    const active = feverEndsAt !== null && Date.now() < feverEndsAt ? 1 : 0;

    feverRef.current = MathUtils.damp(feverRef.current, active, 2.2, delta);
    const k = feverRef.current;

    if (scene.background instanceof Color) {
      scene.background.copy(scratch.copy(DAY_SKY).lerp(FEVER_SKY, k));
    }

    const fog = scene.fog as Fog | null;

    if (fog) {
      fog.color.copy(scratch.copy(DAY_FOG).lerp(FEVER_FOG, k));
    }
  });

  return null;
}
