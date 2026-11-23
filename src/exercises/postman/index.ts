import type { ExerciseModule } from '../types.ts';
import { generatePostman, POSTMAN_ID } from './generate.ts';
import { Postman } from './Postman.tsx';

export const postman: ExerciseModule = {
  id: POSTMAN_ID,
  // a daily treat: opens with unit 3 (ου), when there are words enough to deliver
  requires: { skills: [], minGraphemes: 18, needs: ['image'] },
  generate: generatePostman,
  Component: Postman,
};
