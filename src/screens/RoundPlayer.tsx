// Generates one round of an exercise and records every answer. The first time an
// exercise type is played, one practice question with the demo hand comes first
// and does not count (PRD §4).

import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/AppContext.tsx';
import { buildGenerateContext } from '../app/generateContext.ts';
import { firstAttemptShare } from '../engine/adaptive.ts';
import { newSeed } from '../engine/rng.ts';
import type { AnswerLog, Level, Round } from '../engine/types.ts';
import { findExercise } from '../exercises/registry.ts';
import { DemoProvider, InstructionHeard } from '../exercises/shared/demo.tsx';
import { completeRound, dueReviewKeys, recentWordIds, recordAnswer } from '../storage/progress.ts';
import { localDate } from '../storage/schema.ts';
import { RoundBar, type Reaction } from './RoundBar.tsx';

/** what a question is about: its word, or its target for questions without one (a syllable) */
const wordIdOfItem = (item: unknown) => {
  const i = item as { wordId?: string; target?: unknown };
  return i.wordId ?? String(i.target ?? '');
};

/** these log one answer per pair, letter or word, not one per board: no pebbles there */
export const NO_PEBBLES = new Set(['upper-lower', 'word-pairs', 'postman', 'soup']);

export function RoundPlayer({
  exerciseId,
  treat = false,
  onComplete,
  onSkip,
  onLeave,
}: {
  exerciseId: string;
  /** the day's treat after the rounds: no star (see completeRound) */
  treat?: boolean;
  onComplete(): void;
  onSkip(): void;
  onLeave(): void;
}) {
  const app = useApp();
  const { db, child } = app;
  const entry = findExercise(exerciseId);
  const [round, setRound] = useState<Round | null>(null);
  const [practice, setPractice] = useState<Round | null>(null);
  const [demoDone, setDemoDone] = useState(() => app.settings.seenDemos.includes(exerciseId));
  const demoShown = useRef(!demoDone);
  const finished = useRef(false);
  const answers = useRef<AnswerLog[]>([]);
  // questions solved so far: one right answer ends each question
  const [solved, setSolved] = useState(0);
  const [reaction, setReaction] = useState<Reaction | null>(null);

  useEffect(() => {
    if (!entry) return;
    let cancelled = false;
    (async () => {
      const seed = newSeed();
      const inputs = {
        content: app.content,
        allow: app.allow,
        recentWordIds: await recentWordIds(db, child.id),
        reviewQueue: await dueReviewKeys(db, child.id, child.roundsPlayed),
      };
      try {
        // the child's level for this exercise; a lower one if the words run short there
        let r: Round | undefined;
        for (let level: number = child.levels?.[exerciseId]?.level ?? 1; !r; level--) {
          try {
            r = entry.module.generate(buildGenerateContext({ ...inputs, level: level as Level, seed, names: entry.names }));
          } catch (e) {
            if (level === 1) throw e;
          }
        }
        if (!cancelled) setRound({ ...r, seed });
        if (!demoDone) {
          // practice on a word the real round does not use, if there is one; always at level 1;
          // if that fails, the round's own first question is the practice (the round stays)
          const used = new Set(r.items.map(wordIdOfItem));
          let item: unknown = r.items[0];
          let extra: Round = r;
          try {
            extra = entry.module.generate(buildGenerateContext({ ...inputs, level: 1, recentWordIds: [...used], seed: seed ^ 0x9e3779b9, names: entry.names }));
            const first = wordIdOfItem(r.items[0]);
            item =
              extra.items.find((i) => !used.has(wordIdOfItem(i))) ?? // a word the round does not use
              extra.items.find((i) => wordIdOfItem(i) !== first) ?? // at least not the round's first question
              r.items[0];
          } catch (e) {
            console.error(`practice ${exerciseId} seed=${seed}`, e);
          }
          if (!cancelled) setPractice({ ...extra, id: `${extra.id}-demo`, items: [item] });
        }
      } catch (e) {
        // not enough content right now: skip the round (no star), never show a locked word
        console.error(`generate ${exerciseId} seed=${seed}`, e);
        if (!cancelled) onSkip();
      }
    })();
    return () => {
      cancelled = true;
    };
    // generate once per mounted round (Session remounts per round via key)
  }, []);

  if (!entry) return null;
  const bar = (inDemo: boolean) => (
    <RoundBar exerciseId={exerciseId} total={inDemo || !round || NO_PEBBLES.has(exerciseId) ? null : round.items.length} done={solved} reaction={inDemo ? null : reaction} onLeave={onLeave} />
  );
  if (!round) return <div className="exercise-stage" />;
  const { Component } = entry.module;

  if (!demoDone) {
    if (!practice) return <div className="exercise-stage" />;
    const finishDemo = async () => {
      try {
        await db.settings.update(child.id, { seenDemos: [...app.settings.seenDemos, exerciseId] });
        await app.refresh();
      } catch (e) {
        // the demo may show again next time; the round must go on now
        console.error('finishDemo', e);
      }
      setDemoDone(true);
    };
    return (
      <>
        {bar(true)}
        <DemoProvider>
          <Component key="demo" round={practice} onAnswer={() => {}} onComplete={() => void finishDemo()} />
        </DemoProvider>
      </>
    );
  }

  const onAnswer = (a: AnswerLog) => {
    answers.current.push(a);
    if (a.correct) setSolved((n) => n + 1);
    setReaction((r) => ({ right: a.correct, n: (r?.n ?? 0) + 1 }));
    void recordAnswer(db, { ...a, childId: child.id }, child.roundsPlayed).catch((e) => console.error('recordAnswer', e));
  };

  const complete = () => {
    if (finished.current) return;
    finished.current = true;
    void completeRound(db, child.id, { exerciseId, share: firstAttemptShare(answers.current), ...(treat ? { treatOn: localDate(Date.now()) } : {}) })
      .then(() => app.refresh())
      .finally(onComplete);
  };

  const real = <Component key="round" round={round} onAnswer={onAnswer} onComplete={complete} />;
  // the demo just played the instruction: do not repeat it
  return (
    <>
      {bar(false)}
      {demoShown.current ? <InstructionHeard>{real}</InstructionHeard> : real}
    </>
  );
}
