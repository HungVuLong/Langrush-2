import type { Lane } from '@langrush/shared';

export type LaneIndex = 0 | 1 | 2;

/** Lane X coordinates required by docs/requirements.md §1.3. */
export const LANE_X: Record<Lane, number> = {
  left: -2.5,
  center: 0,
  right: 2.5,
};

export const BASE_SPEED = 10;
export const MAX_SPEED = 18;
export const BOOST_FACTOR = 1.08;

export const SPAWN_Z = -60;
export const GATE_COLLISION_Z = 0.8;

export const STUN_MS = 1000;
export const SWIPE_THRESHOLD = 30;
/** Lane-change animation lock so rapid taps queue at most one step. */
export const LANE_LOCK_MS = 150;

export function laneIndex(lane: Lane): LaneIndex {
  if (lane === 'left') {
    return 0;
  }

  if (lane === 'right') {
    return 2;
  }

  return 1;
}

export function laneFromIndex(index: number): Lane {
  if (index <= 0) {
    return 'left';
  }

  if (index >= 2) {
    return 'right';
  }

  return 'center';
}

export function laneX(lane: Lane): number {
  return LANE_X[lane];
}

export function laneColor(index: number): string {
  if (index === 0) {
    return '#38bdf8';
  }

  if (index === 2) {
    return '#a78bfa';
  }

  return '#fbbf24';
}
