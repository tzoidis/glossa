import type { ExerciseModule } from '../types.ts';
import { Bush } from './Bush.tsx';
import { BUSH_ID, generateBush } from './generate.ts';

export const bush: ExerciseModule = {
  id: BUSH_ID,
  // needs a few words with pictures: generate hides it until there are three
  requires: { skills: [], minGraphemes: 4, needs: ['image'] },
  generate: generateBush,
  Component: Bush,
};
