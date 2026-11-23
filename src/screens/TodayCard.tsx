// «Σήμερα διάβασα» (village review, phase 3): at the end of the day a card with a few
// of the words the child read right today, to read aloud to someone at home. The
// written words are not played (the child reads them); a picture says its word on a
// tap, so the child can check. Shown only when there are a few words to show.

import { useEffect, useState } from 'react';
import { useApp } from '../app/AppContext.tsx';
import { isTextAllowed } from '../engine/allowedWords.ts';
import type { Word } from '../engine/types.ts';
import { t } from '../i18n.ts';
import { wordsReadToday } from '../storage/progress.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { NextIcon } from '../ui/Icons.tsx';
import { Picture } from '../ui/Picture.tsx';
import { wordFit } from '../ui/rem.ts';

/** words on the card */
export const TODAY_WORDS = 5;
/** fewer and there is no card */
export const TODAY_MIN = 3;

/** The words for the card: read today, still allowed on screen, with a picture first. Read when `ready` (the day is over). */
export function useTodayWords(ready: boolean): Word[] {
  const { db, child, content, allow } = useApp();
  const [words, setWords] = useState<Word[]>([]);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    void wordsReadToday(db, child.id).then((ids) => {
      if (!alive) return;
      const all = ids.flatMap((id) => {
        const w = content.wordsById.get(id);
        return w && isTextAllowed(w.text, allow) ? [w] : [];
      });
      setWords([...all.filter((w) => w.imageId), ...all.filter((w) => !w.imageId)].slice(0, TODAY_WORDS));
    });
    return () => {
      alive = false;
    };
  }, [ready, db, child.id, content, allow]);
  return words.length >= TODAY_MIN ? words : [];
}

/** The small card on the end-of-day screen: three pictures, a tap opens it. */
export function TodayButton({ words, onOpen }: { words: Word[]; onOpen(): void }) {
  return (
    <button type="button" className="today-button" aria-label={t('today.open')} onClick={onOpen}>
      {words
        .filter((w) => w.imageId)
        .slice(0, 3)
        .map((w) => (
          <Picture key={w.id} imageId={w.imageId!} size={44} />
        ))}
    </button>
  );
}

export function TodayCard({ words, onClose }: { words: Word[]; onClose(): void }) {
  const { audio } = useApp();
  useEffect(() => {
    void audio.play({ kind: 'instruction', key: 'read-to-me' });
    return () => audio.stop();
  }, [audio]);

  return (
    <div className="today-card" role="dialog" aria-label={t('today.open')}>
      <ul className="today-card__words">
        {words.map((w) => (
          <li key={w.id} className="today-card__word">
            {w.imageId ? (
              <button
                type="button"
                className="today-card__picture"
                aria-label={t('exercise.listen')}
                onClick={() => {
                  audio.stop();
                  void audio.play({ kind: 'word', key: w.id, text: w.text });
                }}
              >
                <Picture imageId={w.imageId} size={64} />
              </button>
            ) : (
              <span className="today-card__picture" />
            )}
            <span className="today-card__text" style={wordFit(w.text)}>
              {w.text}
            </span>
          </li>
        ))}
      </ul>
      <IconButton label={t('nav.next')} variant="primary" onClick={onClose}>
        <NextIcon />
      </IconButton>
    </div>
  );
}
