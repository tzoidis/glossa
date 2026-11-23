import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { EXERCISES } from '../exercises/registry.ts';
import { ensureChild, openDb, type GlossaDb } from '../storage/db.ts';
import { completeRound, recordAnswer, wordsReadToday } from '../storage/progress.ts';
import { DEFAULT_CHILD_ID } from '../storage/schema.ts';
import { newTreats, seenTreats, treatInvite } from './treats.ts';

const dbs: GlossaDb[] = [];
afterEach(() => dbs.splice(0).forEach((d) => d.close()));
let n = 0;
async function freshDb() {
  const db = await openDb({ name: `treats-${++n}`, backupsName: `treats-backups-${n}` });
  dbs.push(db);
  await ensureChild(db, 9);
  return db;
}

describe('daily treats', () => {
  it('open one after the other as the class advances', () => {
    const at = EXERCISES.filter((e) => e.treat).map((e) => e.module.requires.minGraphemes);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(new Set(at).size).toBe(at.length);
  });

  it('knows which are new; a child who played the bush before has seen it', () => {
    expect(seenTreats({})).toEqual([]);
    expect(seenTreats({ treatOn: '2026-11-20' })).toEqual(['bush']);
    expect(newTreats(['bush', 'word-pairs'], { treatOn: '2026-11-20' })).toEqual(['word-pairs']);
    expect(newTreats(['bush', 'word-pairs'], { treatsSeen: ['bush', 'word-pairs'] })).toEqual([]);
  });

  it('invites to a new game first, else to the bush alone, else to a choice', () => {
    expect(treatInvite([], {})).toBeNull();
    expect(treatInvite(['bush'], {})).toBe('treat-new');
    expect(treatInvite(['bush'], { treatsSeen: ['bush'] })).toBe('bush-invite');
    expect(treatInvite(['bush', 'word-pairs'], { treatsSeen: ['bush', 'word-pairs'] })).toBe('treat-invite');
  });

  it('a played treat is seen, without a star', async () => {
    const db = await freshDb();
    await completeRound(db, DEFAULT_CHILD_ID, { exerciseId: 'word-pairs', share: 1, treatOn: '2026-11-23' });
    const child = (await db.children.get(DEFAULT_CHILD_ID))!;
    expect(child.treatsSeen).toEqual(['word-pairs']);
    expect(child.stars).toBe(0);
  });
});

describe('«Σήμερα διάβασα»', () => {
  it('lists the words read right at the first try today, latest first, each once', async () => {
    const db = await freshDb();
    const now = new Date(2026, 10, 23, 18, 0).getTime();
    const answer = (wordId: string, ts: number, correct = true, attempt: 1 | 2 = 1) =>
      recordAnswer(
        db,
        { id: `${wordId}-${ts}`, childId: DEFAULT_CHILD_ID, ts, exerciseId: 'x', itemId: `word:${wordId}`, target: '', given: '', correct, attempt, position: 0, soundsRight: false, usedListen: false, latencyMs: 0 },
        1,
      );
    await answer('yesterday', new Date(2026, 10, 22, 20, 0).getTime());
    await answer('pie', now - 3000);
    await answer('apple', now - 2000);
    await answer('pie', now - 1000);
    await answer('wrong', now - 500, false);
    await answer('second', now - 400, true, 2);
    expect(await wordsReadToday(db, DEFAULT_CHILD_ID, now)).toEqual(['pie', 'apple']);
  });
});
