import { useEffect } from 'react';

import { RaceScene } from './components/RaceScene';
import { DEMO_QUESTIONS } from './game/demoQuestions';
import { useGameStore } from './store/useGameStore';

export default function App() {
  useEffect(() => {
    const store = useGameStore.getState();

    if (store.questions.length === 0) {
      store.setQuestions(DEMO_QUESTIONS);
    }

    store.startRace();
  }, []);

  return <RaceScene />;
}
