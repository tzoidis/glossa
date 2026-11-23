// One session: 3 rounds, breaks, station choices, daily time limit (PRD §5).

import { useEffect, useReducer, useState } from 'react';
import { useApp } from '../app/AppContext.tsx';
import { sessionReducer, startSession } from '../engine/session.ts';
import { t } from '../i18n.ts';
import { addDailyTime } from '../storage/db.ts';
import { IconButton } from '../ui/IconButton.tsx';
import { HomeIcon, StarIcon, VillageIcon } from '../ui/Icons.tsx';
import { DressedMascot } from '../village/DressedMascot.tsx';
import { BreakView } from './BreakView.tsx';
import { RoundPlayer } from './RoundPlayer.tsx';
import { StationChoice } from './StationChoice.tsx';
import { useStations, useTreat } from './useStations.ts';
import { BushPeek } from '../ui/Icons.tsx';

const TICK_MS = 15_000;

export function Session({ firstExerciseId, onHome, onVillage }: { firstExerciseId: string; onHome(): void; onVillage(): void }) {
  const { db, child, settings, audio } = useApp();
  const [state, dispatch] = useReducer(sessionReducer, firstExerciseId, startSession);
  const nextStations = useStations();
  const treatId = useTreat();
  const [treat, setTreat] = useState(false);
  const { phase } = state;
  // after a full day (not when the time ran out), something hides in a bush
  const offerTreat = phase.kind === 'done' && phase.reason === 'complete' && treatId !== null && !treat;

  // Count play time while the app is visible; stored, so a reload does not reset it.
  useEffect(() => {
    const limitMs = settings.dailyLimitMinutes * 60_000;
    // the seconds since the last tick are added when the session ends, so short visits add up
    let last = Date.now();
    const id = setInterval(() => {
      last = Date.now();
      if (document.visibilityState !== 'visible') return;
      void addDailyTime(db, child.id, TICK_MS).then((total) => {
        if (total >= limitMs) dispatch({ type: 'limitReached' });
      });
    }, TICK_MS);
    return () => {
      clearInterval(id);
      const rest = Math.min(TICK_MS, Date.now() - last);
      if (document.visibilityState === 'visible' && rest > 0) void addDailyTime(db, child.id, rest);
    };
  }, [db, child.id, settings.dailyLimitMinutes]);

  useEffect(() => {
    if (treat) return;
    const key = phase.kind === 'choose' ? 'choose-station' : phase.kind === 'done' ? (phase.reason === 'limit' ? 'see-you-tomorrow' : 'round-complete') : null;
    if (!key) return;
    const run = audio.sequence();
    void (async () => {
      await audio.play({ kind: 'instruction', key });
      if (offerTreat && run.alive()) await audio.play({ kind: 'instruction', key: 'bush-invite' });
    })();
    return () => audio.stop();
  }, [phase, audio, treat, offerTreat]);

  if (treat && treatId) {
    const back = () => setTreat(false);
    return (
      <main className="screen session">
        <RoundPlayer key="treat" exerciseId={treatId} treat onComplete={back} onSkip={back} onLeave={onHome} />
      </main>
    );
  }

  switch (phase.kind) {
    case 'play':
      return (
        <main className="screen session">
          <RoundPlayer
            key={`${state.round}-${phase.exerciseId}`}
            exerciseId={phase.exerciseId}
            onComplete={() => dispatch({ type: 'roundComplete' })}
            onSkip={() => dispatch({ type: 'roundSkipped', options: nextStations([...state.played, phase.exerciseId]).filter((id) => id !== phase.exerciseId) })}
            onLeave={onHome}
          />
        </main>
      );

    case 'break':
      return (
        <main className="screen screen--center">
          <BreakView onContinue={() => dispatch({ type: 'continue', options: nextStations(state.played) })} />
        </main>
      );

    case 'choose':
      return (
        <main className="screen home-body">
          <DressedMascot mood="happy" size={160} />
          <StationChoice options={phase.options} onPick={(id) => dispatch({ type: 'choose', exerciseId: id })} />
        </main>
      );

    case 'done':
      return (
        <main className="screen screen--center done">
          <span className="mascot-hop mascot-hop--loop">
            <DressedMascot mood={phase.reason === 'limit' ? 'encouraging' : 'happy'} size={220} />
          </span>
          {state.played.length > 0 && (
            <div className="stars-row">
              {state.played.map((_, i) => (
                <StarIcon key={i} size={72} />
              ))}
            </div>
          )}
          {offerTreat && (
            <button type="button" className="treat-button" aria-label={t('treat.open')} onClick={() => setTreat(true)}>
              <BushPeek />
            </button>
          )}
          <div className="button-row">
            <IconButton label={t('nav.village')} onClick={onVillage}>
              <VillageIcon />
            </IconButton>
            <IconButton label={t('nav.home')} variant="primary" onClick={onHome}>
              <HomeIcon />
            </IconButton>
          </div>
        </main>
      );
  }
}
