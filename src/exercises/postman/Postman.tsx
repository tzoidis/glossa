// The postman's street: one envelope at a time with a word on it, the houses below
// with their residents in the windows. Drag the envelope to a house, or tap the
// house. Right: the envelope goes in, the resident says its name. Wrong: that house
// fades and the word is heard slowly; after a second wrong house the right one glows.

import { useEffect, useRef, useState } from 'react';
import type { Round } from '../../engine/types.ts';
import { Picture } from '../../ui/Picture.tsx';
import { wordFit } from '../../ui/rem.ts';
import { makeAnswer, wordItemId } from '../answer.ts';
import { Hand, useDemo, useOpensWithInstruction } from '../shared/demo.tsx';
import { useDragOrTap } from '../shared/useDragOrTap.ts';
import { useRoundAudio } from '../shared/useRoundAudio.ts';
import type { ExerciseProps } from '../types.ts';
import { POSTMAN_ID, type PostmanItem } from './generate.ts';

/** wrong houses before the right one glows */
const HINT_AFTER = 2;

export function Postman({ round, onAnswer, onComplete }: ExerciseProps) {
  const items = (round as Round).items as PostmanItem[];
  const audio = useRoundAudio();
  const demo = useDemo();
  const [index, setIndex] = useState(0);
  const [letter, setLetter] = useState(0);
  const [delivered, setDelivered] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number[]>([]);
  const [shake, setShake] = useState(0);
  const shownAt = useRef(Date.now());
  const busy = useRef(false);
  const item = items[index]!;
  const target = item.letters[letter];
  const house = target === undefined ? undefined : item.houses[target];
  const withInstruction = useOpensWithInstruction(index);
  const left = item.houses.length - delivered.length - wrong.length;
  const glowing = demo || wrong.length >= HINT_AFTER || (wrong.length > 0 && left <= 1) ? target : undefined;

  useEffect(() => {
    shownAt.current = Date.now();
    if (withInstruction) void audio.instruction(POSTMAN_ID);
    return () => audio.stop();
  }, [index, audio, withInstruction]);

  const deliver = (to: number) => {
    if (busy.current || target === undefined || !house || delivered.includes(to) || wrong.includes(to)) return;
    audio.stop();
    const log = (correct: boolean, attempt: 1 | 2) =>
      onAnswer(
        makeAnswer(round, {
          itemId: wordItemId(house.wordId),
          target: house.text,
          given: item.houses[to]!.text,
          correct,
          attempt,
          position: index * item.houses.length + letter,
          latencyMs: Date.now() - shownAt.current,
        }),
      );
    if (to !== target) {
      if (wrong.length < 2) log(false, wrong.length === 0 ? 1 : 2);
      setWrong([...wrong, to]);
      setShake((n) => n + 1);
      // the first wrong house: hear the word, slowly
      if (wrong.length === 0) void audio.word(house.wordId, house.text, true);
      return;
    }
    if (wrong.length === 0) log(true, 1);
    else if (wrong.length === 1) log(true, 2);
    busy.current = true;
    const done = [...delivered, to];
    setDelivered(done);
    const run = audio.sequence();
    void (async () => {
      // the resident opens the door and says its name
      await audio.word(house.wordId, house.text);
      if (!run.alive()) return;
      const next = () => {
        busy.current = false;
        shownAt.current = Date.now();
        setWrong([]);
        setShake(0);
        if (letter + 1 < item.letters.length) return setLetter(letter + 1);
        if (index + 1 >= items.length) return onComplete();
        setDelivered([]);
        setLetter(0);
        setIndex(index + 1);
      };
      if (done.length === item.houses.length) void audio.praiseThen(next);
      else next();
    })();
  };

  const drag = useDragOrTap((zone) => {
    const to = zone instanceof HTMLElement ? Number(zone.dataset.house) : NaN;
    if (!Number.isNaN(to)) deliver(to);
  }, '.postman-house');

  return (
    <div className="exercise-stage postman">
      <div className="postman-bag">
        {house && (
          <div key={`${index}-${letter}-${shake}`} className={`envelope${shake ? ' envelope--back' : ''}`} {...drag} style={{ ...drag.style, ...wordFit(house.text) }}>
            <svg className="envelope__flap" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
              <path d="M2 2 L50 36 L98 2" />
            </svg>
            <span className="envelope__word">{house.text}</span>
          </div>
        )}
        <span className="postman-left" aria-hidden>
          {item.letters.slice(letter + 1).map((k) => (
            <span key={k} className="postman-left__one" />
          ))}
        </span>
      </div>

      <div className={`postman-street postman-street--${item.houses.length}`}>
        {item.houses.map((h, i) => {
          const isIn = delivered.includes(i);
          return (
            <button
              key={h.wordId}
              type="button"
              data-house={i}
              className={`postman-house${isIn ? ' postman-house--in' : ''}${wrong.includes(i) ? ' faded' : ''}${glowing === i ? ' hint' : ''}`}
              disabled={isIn}
              onClick={() => deliver(i)}
            >
              <svg className="postman-house__shape" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                <path className="street-roof" d="M4 40 L50 6 L96 40 Z" />
                <rect className="street-wall" x="12" y="38" width="76" height="58" rx="4" />
              </svg>
              <span className="postman-house__window">
                <Picture imageId={h.imageId} size={80} />
              </span>
              {isIn && <span className="postman-house__mail" aria-hidden />}
              {demo && glowing === i && <Hand />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
