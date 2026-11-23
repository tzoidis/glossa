// «Η σούπα του Αγκαθούλη» (village review, phase 3): syllable cards around a pot and
// the shadows of the pictures hiding in it. The child drops two cards in the pot; if
// they make one of the words, its picture jumps out and says its name. Any other pair
// is no word at all: the pot goes «μπλουπ» and the cards come back. Order matters
// («πί» + «τα», not «τα» + «πί»), so the child reads every pair it makes.
//
// Safety: no other pair of cards on the pot makes a word of the bank or one of the
// words a child would giggle at (greek.json notInSoup), even without its accent, so
// «μπλουπ» is always right and nothing rude is ever spelled. Syllables are not said
// aloud (reading material is never played by itself); a shadow says its word on a tap.
// Levels: 1 two words; 2 three words; 3 three words and two extra cards that belong to none.

import greek from '../../content/greek.json' with { type: 'json' };
import { shuffle } from '../../engine/rng.ts';
import type { Round, Word } from '../../engine/types.ts';
import { distinctPictures, isReadable, NotEnoughContent } from '../pool.ts';
import type { GenerateContext } from '../types.ts';
import { orderedWords } from '../wordPairs/generate.ts';

export const SOUP_ID = 'soup';
/** pots a day */
export const POTS = 2;

export interface SoupWord {
  wordId: string;
  text: string;
  imageId: string;
  syllables: [string, string];
}

export interface SoupCard {
  id: string;
  s: string;
  /** the word it belongs to; null for an extra card (level 3) */
  wordId: string | null;
}

export interface SoupItem {
  words: SoupWord[];
  cards: SoupCard[];
}

/** lower case, no accent, final ς as σ: how two spellings compare */
export const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .normalize('NFC')
    .toLocaleLowerCase('el')
    .replaceAll(greek.finalSigma, greek.sigma);

const BLOCKED = new Set(greek.notInSoup.map(plain));

const twoSyllables = (w: Word) => w.syllables.length === 2 && w.syllables.join('') === w.text;

interface Piece {
  s: string;
  w: Word;
  k: number;
}

const piecesOf = (w: Word): Piece[] => w.syllables.map((s, k) => ({ s, w, k }));

/**
 * True if the cards make no word but the targets: every other ordered pair is neither
 * a bank word nor a blocked one, even without accents, and no two cards look alike.
 */
export function safePot(targets: Word[], extra: Piece[], bank: ReadonlySet<string>): boolean {
  const cards = [...targets.flatMap(piecesOf), ...extra];
  if (new Set(cards.map((c) => plain(c.s))).size !== cards.length) return false;
  for (const a of cards) {
    for (const b of cards) {
      if (a === b) continue;
      if (a.w === b.w && a.k === 0 && b.k === 1 && targets.includes(a.w)) continue; // the word itself
      const made = plain(a.s + b.s);
      if (bank.has(made) || BLOCKED.has(made)) return false;
    }
  }
  return true;
}

export function generateSoup(ctx: GenerateContext): Round {
  const size = ctx.level === 1 ? 2 : 3;
  const extras = ctx.level === 3 ? 2 : 0;
  const bank = new Set(ctx.wordPool.map((w) => plain(w.text)));
  const pool = distinctPictures(shuffle(ctx.wordPool, ctx.rng).filter((w) => Boolean(w.imageId) && twoSyllables(w) && isReadable(w, ctx)));
  if (pool.length < size + 2) throw new NotEnoughContent(`only ${pool.length} two-syllable words`);
  const ordered = orderedWords(pool, ctx);

  const used = new Set<string>();
  const items: SoupItem[] = [];
  for (let p = 0; p < POTS; p++) {
    // fresh words first, then any
    const candidates = [...ordered.filter((w) => !used.has(w.id)), ...ordered.filter((w) => used.has(w.id))];
    const words: Word[] = [];
    for (const w of candidates) {
      if (words.length === size) break;
      if (!words.includes(w) && safePot([...words, w], [], bank)) words.push(w);
    }
    // extra cards: one syllable each of words not in the pot
    const extra: Piece[] = [];
    for (const w of candidates) {
      if (extra.length === extras) break;
      if (words.includes(w) || extra.some((e) => e.w === w)) continue;
      const piece = piecesOf(w)[Math.floor(ctx.rng() * 2)]!;
      if (safePot(words, [...extra, piece], bank)) extra.push(piece);
    }
    if (words.length < size || extra.length < extras) throw new NotEnoughContent('no safe pot');
    words.forEach((w) => used.add(w.id));
    const cards = shuffle(
      [
        ...words.flatMap((w) => w.syllables.map((s, k) => ({ id: `${w.id}-${k}`, s, wordId: w.id }))),
        ...extra.map((e) => ({ id: `extra-${e.w.id}-${e.k}`, s: e.s, wordId: null })),
      ],
      ctx.rng,
    );
    items.push({
      words: words.map((w) => ({ wordId: w.id, text: w.text, imageId: w.imageId!, syllables: [w.syllables[0]!, w.syllables[1]!] })),
      cards,
    });
  }
  return { id: `${SOUP_ID}-${Math.floor(ctx.rng() * 1e9)}`, exerciseId: SOUP_ID, seed: 0, level: ctx.level, items };
}
