// «Ο ταχυδρόμος» (village review, phase 3): the hedgehog brings letters. Each
// envelope has a word written on it; the houses show who lives there in their
// window. The child reads the envelope and takes it (drag or tap) to the right house.
// Nothing is said before the child tries: the envelope is the reading. After a wrong
// house the word is heard slowly; after a second one the right house glows.
// Levels: 1 three houses; 2 three houses, two of them starting alike; 3 four houses,
// two pairs starting alike where the letters allow, so the first letter is not enough.

import { shuffle } from '../../engine/rng.ts';
import type { Round, Word } from '../../engine/types.ts';
import { distinctPictures, isReadable, NotEnoughContent, wordGraphemes } from '../pool.ts';
import type { GenerateContext } from '../types.ts';
import { orderedWords } from '../wordPairs/generate.ts';

export const POSTMAN_ID = 'postman';
/** streets a day */
export const STREETS = 2;

export interface PostHouse {
  wordId: string;
  text: string;
  imageId: string;
}

export interface PostmanItem {
  houses: PostHouse[];
  /** the envelopes, in the order they come: indexes into houses */
  letters: number[];
}

/** `size` words from `ordered` starting at `from`, with up to `pairs` pairs that start alike. */
export function streetOf(ordered: Word[], from: number, size: number, pairs: number): Word[] {
  const chosen: Word[] = [];
  const add = (w: Word | undefined) => w && !chosen.some((c) => c.id === w.id) && chosen.push(w);
  for (let k = 0; chosen.length < size && k < ordered.length; k++) {
    const w = ordered[(from + k) % ordered.length]!;
    if (chosen.some((c) => c.id === w.id)) continue;
    add(w);
    const alikeSoFar = chosen.length - new Set(chosen.map((c) => wordGraphemes(c)[0])).size;
    if (alikeSoFar < pairs && chosen.length < size) {
      const first = wordGraphemes(w)[0];
      add(ordered.find((o) => !chosen.includes(o) && wordGraphemes(o)[0] === first));
    }
  }
  return chosen;
}

export function generatePostman(ctx: GenerateContext): Round {
  const size = ctx.level === 3 ? 4 : 3;
  const pairs = ctx.level === 1 ? 0 : ctx.level === 2 ? 1 : 2;
  const pool = distinctPictures(shuffle(ctx.wordPool, ctx.rng).filter((w) => Boolean(w.imageId) && isReadable(w, ctx)));
  if (pool.length < size + 2) throw new NotEnoughContent(`only ${pool.length} pictured words`);
  const ordered = orderedWords(pool, ctx);

  const items: PostmanItem[] = [];
  for (let s = 0; s < STREETS; s++) {
    const words = streetOf(ordered, s * size, size, pairs);
    const houses = words.map((w) => ({ wordId: w.id, text: w.text, imageId: w.imageId! }));
    items.push({ houses, letters: shuffle(houses.map((_, i) => i), ctx.rng) });
  }
  return { id: `${POSTMAN_ID}-${Math.floor(ctx.rng() * 1e9)}`, exerciseId: POSTMAN_ID, seed: 0, level: ctx.level, items };
}
