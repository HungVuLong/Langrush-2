import { Canvas } from '@react-three/fiber';

export default function App() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-sky-50 p-6 text-center">
      <header>
        <h1 className="text-4xl font-extrabold tracking-tight text-sky-600">
          LangRush
        </h1>
        <p className="mt-2 text-slate-600">
          Đua ngôn ngữ 3D cho học sinh Tiểu học &amp; THCS
        </p>
      </header>

      <div className="h-64 w-full max-w-xl overflow-hidden rounded-3xl bg-sky-100 shadow-inner">
        <Canvas camera={{ position: [3, 3, 5], fov: 45 }}>
          <ambientLight intensity={0.8} />
          <directionalLight position={[5, 8, 5]} intensity={1.2} />

          <mesh rotation={[0.4, 0.6, 0]}>
            <boxGeometry args={[1.5, 1.5, 1.5]} />
            <meshStandardMaterial color="#0ea5e9" />
          </mesh>

          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.2, 0]}>
            <planeGeometry args={[10, 10]} />
            <meshStandardMaterial color="#bbf7d0" />
          </mesh>
        </Canvas>
      </div>

      <p className="max-w-xl text-sm text-slate-500">
        Phase 3 setup hoàn tất: Vite + React + TypeScript + Tailwind CSS +
        Zustand + React Three Fiber.
      </p>
    </main>
  );
}
