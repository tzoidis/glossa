// «Ζευγάρια» (village review, phase 3): memory with a picture card and a word card
// for each pair. Turning a picture says its name (the picture is not the reading);
// turning a word card says nothing: the child reads it to find which picture it goes
// with. A daily treat, opened once the class has letters for enough pictured words.
// Levels: 1 three pairs; 2 four pairs; 3 four pairs, two of them starting alike, so
// the first letter alone does not tell them apart.

import { shuffle } from '../../engine/rng.ts';
import type { Round, Word } from '../../engine/types.ts';
import { distinctPictures, isReadable, NotEnoughContent, pickWords, wordGraphemes } from '../pool.ts';
import type { GenerateContext } from '../types.ts';

export const WORD_PAIRS_ID = 'word-pairs';
/** boards a day */
export const PAIR_BOARDS = 2;

export interface PairCard {
  id: string;
  wordId: string;
  kind: 'picture' | 'word';
}

export interface PairWord {
  wordId: string;
  text: string;
  imageId: string;
}

export interface PairsItem {
  /** the board's words, for the log */
  target: string;
  words: PairWord[];
  cards: PairCard[];
}

/** Words in the order pickWords likes them (review first, newest letters), each once, then the rest. */
export function orderedWords(pool: Word[], ctx: GenerateContext): Word[] {
  const liked = pickWords(pool, ctx, pool.length);
  const seen = new Set<string>();
  return [...liked, ...shuffle(pool, ctx.rng)].filter((w) => !seen.has(w.id) && !!seen.add(w.id));
}

export function generateWordPairs(ctx: GenerateContext): Round {
  const size = ctx.level === 1 ? 3 : 4;
  const pool = distinctPictures(shuffle(ctx.wordPool, ctx.rng).filter((w) => Boolean(w.imageId) && isReadable(w, ctx)));
  if (pool.length < size + 1) throw new NotEnoughContent(`only ${pool.length} pictured words`);
  const ordered = orderedWords(pool, ctx);

  const items: PairsItem[] = [];
  let next = 0;
  for (let b = 0; b < PAIR_BOARDS; b++) {
    const take = () => ordered[next++ % ordered.length]!;
    const chosen: Word[] = [];
    if (ctx.level === 3) {
      // a pair that starts alike, if the letters allow: the next word that has a partner
      const startsAs = (w: Word) => wordGraphemes(w)[0];
      for (let k = 0; k < ordered.length && chosen.length === 0; k++) {
        const w = ordered[(next + k) % ordered.length]!;
        const alike = ordered.find((o) => o !== w && startsAs(o) === startsAs(w));
        if (alike) {
          chosen.push(w, alike);
          next += k + 1;
        }
      }
    }
    if (chosen.length === 0) chosen.push(take());
    while (chosen.length < size) {
      const w = take();
      if (!chosen.some((c) => c.id === w.id)) chosen.push(w);
    }
    const words = chosen.map((w) => ({ wordId: w.id, text: w.text, imageId: w.imageId! }));
    const cards = shuffle(
      words.flatMap((w) => [
        { id: `${w.wordId}-picture`, wordId: w.wordId, kind: 'picture' as const },
        { id: `${w.wordId}-word`, wordId: w.wordId, kind: 'word' as const },
      ]),
      ctx.rng,
    );
    items.push({ target: words.map((w) => w.text).join(' '), words, cards });
  }
  return { id: `${WORD_PAIRS_ID}-${Math.floor(ctx.rng() * 1e9)}`, exerciseId: WORD_PAIRS_ID, seed: 0, level: ctx.level, items };
}
