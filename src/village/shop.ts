// What the stars buy (PRD §5: stars dress the mascot). An outfit is bought once and
// worn by Αγκαθούλης, one per place (head, face, neck). Prices are in stars; a child
// earns one star per round, three on a full day. Ids are OpenMoji codes (bundled by
// scripts/build-openmoji-subset.ts). Village decorations were retired with the street
// (village review phase 2): those bought are refunded (RETIRED below).
// New outfits arrive with each unit of the book (`unit`), so the stars always have
// something to buy: a few more every month or so, none of them ever taken away.

export type Slot = 'head' | 'face' | 'neck' | 'hand';

export interface ShopItem {
  id: string;
  kind: 'outfit' | 'decoration';
  price: number;
  slot?: Slot;
  /** the unit of the book it arrives with (curriculum.json); missing: from the start */
  unit?: number;
}

export const SHOP: readonly ShopItem[] = [
  { id: '1F380', kind: 'outfit', price: 2, slot: 'head' }, // ribbon
  { id: '1F9E3', kind: 'outfit', price: 3, slot: 'neck' }, // scarf
  { id: '1F576', kind: 'outfit', price: 3, slot: 'face' }, // sunglasses
  { id: '1F3A9', kind: 'outfit', price: 4, slot: 'head' }, // top hat
  { id: '1F393', kind: 'outfit', price: 5, slot: 'head' }, // graduation cap
  { id: '1F451', kind: 'outfit', price: 8, slot: 'head' }, // crown
  // unit 2
  { id: '1F388', kind: 'outfit', price: 3, slot: 'hand', unit: 2 }, // balloon
  { id: '1F9E2', kind: 'outfit', price: 3, slot: 'head', unit: 2 }, // cap
  { id: '1F453', kind: 'outfit', price: 3, slot: 'face', unit: 2 }, // glasses
  { id: '1F337', kind: 'outfit', price: 2, slot: 'hand', unit: 2 }, // tulip
  // unit 3
  { id: '1F452', kind: 'outfit', price: 4, slot: 'head', unit: 3 }, // straw hat
  { id: '2602', kind: 'outfit', price: 4, slot: 'hand', unit: 3 }, // umbrella
  { id: '1F514', kind: 'outfit', price: 4, slot: 'neck', unit: 3 }, // bell
  { id: '26BD', kind: 'outfit', price: 4, slot: 'hand', unit: 3 }, // ball
  // unit 4
  { id: '1F97D', kind: 'outfit', price: 5, slot: 'face', unit: 4 }, // goggles
  { id: '1FA84', kind: 'outfit', price: 6, slot: 'hand', unit: 4 }, // magic wand
  { id: '1F3C5', kind: 'outfit', price: 5, slot: 'neck', unit: 4 }, // medal
  { id: '1F36D', kind: 'outfit', price: 3, slot: 'hand', unit: 4 }, // lollipop
  // units 5-7, the last of the year
  { id: '1F3BA', kind: 'outfit', price: 6, slot: 'hand', unit: 5 }, // trumpet
  { id: '1F947', kind: 'outfit', price: 7, slot: 'neck', unit: 6 }, // gold medal
  { id: '1F3C6', kind: 'outfit', price: 10, slot: 'hand', unit: 7 }, // trophy
];

/**
 * The outfits in the shop now: those of the units reached, plus any already bought
 * (kept even if the parent moves the letters back). New ones: of the latest unit
 * reached after the first, not bought yet.
 */
export function shopNow(reached: (unit: number) => boolean, owned: ReadonlySet<string>): { items: ShopItem[]; fresh: Set<string> } {
  const items = SHOP.filter((i) => i.kind === 'outfit' && (i.unit === undefined || reached(i.unit) || owned.has(i.id)));
  const latest = Math.max(0, ...items.map((i) => (i.unit !== undefined && reached(i.unit) ? i.unit : 0)));
  return { items, fresh: new Set(items.filter((i) => latest > 1 && i.unit === latest && !owned.has(i.id)).map((i) => i.id)) };
}

export const shopItem = (id: string) => SHOP.find((i) => i.id === id);

/** What Αγκαθούλης wears after putting on `id`: it replaces whatever was in the same place. */
export function wearing(current: readonly string[], id: string): string[] {
  const slot = shopItem(id)?.slot;
  return [...current.filter((w) => shopItem(w)?.slot !== slot), id];
}

/** Taking off (a second tap on what is worn). */
export const takingOff = (current: readonly string[], id: string) => current.filter((w) => w !== id);

/** Decorations sold before the street, and their price: refunded once (retireDecorations). */
export const RETIRED: Readonly<Record<string, number>> = { '1F33B': 1, '1FAB4': 2, '1FA81': 2, '1F384': 3, '26F2': 4, '26FA': 4, '1F3A0': 6 };
