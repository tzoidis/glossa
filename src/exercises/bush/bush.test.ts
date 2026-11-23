import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../app/content.ts';
import { soundsSame } from '../../engine/homophones.ts';
import { cases, tryGenerate } from '../propertyTest.ts';
import { isReadable } from '../pool.ts';
import { BUSH_SIZE, slotsOf, type BushItem } from './generate.ts';
import { bush } from './index.ts';

describe('slotsOf', () => {
  it('gives one box per sound, accent and final ς as written', () => {
    const music = { ...CONTENT.words[0]!, text: 'μουσική', graphemes: undefined };
    expect(slotsOf(music).map((s) => s.g)).toEqual(['μ', 'ου', 'σ', 'ι', 'κ', 'η']);
    expect(slotsOf(music).at(-1)!.surface).toBe('ή');
    expect(slotsOf({ ...music, text: 'ανανάς' }).at(-1)!.surface).toBe('ς');
  });
});

describe('bush property test', () => {
  it('hides readable words; the keys find every box, are taught, and no wrong key sounds like a right one', () => {
    let generated = 0;
    for (const c of cases()) {
      const round = tryGenerate(bush, c);
      if (!round) continue;
      generated++;
      const items = round.items as BushItem[];
      expect(items, c.label).toHaveLength(BUSH_SIZE);
      for (const item of items) {
        const word = CONTENT.wordsById.get(item.wordId)!;
        const where = `${c.label}: «${word.text}»`;
        expect(isReadable(word, c.ctx), where).toBe(true);
        expect(item.slots.map((s) => s.surface).join(''), where).toBe(word.text.toLowerCase());
        for (const k of item.keys) expect(c.ctx.allowedGraphemes.has(k), `${where} key ${k}`).toBe(true);
        expect(new Set(item.keys).size, where).toBe(item.keys.length);
        const inWord = new Set(item.slots.map((s) => s.g));
        item.slots.forEach((s, i) => {
          if (!item.given.includes(i)) expect(item.keys, `${where} needs ${s.g}`).toContain(s.g);
        });
        for (const k of item.keys.filter((k) => !inWord.has(k))) {
          for (const g of inWord) expect(soundsSame(k, g), `${where}: wrong key ${k} sounds like ${g}`).toBe(false);
        }
        if (c.level === 1) {
          expect(item.given, where).toEqual([0]);
          expect(item.slots.length, where).toBeLessThanOrEqual(4);
        }
      }
    }
    expect(generated).toBeGreaterThan(0);
  });

  it('is deterministic for a seed', () => {
    const c = [...cases()].find((x) => x.position === 20 && x.level === 2)!;
    const again = [...cases()].find((x) => x.seed === c.seed)!;
    expect(tryGenerate(bush, c)).toEqual(tryGenerate(bush, again));
  });

  it('is there by the end of unit 1', () => {
    const atEndOfUnit1 = [...cases()].filter((x) => x.position === 9 && x.level === 1);
    expect(atEndOfUnit1.some((c) => tryGenerate(bush, c) !== null)).toBe(true);
  });
});
