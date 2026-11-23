// The hedgehog's pot: the shadows of what is in the soup on top, the pot, and the
// syllable cards around it. Drag a card into the pot or tap it; a card in the pot
// comes out with a tap. Two cards in the pot: a word jumps out and says its name, or
// the pot goes «μπλουπ» and gives them back. After two «μπλουπ» in a row the next
// card to use glows (the app's usual help). See generate.ts for the rules.

import { useEffect, useRef, useState } from 'react';
import type { Round } from '../../engine/types.ts';
import { t } from '../../i18n.ts';
import { Picture } from '../../ui/Picture.tsx';
import { makeAnswer, wordItemId } from '../answer.ts';
import { Hand, useDemo, useOpensWithInstruction } from '../shared/demo.tsx';
import { useDragOrTap } from '../shared/useDragOrTap.ts';
import { useLater } from '../shared/useLater.ts';
import { useRoundAudio } from '../shared/useRoundAudio.ts';
import type { ExerciseProps } from '../types.ts';
import { SOUP_ID, type SoupCard, type SoupItem } from './generate.ts';

/** «μπλουπ» in a row before a card glows */
const HINT_AFTER = 2;
/** the two cards are seen together in the pot before it answers */
const COOK_MS = 700;

function CardButton({ card, glow, hand, onUse }: { card: SoupCard; glow: boolean; hand: boolean; onUse(): void }) {
  const drag = useDragOrTap(onUse, '.soup-pot');
  return (
    <button type="button" className={`soup-card${glow ? ' hint' : ''}`} {...drag}>
      {card.s}
      {hand && <Hand />}
    </button>
  );
}

function PotSvg() {
  return (
    <svg className="soup-pot__shape" viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden>
      <rect x="2" y="30" width="22" height="12" rx="6" className="soup-pot__handle" />
      <rect x="176" y="30" width="22" height="12" rx="6" className="soup-pot__handle" />
      <path d="M18 24 H182 L170 104 Q166 118 150 118 H50 Q34 118 30 104 Z" className="soup-pot__body" />
      <ellipse cx="100" cy="26" rx="84" ry="12" className="soup-pot__soup" />
    </svg>
  );
}

export function Soup({ round, onAnswer, onComplete }: ExerciseProps) {
  const items = (round as Round).items as SoupItem[];
  const audio = useRoundAudio();
  const demo = useDemo();
  const later = useLater();
  const [index, setIndex] = useState(0);
  const [pot, setPot] = useState<string[]>([]);
  const [gone, setGone] = useState<string[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const [blups, setBlups] = useState(0);
  const [stir, setStir] = useState(0);
  const [popped, setPopped] = useState<string | null>(null);
  const busy = useRef(false);
  const shownAt = useRef(Date.now());
  const item = items[index]!;
  const withInstruction = useOpensWithInstruction(index);
  const cardOf = (id: string) => item.cards.find((c) => c.id === id)!;

  useEffect(() => {
    shownAt.current = Date.now();
    if (withInstruction) void audio.instruction(SOUP_ID);
    return () => audio.stop();
  }, [index, audio, withInstruction]);

  // the help: the next card of the first word still in the soup (or the wrong card out of the pot)
  const next = item.words.find((w) => !found.includes(w.wordId));
  let glowing: string | undefined;
  if (next && (demo || blups >= HINT_AFTER)) {
    const [first, second] = [`${next.wordId}-0`, `${next.wordId}-1`];
    if (pot.length === 0) glowing = first;
    else if (pot.length === 1) glowing = pot[0] === first ? second : pot[0];
  }

  const cook = (inPot: string[]) => {
    busy.current = true;
    later(() => {
      const [a, b] = inPot.map(cardOf) as [SoupCard, SoupCard];
      const word = a.wordId !== null && a.wordId === b.wordId && a.id.endsWith('-0') ? item.words.find((w) => w.wordId === a.wordId) : undefined;
      if (!word) {
        setStir((n) => n + 1);
        setBlups((n) => n + 1);
        void audio.instruction('soup-blup');
        later(() => {
          setPot([]);
          busy.current = false;
        }, 900);
        return;
      }
      onAnswer(
        makeAnswer(round, {
          itemId: wordItemId(word.wordId),
          target: word.text,
          given: word.text,
          correct: blups === 0,
          attempt: 1,
          position: index * item.words.length + found.length,
          latencyMs: Date.now() - shownAt.current,
        }),
      );
      shownAt.current = Date.now();
      const nowFound = [...found, word.wordId];
      setFound(nowFound);
      setGone((g) => [...g, ...inPot]);
      setPot([]);
      setBlups(0);
      setPopped(word.wordId);
      const run = audio.sequence();
      void (async () => {
        // out it jumps and says its name
        await audio.word(word.wordId, word.text);
        if (!run.alive()) return;
        setPopped(null);
        if (nowFound.length < item.words.length) {
          busy.current = false;
          return;
        }
        void audio.praiseThen(() => {
          busy.current = false;
          if (index + 1 >= items.length) return onComplete();
          setGone([]);
          setFound([]);
          setIndex(index + 1);
        });
      })();
    }, COOK_MS);
  };

  const use = (card: SoupCard) => {
    if (busy.current || gone.includes(card.id)) return;
    audio.stop();
    if (pot.includes(card.id)) return setPot(pot.filter((id) => id !== card.id));
    const inPot = [...pot, card.id];
    setPot(inPot);
    if (inPot.length === 2) cook(inPot);
  };

  const poppedWord = item.words.find((w) => w.wordId === popped);

  return (
    <div className="exercise-stage soup">
      <div className="soup-wanted">
        {item.words.map((w) => (
          <button
            key={w.wordId}
            type="button"
            className={`soup-wanted__one${found.includes(w.wordId) ? ' soup-wanted__one--found' : ''}`}
            aria-label={t('exercise.listen')}
            onClick={() => {
              audio.stop();
              void audio.word(w.wordId, w.text);
            }}
          >
            <Picture imageId={w.imageId} size={64} className={found.includes(w.wordId) ? undefined : 'picture--shadow'} />
          </button>
        ))}
      </div>

      <div key={stir} className={`soup-pot${stir ? ' soup-pot--blup' : ''}`}>
        <PotSvg />
        <div className="soup-pot__in">
          {pot.map((id) => (
            <button key={id} type="button" className={`soup-card soup-card--in${glowing === id ? ' hint' : ''}`} onClick={() => use(cardOf(id))}>
              {cardOf(id).s}
              {demo && glowing === id && <Hand />}
            </button>
          ))}
        </div>
        {poppedWord && (
          <span className="soup-pop">
            <Picture imageId={poppedWord.imageId} size={110} />
          </span>
        )}
      </div>

      <div className="soup-cards">
        {item.cards.map((card) =>
          gone.includes(card.id) || pot.includes(card.id) ? (
            <span key={card.id} className="soup-card soup-card--empty" aria-hidden />
          ) : (
            <CardButton key={card.id} card={card} glow={glowing === card.id} hand={demo && glowing === card.id} onUse={() => use(card)} />
          ),
        )}
      </div>
    </div>
  );
}
