import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { CONTENT } from '../app/content.ts';
import { isTextAllowed, makeContext } from '../engine/allowedWords.ts';
import { wordGraphemes } from '../exercises/pool.ts';
import { ensureChild, openDb, type GlossaDb } from '../storage/db.ts';
import { buyShopItem, retireDecorations, setWearing } from '../storage/progress.ts';
import { DEFAULT_CHILD_ID } from '../storage/schema.ts';
import { pictureUrl } from '../ui/Picture.tsx';
import { RETIRED, SHOP, shopItem, shopNow, takingOff, wearing } from './shop.ts';
import { buildStreet } from './street.ts';

const dbs: GlossaDb[] = [];
afterEach(() => dbs.splice(0).forEach((d) => d.close()));
let n = 0;
async function freshDb() {
  const db = await openDb({ name: `village-${++n}`, backupsName: `village-backups-${n}` });
  dbs.push(db);
  await ensureChild(db, 9);
  return db;
}

describe('the street of letters', () => {
  const streetAt = (pos: number, found: string[]) => {
    const allow = makeContext(CONTENT.curriculum, { position: pos }, CONTENT.words);
    return buildStreet(CONTENT.order.order.slice(0, pos), CONTENT.words, (w) => isTextAllowed(w.text, allow), new Set(found), wordGraphemes);
  };

  it('has one house per letter taught, in book order', () => {
    expect(streetAt(12, []).map((h) => h.grapheme)).toEqual(CONTENT.order.order.slice(0, 12));
  });

  it('lodges each word at its first letter, digraphs included, and only readable words as silhouettes', () => {
    const pos = CONTENT.order.order.length;
    const allow = makeContext(CONTENT.curriculum, { position: pos }, CONTENT.words);
    for (const house of streetAt(pos, ['pie'])) {
      for (const r of house.residents) {
        expect(wordGraphemes(r.word)[0], r.word.text).toBe(house.grapheme);
        if (!r.found) expect(isTextAllowed(r.word.text, allow), r.word.text).toBe(true);
        expect(r.word.imageId, r.word.text).toBeDefined();
      }
    }
    const pi = streetAt(pos, ['pie']).find((h) => h.grapheme === wordGraphemes(CONTENT.wordsById.get('pie')!)[0])!;
    expect(pi.residents[0]!.word.id).toBe('pie'); // found residents first
    expect(pi.found).toBe(1);
  });

  it('keeps a found word even if the letter is moved back, and flags a full house', () => {
    const pos = CONTENT.order.order.length;
    const all = streetAt(pos, []);
    const house = all.find((h) => h.residents.length > 0 && h.residents.length <= 3)!;
    const full = streetAt(
      pos,
      house.residents.map((r) => r.word.id),
    ).find((h) => h.grapheme === house.grapheme)!;
    expect(full.complete).toBe(true);
    expect(streetAt(pos, []).find((h) => h.grapheme === house.grapheme)!.complete).toBe(false);
  });
});

describe('star shop', () => {
  it('has a bundled picture for every outfit, each with its place', () => {
    for (const item of SHOP) {
      expect(pictureUrl(item.id), item.id).toBeDefined();
      expect(item.kind).toBe('outfit');
      expect(item.slot).toBeDefined();
    }
  });

  it('brings new outfits with each unit, never takes one away, and marks the newest', () => {
    const upTo = (n: number) => (unit: number) => unit <= n;
    const start = shopNow(upTo(1), new Set());
    expect(start.items.length).toBeGreaterThanOrEqual(4);
    expect(start.fresh.size).toBe(0);
    const unit3 = shopNow(upTo(3), new Set(['1F388']));
    expect(unit3.items.length).toBeGreaterThan(start.items.length);
    expect([...unit3.fresh].every((id) => shopItem(id)!.unit === 3)).toBe(true);
    expect(unit3.fresh.size).toBeGreaterThan(0);
    // bought at unit 2, the letters moved back: still there
    expect(shopNow(upTo(1), new Set(['1F388'])).items.map((i) => i.id)).toContain('1F388');
    expect(shopNow(upTo(7), new Set()).items).toHaveLength(SHOP.length);
    // enough to buy for the whole year: at least four new ones per unit with letters
    for (const unit of [2, 3, 4]) expect(SHOP.filter((i) => i.unit === unit).length).toBeGreaterThanOrEqual(4);
  });

    it('wears one outfit per place', () => {
    const ribbon = '1F380';
    const hat = '1F3A9';
    const glasses = '1F576';
    expect(shopItem(ribbon)?.slot).toBe('head');
    expect(wearing([ribbon, glasses], hat)).toEqual([glasses, hat]);
    expect(takingOff([glasses, hat], hat)).toEqual([glasses]);
  });

  it('spends stars, once per outfit, never below zero', async () => {
    const db = await freshDb();
    await db.children.update(DEFAULT_CHILD_ID, { stars: 5 });
    const ribbon = shopItem('1F380')!;
    const hat = shopItem('1F3A9')!;
    const crown = shopItem('1F451')!;
    expect(await buyShopItem(db, DEFAULT_CHILD_ID, hat, (w) => wearing(w, hat.id), 1)).toBe(true);
    expect(await buyShopItem(db, DEFAULT_CHILD_ID, hat, (w) => wearing(w, hat.id), 2)).toBe(false); // owned
    expect(await buyShopItem(db, DEFAULT_CHILD_ID, crown, (w) => wearing(w, crown.id), 3)).toBe(false); // too dear
    expect(await buyShopItem(db, DEFAULT_CHILD_ID, ribbon, (w) => wearing(w, ribbon.id), 4)).toBe(false); // 1 star left
    const child = (await db.children.get(DEFAULT_CHILD_ID))!;
    expect(child.stars).toBe(1);
    expect(child.wearing).toEqual([hat.id]);
    await setWearing(db, DEFAULT_CHILD_ID, []);
    expect((await db.children.get(DEFAULT_CHILD_ID))!.wearing).toEqual([]);
  });

  it('gives back the stars of the decorations it no longer sells, once', async () => {
    const db = await freshDb();
    await db.children.update(DEFAULT_CHILD_ID, { stars: 1 });
    for (const [k, ref] of ['26F2', '1F33B'].entries()) {
      await db.world.add({ id: `${DEFAULT_CHILD_ID}:decoration:${ref}:${k}`, childId: DEFAULT_CHILD_ID, kind: 'decoration', ref, placedAt: k, x: 10, y: 10 });
    }
    expect(await retireDecorations(db, DEFAULT_CHILD_ID, RETIRED)).toBe(5);
    expect(await retireDecorations(db, DEFAULT_CHILD_ID, RETIRED)).toBe(0);
    expect((await db.children.get(DEFAULT_CHILD_ID))!.stars).toBe(6);
    expect(await db.world.count()).toBe(0);
  });
});
