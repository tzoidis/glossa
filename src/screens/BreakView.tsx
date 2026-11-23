// Break between rounds (PRD §5): the words just found are new residents of the
// street. Each one shows its picture, its written word and the letter of its house;
// a tap says the word and sends it home (village review phase 2: no more placing
// pictures on a lawn). Whoever is not tapped moves in anyway the next time.

import { useEffect, useState } from 'react';
import { useApp } from '../app/AppContext.tsx';
import { isTextAllowed } from '../engine/allowedWords.ts';
import type { Word } from '../engine/types.ts';
import { wordGraphemes } from '../exercises/pool.ts';
import { t } from '../i18n.ts';
import { placeWorldItem, worldItems } from '../storage/progress.ts';
import type { WorldItem } from '../storage/schema.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { NextIcon } from '../ui/Icons.tsx';
import { Picture } from '../ui/Picture.tsx';
import { DressedMascot } from '../village/DressedMascot.tsx';

/** at most this many new residents a break: the rest wait for the next one */
const PER_BREAK = 6;

export function BreakView({ onContinue }: { onContinue(): void }) {
  const { db, child, content, allow, audio } = useApp();
  const [newcomers, setNewcomers] = useState<{ item: WorldItem; word: Word }[]>([]);
  const [home, setHome] = useState<string[]>([]);

  useEffect(() => {
    void worldItems(db, child.id).then((all) =>
      setNewcomers(
        all
          .filter((i) => i.kind === 'word' && i.x === null)
          .flatMap((item) => {
            const word = content.wordsById.get(item.ref);
            return word?.imageId ? [{ item, word }] : [];
          })
          .slice(0, PER_BREAK),
      ),
    );
  }, [db, child.id, content]);

  useEffect(() => {
    void audio.play({ kind: 'instruction', key: 'break' });
    return () => audio.stop();
  }, [audio]);

  const welcome = (item: WorldItem, word: Word) => {
    audio.stop();
    void audio.play({ kind: 'word', key: word.id, text: word.text });
    if (home.includes(item.id)) return;
    setHome((h) => [...h, item.id]);
    // placed = moved in (the street shows every word found; the place is not used any more)
    void placeWorldItem(db, item.id, 0, 0);
  };

  return (
    <div className="break">
      <span key={home.length} className="mascot-hop">
        <DressedMascot mood="happy" size={160} />
      </span>
      <div className="newcomers">
        {newcomers.map(({ item, word }) => {
          const moved = home.includes(item.id);
          return (
            <button key={item.id} type="button" className={`newcomer${moved ? ' newcomer--home' : ''}`} aria-label={t('exercise.listen')} onClick={() => welcome(item, word)}>
              <Picture imageId={word.imageId!} size={80} />
              <span className="newcomer__word">{isTextAllowed(word.text, allow) ? word.text : ''}</span>
              <span className="newcomer__house" aria-hidden>
                {wordGraphemes(word)[0]}
              </span>
            </button>
          );
        })}
      </div>
      <IconButton label={t('nav.next')} variant="primary" onClick={onContinue}>
        <NextIcon />
      </IconButton>
    </div>
  );
}
