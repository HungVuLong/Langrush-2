import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';
import './index.css';
import { useGameStore } from './store/useGameStore';

// Dev-only handle for debugging race state from the browser console.
if (import.meta.env.DEV) {
  (window as unknown as { __gameStore?: typeof useGameStore }).__gameStore =
    useGameStore;
}

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root element #root not found');
}

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
