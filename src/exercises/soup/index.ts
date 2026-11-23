import type { ExerciseModule } from '../types.ts';
import { generateSoup, SOUP_ID } from './generate.ts';
import { Soup } from './Soup.tsx';

export const soup: ExerciseModule = {
  id: SOUP_ID,
  // a daily treat: opens with unit 4, when many two-syllable words are readable
  requires: { skills: [], minGraphemes: 27, needs: ['image', 'syllables'] },
  generate: generateSoup,
  Component: Soup,
};
