import { useGameStore } from '../store/useGameStore';

/** Phase 8 Fever Rush tuning; mirrored from the server finale. */
export const FEVER_SPEED_FACTOR = 1.3;

/** Gates spawn closer during the finale so answers come rapid-fire. */
export const FEVER_GATE_SCALE = 0.62;

/** Cloud Mist power-up: unlocked at combo x3, 8s cooldown (server-matched). */
export const CLOUD_COMBO_REQUIRED = 3;
export const CLOUD_COOLDOWN_MS = 8_000;

export function isFeverNow(): boolean {
  const endsAt = useGameStore.getState().feverEndsAt;

  return endsAt !== null && Date.now() < endsAt;
}

export function feverSpeedMultiplier(): number {
  return isFeverNow() ? FEVER_SPEED_FACTOR : 1;
}

/** Seconds left in the finale, or 0 when it is not running. */
export function feverSecondsLeft(): number {
  const endsAt = useGameStore.getState().feverEndsAt;

  if (endsAt === null) {
    return 0;
  }

  return Math.max(0, (endsAt - Date.now()) / 1000);
}
