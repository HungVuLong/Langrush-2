import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';

declare global {
  interface Window {
    /** Dev-only perf snapshot used while tuning Phase 7 draw calls. */
    __langrushPerf?: { calls: number; triangles: number; fps: number };
  }
}

interface PerfProbeProps {
  /** Written to `window.__langrushPerf` every frame in development only. */
  enabled?: boolean;
}

/**
 * Development-only draw-call/FPS probe. Rendering stays untouched in production
 * builds because Vite strips the branch behind `import.meta.env.DEV`.
 */
export function PerfProbe({ enabled = true }: PerfProbeProps) {
  const fpsRef = useRef(60);

  useFrame((state, delta) => {
    if (!import.meta.env.DEV || !enabled) {
      return;
    }

    const instantaneous = delta > 0 ? 1 / delta : 0;
    fpsRef.current += (instantaneous - fpsRef.current) * 0.05;

    window.__langrushPerf = {
      calls: state.gl.info.render.calls,
      triangles: state.gl.info.render.triangles,
      fps: Math.round(fpsRef.current),
    };
  });

  return null;
}
