// The pairs board: cards face down; a picture card says its name when turned, a word
// card is only read. A picture and its word stay open; two others turn back. A pair
// counts as missed only when the child had seen both its cards and still turned a
// wrong one after one of them (as in «Μεγάλα και μικρά»): a reading slip, not memory.

import { useEffect, useRef, useState } from 'react';
import type { Round } from '../../engine/types.ts';
import { t } from '../../i18n.ts';
import { Picture } from '../../ui/Picture.tsx';
import { makeAnswer, wordItemId } from '../answer.ts';
import { Hand, useDemo, useOpensWithInstruction } from '../shared/demo.tsx';
import { useLater } from '../shared/useLater.ts';
import { useRoundAudio } from '../shared/useRoundAudio.ts';
import type { ExerciseProps } from '../types.ts';
import { WORD_PAIRS_ID, type PairCard, type PairsItem } from './generate.ts';

const TURN_BACK_MS = 1200;

/** a long word gets a smaller size, so it fits its card */
const wordSize = (text: string) => `${Math.min(0.55, 2.4 / Array.from(text).length)}em`;

export function WordPairs({ round, onAnswer, onComplete }: ExerciseProps) {
  const items = (round as Round).items as PairsItem[];
  const audio = useRoundAudio();
  const demo = useDemo();
  const later = useLater();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const seen = useRef(new Set<string>());
  const missed = useRef(new Set<string>());
  const shownAt = useRef(Date.now());
  const busy = useRef(false);
  const item = items[index]!;
  const withInstruction = useOpensWithInstruction(index);
  const wordOf = (id: string) => item.words.find((w) => w.wordId === id)!;

  useEffect(() => {
    shownAt.current = Date.now();
    if (withInstruction) void audio.instruction(WORD_PAIRS_ID);
    return () => audio.stop();
  }, [index, audio, withInstruction]);

  const log = (wordId: string, given: string, correct: boolean, attempt: 1 | 2) =>
    onAnswer(
      makeAnswer(round, {
        itemId: wordItemId(wordId),
        target: wordOf(wordId).text,
        given,
        correct,
        attempt,
        position: index,
        latencyMs: Date.now() - shownAt.current,
      }),
    );

  const turn = (card: PairCard) => {
    if (busy.current || open.includes(card.id) || matched.includes(card.wordId)) return;
    // the picture says its name; the written word is for reading
    audio.stop();
    if (card.kind === 'picture') void audio.word(card.wordId, wordOf(card.wordId).text);
    const firstId = open[0];
    if (!firstId) {
      seen.current.add(card.id);
      setOpen([card.id]);
      return;
    }
    const first = item.cards.find((c) => c.id === firstId)!;
    const knewIt = item.cards.some((o) => o.wordId === first.wordId && o.id !== first.id && seen.current.has(o.id));
    seen.current.add(card.id);
    setOpen([firstId, card.id]);

    if (first.wordId === card.wordId) {
      log(card.wordId, wordOf(card.wordId).text, true, missed.current.has(card.wordId) ? 2 : 1);
      const done = [...matched, card.wordId];
      setMatched(done);
      setOpen([]);
      if (done.length === item.words.length) {
        busy.current = true;
        later(() => {
          void audio.praiseThen(() => {
            busy.current = false;
            if (index + 1 >= items.length) return onComplete();
            seen.current = new Set();
            missed.current = new Set();
            setMatched([]);
            setIndex(index + 1);
          });
        }, 700);
      }
      return;
    }

    if (knewIt && !missed.current.has(first.wordId)) {
      missed.current.add(first.wordId);
      log(first.wordId, wordOf(card.wordId).text, false, 1);
    }
    busy.current = true;
    later(() => {
      busy.current = false;
      setOpen([]);
    }, TURN_BACK_MS);
  };

  // the demo hand: the partner of the open card, else the first card of a pair still hidden
  const openCard = item.cards.find((c) => c.id === open[0]);
  const handOn = demo
    ? openCard
      ? item.cards.find((c) => c.wordId === openCard.wordId && c.id !== openCard.id)?.id
      : item.cards.find((c) => !matched.includes(c.wordId))?.id
    : undefined;

  return (
    <div className="exercise-stage word-pairs">
      <div className={`memory-grid memory-grid--${item.cards.length}`}>
        {item.cards.map((card) => {
          const faceUp = open.includes(card.id) || matched.includes(card.wordId);
          const word = wordOf(card.wordId);
          return (
            <button
              key={card.id}
              type="button"
              data-pair={card.wordId}
              className={`memory-card pair-card ${faceUp ? 'face-up' : ''} ${matched.includes(card.wordId) ? 'matched' : ''}`}
              aria-label={faceUp && card.kind === 'word' ? word.text : t('exercise.upper-lower.card')}
              onClick={() => turn(card)}
            >
              {faceUp &&
                (card.kind === 'picture' ? (
                  <Picture imageId={word.imageId} size={88} className="pair-card__picture" />
                ) : (
                  <span className="pair-card__word" style={{ fontSize: wordSize(word.text) }}>
                    {word.text}
                  </span>
                ))}
              {handOn === card.id && <Hand />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
