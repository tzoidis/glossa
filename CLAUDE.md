# Glossa

Offline PWA with Greek reading games for a first-grade child, following the book «Η γλώσσα μας» (2025-26) letter by letter. The spec is `PRD – Παιχνίδι Γλώσσας Α' Δημοτικού.md`; read the relevant section before changing behavior.

## Commands

- `npm run dev` – Vite dev server
- `npm run dev:lan` – dev server reachable from the tablet on the home Wi-Fi (plain http: no secure-context APIs without a fallback)
- `npm test` – Vitest (`npm run test:watch` for watch mode)
- `npm run validate-content` – checks `src/content/*.json` (runs in CI)
- `npm run typecheck` – `tsc -b`
- `npm run build` – typecheck + production build
- `npm run ci` – everything CI runs, in order
- `npm run word-list` – regenerates `docs/word-list.md` (the parent's approval list) from `words.json`
- `npm run build && npm run preview` – production build with the service worker (the dev server has no service worker)
- Dev only: `http://localhost:5173/?try` lists every game; `?try=<exercise id>&pos=<n>&level=1|2|3[&seed=n]` plays one game at one letter and level, `?try=screen:<name>` shows a screen around the games (`src/dev/TryScreen.tsx`, not in the production build, answers not stored)
- `npm run play-all` – the robot player (`e2e/`, Playwright in the local Edge, dev server on port 5199, silent audio via the dev-only `?fast`): plays every game to the end and a whole day from «Πάμε!» to the parent screen at 4 screen sizes, failing on page errors, a round that never ends, overflow, child buttons under 44px or unlearned letters on screen. Local only (not in CI); `PLAY=full` adds every letter stage × level. Screenshots go to `play-shots/<size>/` and the report to `play-report/` (`npm run play-report`), both git-ignored. Run it after layout or game changes.
- `bash scripts/icons/render.sh` – re-renders the PNG app icons from `public/icon.svg` with headless Edge
- `python scripts/voice/generate.py` – re-creates the instruction and praise clips (`src/audio/files/`) from `audio.json` with the ElevenLabs voice «Eleni» (eleven_multilingual_v2, 24 kHz / 48 kbps); needs Python (standard library only), network, and the parent's paid-plan key in `~/.elevenlabs-key` (never in the repo). `--engine edge` uses the old free Athina voice. Run it after changing a phrase in `audio.json`.
- `python scripts/voice/generate.py --words [--only <id>]` – the word clips (`src/audio/files/word/<id>.mp3`); run after adding a word (`src/audio/bundled.test.ts` fails until every bank word has one).
- `python scripts/voice/generate.py --sentences [--only <id>]` – the sentence clips (`src/audio/files/sentence/<id>.mp3`), heard only when the child asks or after a mistake; run after adding a sentence.
- `node scripts/voice/syllable-list.ts > syllables.json` then `python scripts/voice/generate.py --syllables syllables.json --skip-existing` – makes the syllable clips (`src/audio/files/syllable/<sound key>.mp3`); run after adding words or letters. Rerun until nothing is missing.

Node ≥ 22.18 (scripts in `scripts/` run as plain `.ts` via Node type stripping, so use only erasable TS syntax there: no enums, namespaces or parameter properties).

## Rules

- **No network calls in app code.** No `fetch`, XHR, WebSocket, external URLs, analytics or cookies. Fonts, images, audio and voices are all local. `src/repoRules.test.ts` enforces this. The one link out is the lamp on the start screen back to https://miaidea.gr/ (`src/ui/MiaideaLink.tsx`, same corner in every miaidea game): a plain link the user taps, never a request; its URL is `__MIAIDEA_URL__`, defined in `vite.config.ts` so the test keeps watching `src/`.
- **No new dependency without the user's approval.** The approved stack is in PRD §8 (Vite, React, TypeScript, Dexie, vite-plugin-pwa, dnd-kit, Vitest, Playwright), plus `fake-indexeddb` (dev only, approved for M2); add each only in the milestone that needs it.
- **NFC everywhere.** Normalize every text to NFC on input; content files must already be NFC (`validate-content` checks).
- **No Greek text hardcoded outside `src/content/`.** UI strings go in `src/content/ui.el.json` and are read with `t()` from `src/i18n.ts`. Test files are exempt. `src/repoRules.test.ts` enforces this.
- **The schemas in PRD §8 are the only source of truth** for `Word`, `Sentence`, `Story`, `Round`, `AnswerLog`, `ExerciseModule` and the Dexie tables.
- **Do not "fix" `curriculum.json` or word flags without asking.** Letter order and pronunciation flags come from the book and the parent.
- **The allowed-words rule (PRD §3) applies to every string that reaches the screen**: words, sentences, wrong choices, keyboard keys.
- **Every new exercise needs:** `requires`, a seeded property test, an audio instruction (file, not TTS), a first-time demo, and a tap alternative to every drag.
- The sound games use **syllables, not phonemes**: synthetic phonemes sound wrong (tried). Syllable clips are keyed by sound (`syllableSoundKey`: «τή», «τι» → `syllable/τι`) so homophone spellings share one clip.
- Every bank word, syllable, instruction and praise ships as a clip in one voice (Eleni). Device TTS is only a fallback for text without a clip (future sentences), only with a local `el-GR` voice; never for phonemes or letter names.
- Reading material is never played automatically.

## PWA

- vite-plugin-pwa, `registerType: 'prompt'`: a new version waits and is applied only on the start screen or from the parent screen (`src/app/appUpdate.ts`), never mid-round.
- Everything is precached, including bundled recordings in `src/audio/files/`; `base: './'` so the build works at a domain root or a subpath.
- `navigator.storage.persist()` runs at startup when installed.
- Hosted at https://glossa.miaidea.gr/ on Cloudflare Workers static assets (`wrangler.jsonc`, build command `npm run build`, headers incl. `noindex` in `public/_headers`); every push to `main` deploys. Moving from https://tzoidis.github.io/glossa/: until the child's progress has been carried over (parent screen, export there, import here), GitHub Pages keeps deploying too (`.github/workflows/ci.yml`); then the Pages job goes and the repo becomes private. The manifest `id` stays unset meanwhile: on the shared `tzoidis.github.io` origin a root id would clash with Mathimatika.
- The tab icon (`public/favicon.svg`) is the miaidea.gr lamp; the installed app keeps its own icons.
- Manual device checks (tablets and phones, iOS and Android): `docs/tablet-checklist.md`.
- Child screens size everything in rem (inline sizes via `rem()`/`square()` from `src/ui/rem.ts`, never px): the `html` font-size drops below 16px on phones so each exercise fits without scrolling (375×667 portrait, 667×375 landscape); the parent screen sets `html.parent-mode` and stays at 16px. On top of that base, `src/ui/fit.ts` grows each child screen (up to 1.5×, 30px) until it fills the screen, never wrapping a row or sentence more than at the base and never growing within a round; the village and the parent screen keep the base.

## Engine conventions

- **Position** = number of graphemes taught, counted along `curriculum.json` order (0 = transition only, 1 = «α» taught, …). `Word.minPosition` uses the same scale. The thematic units 5-7 (no graphemes) take one position each after the last letter (`GraphemeOrder.thematic`, `maxPosition`); their `skills` (question-mark, noun-endings, exclamation-mark) gate the exercises that need them (`requires.skills`) and the sentences ending in «;» or «!».
- Linguistic tables (multigraphs, vowels, homophone groups, flag triggers) live in `src/content/greek.json`, not in code.
- Sight words bypass both grapheme and flag checks (they are read whole; «έχει» has soft-g-ch). Diaeresis is a separate skill, `diaeresis`.
- Flags of bank words come from `words.json` and must match `detectFlags(text, syllables)`; `validate-content` reports a mismatch, and you ask before changing either. Free text uses detection without syllables, which errs on the strict side.
- `src/content/capacity.json` lists what each exercise shows and the positions (`checkpoints`) where capacity must reach the minimum. Engine code imported by `scripts/` must be erasable TS and use `with { type: 'json' }` for JSON imports.

## Session conventions

- Exercises register in `src/exercises/registry.ts` with a `mechanism` (station variety) and an `icon` (OpenMoji code, never a Latin-letter emoji). An exercise is offered only if `generate` does not throw `NotEnoughContent`.
- Pattern to copy for new exercises: `src/exercises/firstLetter/` and `joinSyllables/` — `generate.ts` (pure, uses `pickWords`/`isReadable` from `pool.ts`), the component (feedback: wrong choice fades, word replays slowly, the child tries once more alone, then the right one glows, child makes the right move; log attempt 1 and, after a mistake, attempt 2), `index.ts`, and a property test over `cases()` from `propertyTest.ts`.
- First-time demo: `RoundPlayer` wraps one practice item in `DemoProvider`; components render `<Hand />` on the right target when `useDemo()` is true. Drags use `useDragOrTap` so a tap always works too.
- `AnswerLog.itemId` is also the review-queue key: `word:<wordId>` or `grapheme:<g>` (helpers in `src/exercises/answer.ts`). Exercises leave `childId` empty; the session fills it.
- The pure session flow is `src/engine/session.ts`; persistence of answers, review queue, village items and stars is `src/storage/progress.ts`.
- `Picture` shows the bundled OpenMoji SVG (`src/assets/openmoji/<code>.svg`, unchanged, CC BY-SA 4.0); a code without one falls back to the device emoji font. After adding a word or an icon, run `node scripts/build-openmoji-subset.ts` (`src/ui/Picture.test.ts` fails until every word and station has its SVG).
- «Δικές μου λέξεις» (`src/screens/parent/MyWordsSection.tsx`, Dexie `customWords`): the app content is `withCustomWords(CONTENT, …)`. A name picked from `names.json` keeps its id, so its bundled clip plays; other words use the parent's recording (`word/<id>`) or the device voice. Names carry the `name` tag and reach only the games with `names: true` in the registry (they show the word whole or in syllables; the rest split it into small letters). After adding a name to `names.json`: `npm run word-list`, then the clips (`--words --only <id>` and the syllable list).
- The reading font is «Glossa Reading», an Andika subset renamed as the OFL requires (`scripts/fonts/build.py`). Credits for pictures, font and voice are in the parent screen's «Σχετικά»; keep them when an asset changes.

## Layout

```
src/
  content/    curriculum.json, words.json, names.json, sentences.json, stories.json, ui.el.json
  engine/     tokenizer, allowed words, round generator, adaptive, review queue, rng
  exercises/  one folder per exercise type (shared ExerciseModule interface)
  audio/      AudioService (+ MockAudioService), recordings list, bundled files
    files/    <kind>/<key>.<ext> clips shipped in the app (instruction/welcome.mp3, praise/1.mp3, syllable/σα.mp3)
  screens/    Start, Home, Village, Session, Parent
  storage/    Dexie db, migrations (append-only; openDb snapshots before upgrading), backup
scripts/      validate-content.ts, build-openmoji-subset.ts
```

## Milestones (PRD §9)

M0 scaffold/CI/CLAUDE.md · M1 tokenizer, allowed-words rule, validate-content with capacity · M2 schemas, Dexie, AudioService mock · M3 Start/Home/Village/session flow · M4 two prototype exercises · M5 remaining MVP exercises · M6 parent screen, export/import · M7 PWA/offline, `persist()`, tablet checklist.
