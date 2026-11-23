import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../app/content.ts';
import { isReadable, wordGraphemes } from '../pool.ts';
import { cases, tryGenerate } from '../propertyTest.ts';
import { STREETS, type PostmanItem } from './generate.ts';
import { postman } from './index.ts';

describe('postman property test', () => {
  it('delivers one envelope to each house of readable, pictured, distinct words', () => {
    let generated = 0;
    for (const c of cases()) {
      const round = tryGenerate(postman, c);
      if (!round) continue;
      generated++;
      const items = round.items as PostmanItem[];
      expect(items, c.label).toHaveLength(STREETS);
      for (const item of items) {
        const size = c.level === 3 ? 4 : 3;
        expect(item.houses, c.label).toHaveLength(size);
        expect([...item.letters].sort(), c.label).toEqual(item.houses.map((_, i) => i));
        expect(new Set(item.houses.map((h) => h.wordId)).size, c.label).toBe(size);
        expect(new Set(item.houses.map((h) => h.imageId)).size, c.label).toBe(size);
        for (const h of item.houses) expect(isReadable(CONTENT.wordsById.get(h.wordId)!, c.ctx), `${c.label} «${h.text}»`).toBe(true);
        if (c.level > 1 && c.position >= postman.requires.minGraphemes) {
          const firsts = item.houses.map((h) => wordGraphemes(CONTENT.wordsById.get(h.wordId)!)[0]);
          expect(new Set(firsts).size, `${c.label}: two houses start alike`).toBeLessThan(firsts.length);
        }
      }
    }
    expect(generated).toBeGreaterThan(0);
  });

  it('is deterministic for a seed', () => {
    const c = [...cases()].find((x) => x.position === 25 && x.level === 3)!;
    const again = [...cases()].find((x) => x.seed === c.seed)!;
    expect(tryGenerate(postman, c)).toEqual(tryGenerate(postman, again));
  });

  it('can be played when it opens (ου)', () => {
    const at = [...cases()].filter((x) => x.position === postman.requires.minGraphemes);
    expect(at.every((c) => tryGenerate(postman, c) !== null)).toBe(true);
  });
});
