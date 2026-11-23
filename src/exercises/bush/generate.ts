// «Ποιος κρύβεται στον θάμνο;» (village review, phase 1): a kind hangman. Something
// hides behind a bush, only its top showing; the child hears its name and finds its
// letters on a few keys. A right letter fills every box that has it and a leaf falls
// off the bush; a wrong key fades. No lives and no losing: after two wrong keys the
// right one glows (the app's usual help). When every box is full the bush is gone,
// the thing says its name and the child has met the word whole.
//
// Literacy review: one box per sound, so a digraph (ου, μπ) is one key and one box,
// never two guesses; the accent and the final ς appear by themselves in the box; and
// no wrong key ever sounds like a right one (ο/ω, ι/η/υ/ει/οι, ε/αι), so a child who
// reasons by sound is never punished. So unlike the dictation any readable word will
// do: where ι and η are both taught, only the one in the word is on the keys.
// Played once a day after the three rounds, not as a station (PRD §5).
// Levels: 1 up to 4 sounds, first one given, 6 keys; 2 up to 6 sounds, 8 keys; 3 any, 10 keys.

import { soundsSame } from '../../engine/homophones.ts';
import { tokenize } from '../../engine/greekTokenizer.ts';
import { shuffle } from '../../engine/rng.ts';
import type { Round, Word } from '../../engine/types.ts';
import { isReadable, MIN_DISTINCT_WORDS, NotEnoughContent, pickWords, wordGraphemes } from '../pool.ts';
import type { GenerateContext } from '../types.ts';

export const BUSH_ID = 'bush';
/** words a day: a treat of about two minutes */
export const BUSH_SIZE = 3;

export interface BushSlot {
  /** the grapheme, what the key shows (lower case, no accent) */
  g: string;
  /** as written in the word: accent, final ς */
  surface: string;
}

export interface BushItem {
  wordId: string;
  text: string;
  imageId: string;
  slots: BushSlot[];
  /** boxes filled from the start (level 1: the first sound) */
  given: number[];
  /** the keys: every grapheme still to find and some taught ones that sound different, in book order */
  keys: string[];
}

const LEVEL = {
  1: { maxSounds: 4, keys: 6 },
  2: { maxSounds: 6, keys: 8 },
  3: { maxSounds: Infinity, keys: 10 },
} as const;

export function slotsOf(w: Word): BushSlot[] {
  return tokenize(w.text)
    .filter((t) => t.g)
    .map((t) => ({ g: t.g, surface: t.surface.toLowerCase() }));
}

export function generateBush(ctx: GenerateContext): Round {
  const level = LEVEL[ctx.level];
  const usable = (w: Word) => {
    const gs = wordGraphemes(w);
    return Boolean(w.imageId) && isReadable(w, ctx) && gs.length >= 3 && gs.length <= level.maxSounds && new Set(gs).size >= 2;
  };
  const pool = ctx.wordPool.filter(usable);
  if (pool.length < MIN_DISTINCT_WORDS) throw new NotEnoughContent(`only ${pool.length} words to hide`);

  const order = [...ctx.allowedGraphemes];
  const items: BushItem[] = pickWords(pool, ctx, BUSH_SIZE).map((w) => {
    const slots = slotsOf(w);
    const given = ctx.level === 1 ? [0] : [];
    const needed = [...new Set(slots.filter((_, k) => !given.includes(k)).map((s) => s.g))];
    const inWord = new Set(slots.map((s) => s.g));
    // decoys: taught, not in the word, and never sounding like a letter of the word
    const decoys = shuffle(
      order.filter((g) => !inWord.has(g) && ![...inWord].some((n) => soundsSame(n, g))),
      ctx.rng,
    ).slice(0, Math.max(0, level.keys - needed.length));
    const keys = order.filter((g) => needed.includes(g) || decoys.includes(g));
    return { wordId: w.id, text: w.text, imageId: w.imageId!, slots, given, keys };
  });
  return { id: `${BUSH_ID}-${Math.floor(ctx.rng() * 1e9)}`, exerciseId: BUSH_ID, seed: 0, level: ctx.level, items };
}
