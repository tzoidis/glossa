import { describe, expect, it } from 'vitest';
import greek from '../../content/greek.json' with { type: 'json' };
import { CONTENT } from '../../app/content.ts';
import { isTextAllowed, makeContext } from '../../engine/allowedWords.ts';
import { isReadable } from '../pool.ts';
import { cases, tryGenerate } from '../propertyTest.ts';
import { plain, POTS, type SoupItem } from './generate.ts';
import { soup } from './index.ts';

const BANK = new Set(CONTENT.words.map((w) => plain(w.text)));
const BLOCKED = new Set(greek.notInSoup.map(plain));

describe('plain', () => {
  it('drops accents, case and the final ς', () => {
    expect(plain('Πίτα')).toBe('πιτα');
    expect(plain('λύκος')).toBe('λυκοσ');
  });
});

describe('soup property test', () => {
  it('cooks only its own words: every other pair of cards is no word, and no card is unreadable', () => {
    let generated = 0;
    for (const c of cases()) {
      const round = tryGenerate(soup, c);
      if (!round) continue;
      generated++;
      const allow = makeContext(CONTENT.curriculum, { position: c.position }, CONTENT.words);
      const items = round.items as SoupItem[];
      expect(items, c.label).toHaveLength(POTS);
      for (const item of items) {
        expect(item.words, c.label).toHaveLength(c.level === 1 ? 2 : 3);
        expect(item.cards, c.label).toHaveLength(item.words.length * 2 + (c.level === 3 ? 2 : 0));
        for (const w of item.words) {
          expect(isReadable(CONTENT.wordsById.get(w.wordId)!, c.ctx), `${c.label} «${w.text}»`).toBe(true);
          expect(w.syllables.join(''), c.label).toBe(w.text);
        }
        for (const card of item.cards) expect(isTextAllowed(card.s, allow), `${c.label} card «${card.s}»`).toBe(true);
        const own = new Set(item.words.map((w) => `${w.wordId}-0|${w.wordId}-1`));
        for (const a of item.cards) {
          for (const b of item.cards) {
            if (a === b || own.has(`${a.id}|${b.id}`)) continue;
            const made = plain(a.s + b.s);
            expect(BANK.has(made) || BLOCKED.has(made), `${c.label}: «${a.s}» + «${b.s}»`).toBe(false);
          }
        }
      }
    }
    expect(generated).toBeGreaterThan(0);
  });

  it('is deterministic for a seed', () => {
    const c = [...cases()].find((x) => x.position === 30 && x.level === 3)!;
    const again = [...cases()].find((x) => x.seed === c.seed)!;
    expect(tryGenerate(soup, c)).toEqual(tryGenerate(soup, again));
  });

  it('can be played when it opens (unit 4)', () => {
    const at = [...cases()].filter((x) => x.position === soup.requires.minGraphemes);
    expect(at.every((c) => tryGenerate(soup, c) !== null)).toBe(true);
  });
});
