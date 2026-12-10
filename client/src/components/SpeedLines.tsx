import { useEffect, useRef } from 'react';

import { useGameStore } from '../store/useGameStore';

/**
 * CSS-only anime speed lines around the track edges. The store subscription
 * toggles a data attribute, so combo changes never re-render React.
 */
export function SpeedLines() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      const { combo, phase } = useGameStore.getState();

      if (ref.current) {
        ref.current.dataset.active =
          phase === 'racing' && combo >= 2 ? 'true' : 'false';
      }
    };

    sync();

    return useGameStore.subscribe(sync);
  }, []);

  return <div ref={ref} className="speed-lines" aria-hidden="true" />;
}
