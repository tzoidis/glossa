// The daily treats (village review, phase 3): the games after the day's three rounds.
// Each opens when the class reaches it (`requires`), with no lock shown before; one
// never played yet is new and gets a little party. One treat a day, whichever the
// child picks.

import type { Child } from '../storage/schema.ts';
import { BUSH_ID } from '../exercises/bush/generate.ts';

/** Treats played at least once. Before `treatsSeen` existed only the bush was there. */
export function seenTreats(child: Pick<Child, 'treatsSeen' | 'treatOn'>): string[] {
  return child.treatsSeen ?? (child.treatOn ? [BUSH_ID] : []);
}

/** The ones of `ready` the child has never played. */
export function newTreats(ready: readonly string[], child: Pick<Child, 'treatsSeen' | 'treatOn'>): string[] {
  const seen = seenTreats(child);
  return ready.filter((id) => !seen.includes(id));
}

/** The clip after «round complete»: a new game, the bush alone, or a choice. */
export function treatInvite(ready: readonly string[], child: Pick<Child, 'treatsSeen' | 'treatOn'>): string | null {
  if (ready.length === 0) return null;
  if (newTreats(ready, child).length > 0) return 'treat-new';
  return ready.length === 1 && ready[0] === BUSH_ID ? 'bush-invite' : 'treat-invite';
}
