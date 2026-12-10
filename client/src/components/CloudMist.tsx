import { useEffect, useRef, useState } from 'react';

import { useGameStore } from '../store/useGameStore';

/**
 * Harmless cartoon cloud mist dropped by a combo-x3 rival. It covers the
 * screen until tapped/clicked, then pops away. Only mounts for the player who
 * received it, so it never adds frames to the 3D canvas.
 */
export function CloudMist() {
  const incoming = useGameStore((state) => state.incomingCloud);
  const [popping, setPopping] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setPopping(false);
  }, [incoming?.cloudId]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    },
    [],
  );

  if (!incoming) {
    return null;
  }

  const pop = () => {
    if (popping) {
      return;
    }

    setPopping(true);
    timerRef.current = window.setTimeout(() => {
      useGameStore.getState().popCloud();
      timerRef.current = null;
    }, 220);
  };

  return (
    <button
      type="button"
      onClick={pop}
      data-popping={popping ? 'true' : 'false'}
      className="cloud-mist absolute inset-0 z-20 flex cursor-pointer items-center justify-center border-0 bg-transparent p-4"
      aria-label="Xóa mây mù"
    >
      <span className="cloud-mist-body relative flex flex-col items-center gap-1">
        <span className="text-6xl sm:text-7xl" aria-hidden="true">
          ☁️
        </span>
        <span className="rounded-full bg-white/85 px-4 py-1.5 text-sm font-black text-sky-700 shadow">
          {incoming.fromNickname} thả mây mù! Chạm để xóa
        </span>
      </span>
    </button>
  );
}
