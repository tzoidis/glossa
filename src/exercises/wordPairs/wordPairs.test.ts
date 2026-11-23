import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../app/content.ts';
import { isReadable, wordGraphemes } from '../pool.ts';
import { cases, tryGenerate } from '../propertyTest.ts';
import { PAIR_BOARDS, type PairsItem } from './generate.ts';
import { wordPairs } from './index.ts';

describe('word pairs property test', () => {
  it('pairs readable pictured words, each board with distinct words and pictures', () => {
    let generated = 0;
    for (const c of cases()) {
      const round = tryGenerate(wordPairs, c);
      if (!round) continue;
      generated++;
      const items = round.items as PairsItem[];
      expect(items, c.label).toHaveLength(PAIR_BOARDS);
      for (const item of items) {
        const size = c.level === 1 ? 3 : 4;
        expect(item.words, c.label).toHaveLength(size);
        expect(item.cards, c.label).toHaveLength(size * 2);
        expect(new Set(item.words.map((w) => w.wordId)).size, c.label).toBe(size);
        expect(new Set(item.words.map((w) => w.imageId)).size, c.label).toBe(size);
        for (const w of item.words) {
          const word = CONTENT.wordsById.get(w.wordId)!;
          expect(isReadable(word, c.ctx), `${c.label} «${word.text}»`).toBe(true);
          expect(item.cards.filter((k) => k.wordId === w.wordId).map((k) => k.kind).sort(), c.label).toEqual(['picture', 'word']);
        }
        if (c.level === 3) {
          const firsts = item.words.map((w) => wordGraphemes(CONTENT.wordsById.get(w.wordId)!)[0]);
          // two start alike whenever the pool has such a pair (it always does from λ on)
          if (c.position >= 13) expect(new Set(firsts).size, c.label).toBeLessThan(firsts.length);
        }
      }
    }
    expect(generated).toBeGreaterThan(0);
  });

  it('is deterministic for a seed', () => {
    const c = [...cases()].find((x) => x.position === 20 && x.level === 2)!;
    const again = [...cases()].find((x) => x.seed === c.seed)!;
    expect(tryGenerate(wordPairs, c)).toEqual(tryGenerate(wordPairs, again));
  });

  it('can be played when it opens (λ)', () => {
    const at = [...cases()].filter((x) => x.position === wordPairs.requires.minGraphemes);
    expect(at.every((c) => tryGenerate(wordPairs, c) !== null)).toBe(true);
  });
});
