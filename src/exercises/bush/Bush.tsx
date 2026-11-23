// The bush board: the picture peeks over a bush, the boxes of its name below, and a
// few keys. A right key fills its boxes and blows a leaf away; a wrong key fades.
// After the first wrong key the name is heard again slowly; after the second the
// right key glows. Once every box is full the bush is gone, the thing jumps and says
// its name, and the next one hides. See generate.ts for the rules.

import { useEffect, useRef, useState } from 'react';
import type { Round } from '../../engine/types.ts';
import { t } from '../../i18n.ts';
import { IconButton } from '../../ui/IconButton.tsx';
import { CheckIcon, SpeakerIcon } from '../../ui/Icons.tsx';
import { Picture } from '../../ui/Picture.tsx';
import { square } from '../../ui/rem.ts';
import { makeAnswer, wordItemId } from '../answer.ts';
import { Hand, useDemo, useOpensWithInstruction } from '../shared/demo.tsx';
import { useRoundAudio } from '../shared/useRoundAudio.ts';
import type { ExerciseProps } from '../types.ts';
import { BUSH_ID, type BushItem } from './generate.ts';

/** wrong keys before the right one glows */
const HINT_AFTER = 2;

/** Leaves over the picture: `left` of `total` still there. */
function BushLeaves({ total, left }: { total: number; left: number }) {
  // a fixed ring of leaves, the outer ones fall first
  const spots = Array.from({ length: total }, (_, i) => {
    const a = Math.PI * (0.15 + (0.7 * (i + 0.5)) / total);
    return { cx: 50 - 34 * Math.cos(a), cy: 62 - 14 * Math.sin(a) + (i % 2) * 8, r: 20 + (i % 3) * 3 };
  });
  return (
    <svg className="bush-leaves" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
      {left > 0 && <ellipse cx="50" cy="82" rx="48" ry="22" fill="#4f8f3a" />}
      {spots.map((s, i) => (
        <circle key={i} cx={s.cx} cy={s.cy} r={s.r} className={`bush-leaf${i >= left ? ' bush-leaf--gone' : ''}`} fill={i % 2 ? '#5fa847' : '#6cbf52'} />
      ))}
    </svg>
  );
}

export function Bush({ round, onAnswer, onComplete }: ExerciseProps) {
  const items = (round as Round).items as BushItem[];
  const audio = useRoundAudio();
  const demo = useDemo();
  const [index, setIndex] = useState(0);
  const item = items[index]!;
  const [found, setFound] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const shownAt = useRef(Date.now());
  const busy = useRef(false);
  const withInstruction = useOpensWithInstruction(index);

  const filled = (k: number) => item.given.includes(k) || found.includes(item.slots[k]!.g);
  const solved = item.slots.every((_, k) => filled(k));
  const toFind = [...new Set(item.slots.filter((_, k) => !item.given.includes(k)).map((s) => s.g))];
  const nextKey = item.slots.find((_, k) => !filled(k))?.g;
  const glowing = demo || wrong.length >= HINT_AFTER ? nextKey : undefined;

  useEffect(() => {
    shownAt.current = Date.now();
    const run = audio.sequence();
    (async () => {
      if (withInstruction) await audio.instruction(BUSH_ID);
      if (run.alive()) await audio.word(item.wordId, item.text);
    })();
    return () => audio.stop();
  }, [index, item, audio, withInstruction]);

  const finish = (mistakes: number) => {
    // one answer per word: right on the first attempt only without a wrong key
    onAnswer(
      makeAnswer(round, {
        itemId: wordItemId(item.wordId),
        target: item.text,
        given: item.text,
        correct: mistakes === 0,
        attempt: 1,
        position: index,
        latencyMs: Date.now() - shownAt.current,
      }),
    );
    busy.current = true;
    const run = audio.sequence();
    void (async () => {
      // out it jumps and says its name; then the praise and the next one
      await audio.word(item.wordId, item.text);
      if (!run.alive()) return;
      void audio.praiseThen(() => {
        busy.current = false;
        if (index + 1 >= items.length) return onComplete();
        setFound([]);
        setWrong([]);
        setIndex(index + 1);
      });
    })();
  };

  const press = (key: string) => {
    if (busy.current || solved || found.includes(key) || wrong.includes(key)) return;
    audio.stop();
    if (item.slots.some((s, k) => s.g === key && !item.given.includes(k))) {
      const next = [...found, key];
      setFound(next);
      if (toFind.every((g) => next.includes(g))) finish(wrong.length);
      return;
    }
    const nextWrong = [...wrong, key];
    setWrong(nextWrong);
    // the first wrong key: hear the name again, slowly
    if (nextWrong.length === 1) void audio.word(item.wordId, item.text, true);
  };

  return (
    <div className="exercise-stage bush">
      <div className="prompt">
        <div className={`bush-hide${solved ? ' bush-hide--out' : ''}`} style={square(150)}>
          <Picture imageId={item.imageId} size={150} />
          <BushLeaves total={toFind.length} left={toFind.length - toFind.filter((g) => found.includes(g)).length} />
        </div>
        <IconButton label={t('exercise.listen')} onClick={() => audio.replay(() => audio.word(item.wordId, item.text))}>
          <SpeakerIcon />
        </IconButton>
      </div>

      <div className={`slots bush-slots ${solved ? 'correct' : ''}`}>
        {item.slots.map((s, k) => (
          <div key={k} className={`slot bush-slot${filled(k) ? ' bush-slot--filled' : ''}`}>
            {filled(k) ? s.surface : ''}
          </div>
        ))}
        {solved && (
          <span className="tile-badge">
            <CheckIcon />
          </span>
        )}
      </div>

      <div className="keyboard bush-keys">
        {item.keys.map((key) => {
          const used = found.includes(key);
          const missed = wrong.includes(key);
          return (
            <button
              key={key}
              type="button"
              className={`key${used ? ' key--used' : ''}${missed ? ' faded' : ''}${glowing === key ? ' hint' : ''}`}
              disabled={used || missed}
              onClick={() => press(key)}
            >
              {key}
              {demo && glowing === key && <Hand />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
