import type { QuestionDTO } from '@langrush/shared';

/**
 * Temporary fixture so the Phase 3 arena can be developed before the Phase 4
 * lobby/socket flow feeds real questions into the store.
 */
export const DEMO_QUESTIONS: QuestionDTO[] = [
  {
    id: 'demo-1',
    setId: 'set-primary-animals',
    promptText: 'Which animal says "Meow"?',
    audioText: 'Which animal says meow?',
    imageUrl: null,
    options: ['Dog', 'Cat', 'Cow'],
    correctIndex: 1,
  },
  {
    id: 'demo-2',
    setId: 'set-primary-animals',
    promptText: 'Which animal is the King of the Jungle?',
    audioText: 'Which animal is the king of the jungle?',
    imageUrl: null,
    options: ['Lion', 'Fish', 'Bird'],
    correctIndex: 0,
  },
  {
    id: 'demo-3',
    setId: 'set-primary-animals',
    promptText: 'Which animal lives in water?',
    audioText: 'Which animal lives in water?',
    imageUrl: null,
    options: ['Cat', 'Dog', 'Fish'],
    correctIndex: 2,
  },
];
