import { Navigate, Route, Routes } from 'react-router-dom';

import { SocketBridge } from './components/SocketBridge';
import { CreateSetPage } from './pages/CreateSet';
import { HomePage } from './pages/Home';
import { LobbyPage } from './pages/Lobby';
import { PodiumPage } from './pages/Podium';
import { RacePage } from './pages/Race';

export default function App() {
  return (
    <div className="h-full w-full">
      <SocketBridge />

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create-set" element={<CreateSetPage />} />
        <Route path="/lobby/:pin" element={<LobbyPage />} />
        <Route path="/race/:pin" element={<RacePage />} />
        <Route path="/podium/:pin" element={<PodiumPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
