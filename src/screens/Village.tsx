// «Ο Δρόμος των γραμμάτων» (PRD §5, village review phase 2): one house per letter
// learned, the letter on its door, one row of houses per unit of the book. A house
// opens to show its residents: the words found, each with its picture and its
// written word (a tap on the picture says it; the word itself is for reading), and
// silhouettes for the words still to meet. A full house has a flag on its roof.
// Letters not learned yet are empty plots, so nothing unreadable is on screen.

import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../app/AppContext.tsx';
import { isTextAllowed } from '../engine/allowedWords.ts';
import { wordGraphemes } from '../exercises/pool.ts';
import { t } from '../i18n.ts';
import { worldItems } from '../storage/progress.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { HomeIcon, NextIcon, StarIcon } from '../ui/Icons.tsx';
import { Picture } from '../ui/Picture.tsx';
import { DressedMascot } from '../village/DressedMascot.tsx';
import { ShopPanel } from '../village/ShopPanel.tsx';
import { buildStreet, type House } from '../village/street.ts';

/** The house on the street: its letter on the door, how full it is, a flag when complete. */
function HouseButton({ house, unit, onOpen }: { house: House; unit: number; onOpen(): void }) {
  const share = house.residents.length ? house.found / house.residents.length : 0;
  return (
    <button type="button" className={`street-house street-house--unit${unit}${house.complete ? ' street-house--complete' : ''}`} aria-label={house.grapheme} onClick={onOpen}>
      <svg viewBox="0 0 100 100" aria-hidden>
        {house.complete && (
          <g className="street-flag">
            <line x1="50" y1="4" x2="50" y2="24" />
            <path d="M50 4 L68 9 L50 14 Z" />
          </g>
        )}
        <path className="street-roof" d="M8 44 L50 16 L92 44 Z" />
        <rect className="street-wall" x="16" y="42" width="68" height="54" rx="4" />
        <rect className="street-door" x="34" y="52" width="32" height="44" rx="6" />
      </svg>
      <span className="street-letter">{house.grapheme}</span>
      <span className="street-meter" aria-hidden>
        <span style={{ width: `${Math.round(share * 100)}%` }} />
      </span>
    </button>
  );
}

function HouseView({ house, onClose }: { house: House; onClose(): void }) {
  const { audio, allow } = useApp();
  useEffect(() => {
    // a full house: a little party
    if (house.complete) void audio.play({ kind: 'praise', key: '1' });
    return () => audio.stop();
  }, [audio, house.complete]);

  return (
    <div className="house-view" role="dialog" aria-label={house.grapheme}>
      <div className="house-view__top">
        <span className={house.complete ? 'mascot-hop mascot-hop--loop' : undefined}>
          <DressedMascot mood="happy" size={100} />
        </span>
        <span className="house-view__door">{house.grapheme}</span>
        <IconButton label={t('nav.next')} variant="primary" onClick={onClose}>
          <NextIcon />
        </IconButton>
      </div>
      <div className="house-view__residents">
        {house.residents.map(({ word, found }) =>
          found ? (
            <div key={word.id} className="resident">
              <button type="button" className="resident__picture" aria-label={t('exercise.listen')} onClick={() => {
                  audio.stop();
                  void audio.play({ kind: 'word', key: word.id, text: word.text });
                }}>
                <Picture imageId={word.imageId!} size={80} />
              </button>
              {/* the word to read: never spoken from here */}
              <span className="resident__word">{isTextAllowed(word.text, allow) ? word.text : ''}</span>
            </div>
          ) : (
            <div key={word.id} className="resident resident--to-meet" aria-hidden>
              <span className="resident__picture">
                <Picture imageId={word.imageId!} size={80} className="picture--shadow" />
              </span>
              <span className="resident__word" />
            </div>
          ),
        )}
      </div>
    </div>
  );
}

export function Village({ onHome }: { onHome(): void }) {
  const { db, child, content, allow, settings, audio } = useApp();
  const [found, setFound] = useState<Set<string> | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [shopOpen, setShopOpen] = useState(false);

  useEffect(() => {
    void worldItems(db, child.id).then((all) => setFound(new Set(all.filter((i) => i.kind === 'word').map((i) => i.ref))));
  }, [db, child.id]);

  useEffect(() => {
    void audio.play({ kind: 'instruction', key: 'street' });
    return () => audio.stop();
  }, [audio]);

  const street = useMemo(
    () =>
      found ? buildStreet(content.order.order.slice(0, settings.upToPosition), content.words, (w) => isTextAllowed(w.text, allow), found, wordGraphemes) : [],
    [found, content, allow, settings.upToPosition],
  );
  const byLetter = new Map(street.map((h) => [h.grapheme, h]));
  const units = content.curriculum.units.map((u) => u.graphemes).filter((g) => g.length > 0);
  const house = open ? byLetter.get(open) : undefined;

  return (
    <main className="screen village street">
      <div className="village-bar village-bar--top">
        <IconButton label={t('nav.home')} onClick={onHome}>
          <HomeIcon />
        </IconButton>
        <DressedMascot mood="happy" size={96} />
        <button type="button" className="star-count star-count--shop" aria-label={t('shop.open')} onClick={() => setShopOpen(true)}>
          <StarIcon size={48} />
          <span>{child.stars}</span>
        </button>
      </div>
      <div className="street-rows">
        {units.map((row, r) => (
          <div key={r} className="street-row">
            {row.map((g) => {
              const h = byLetter.get(g);
              return h ? <HouseButton key={g} house={h} unit={r + 1} onOpen={() => setOpen(g)} /> : <span key={g} className="street-plot" aria-hidden />;
            })}
          </div>
        ))}
      </div>
      {house && <HouseView house={house} onClose={() => setOpen(null)} />}
      {shopOpen && <ShopPanel onClose={() => setShopOpen(false)} onBought={() => undefined} />}
    </main>
  );
}
