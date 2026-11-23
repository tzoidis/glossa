// «Ο Δρόμος των γραμμάτων» (village review, phase 2). The village is a street: one
// house per letter the class has learned, in book order, the letter on its door.
// Its residents are the words that start with that letter (a digraph has its own
// house: «μπάλα» lives at μπ, «ουρανός» at ου). A word the child has solved lives
// there with its picture and its written word; a word the child could read now but
// has not met yet is a silhouette in an empty window, so the child sees who is still
// to come. Words not readable yet are not shown at all (PRD §3).

import type { Word } from '../engine/types.ts';

export interface Resident {
  word: Word;
  /** solved at least once: picture and written word; else a silhouette */
  found: boolean;
}

export interface House {
  /** the letter on the door */
  grapheme: string;
  residents: Resident[];
  found: number;
  /** every resident there: a flag on the roof */
  complete: boolean;
}

/** The house a word lives in: its first grapheme. */
export const houseOf = (w: Word, graphemesOf: (w: Word) => string[]) => graphemesOf(w)[0];

/**
 * The street for the letters taught (`taught`, in book order). Residents: words with
 * a picture that are readable now, or already found (a found word stays even if the
 * parent moves the letter back). Found residents first, each group in the order met.
 */
export function buildStreet(
  taught: readonly string[],
  words: readonly Word[],
  isReadable: (w: Word) => boolean,
  found: ReadonlySet<string>,
  graphemesOf: (w: Word) => string[],
): House[] {
  const byHouse = new Map<string, Resident[]>(taught.map((g) => [g, []]));
  for (const word of words) {
    if (!word.imageId) continue;
    const isFound = found.has(word.id);
    if (!isFound && !isReadable(word)) continue;
    byHouse.get(houseOf(word, graphemesOf) ?? '')?.push({ word, found: isFound });
  }
  return taught.map((grapheme) => {
    const residents = byHouse.get(grapheme)!.sort((a, b) => Number(b.found) - Number(a.found));
    const count = residents.filter((r) => r.found).length;
    return { grapheme, residents, found: count, complete: residents.length > 0 && count === residents.length };
  });
}
