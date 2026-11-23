import type { ExerciseModule } from '../types.ts';
import { generateWordPairs, WORD_PAIRS_ID } from './generate.ts';
import { WordPairs } from './WordPairs.tsx';

export const wordPairs: ExerciseModule = {
  id: WORD_PAIRS_ID,
  // a daily treat: opens at λ, when the class reads some fifty pictured words
  requires: { skills: [], minGraphemes: 13, needs: ['image'] },
  generate: generateWordPairs,
  Component: WordPairs,
};
