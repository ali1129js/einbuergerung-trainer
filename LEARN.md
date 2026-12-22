# LEARN.md — einbuergerung-trainer

A map of how `einbuergerung-trainer` is structured, how data flows from the official BAMF PDF into the app, and how the test suite verifies both code and question content. For shorter design notes on individual decisions, see [docs/LEARN.md](docs/LEARN.md).

## 1. Schema and data contract (`src/schema.ts`)

All question data is validated at runtime and in tests with Zod schemas in [src/schema.ts](src/schema.ts):

- `TOPICS`: the 8 fixed topic buckets (`Politik/Demokratie`, `Geschichte`, `Gesellschaft`, `Recht`, `Bundesländer`, `Europa`, `Wahlen`, `Alltag`).
- `SourceSchema`: records one independent answer source (`name`, `url`, `ref`, `answerIndex`, `answerText`).
- `ExplanationSchema`: optional English study notes (`why`, `trap`, `trick`), kept clearly separate from official BAMF text.
- `QuestionSchema`: validates a single item (`id` matching `G1..G300` or `BB1..BB10`, 4 non-empty options, optional `/img/<id>.png` path, `pdfPage`, and `sources`). Its `.superRefine()` enforces two invariants:
  1. `verified: true` is only valid when at least two sources agree with `answerIndex`.
  2. `state: 'Brandenburg'` is set if and only if `section === 'state'`.
- `QuestionsFileSchema`: wraps the `meta` header (`catalogVersion`, `pdfUrl`, `state`, `answerSources`) and the `questions` array stored in [data/questions.json](data/questions.json).

## 2. State layer (`src/state/` and `src/lib/`)

App state is split into three small React Context providers backed by `localStorage` via the `KV` adapter in [src/lib/storage.ts](src/lib/storage.ts):

- **Progress** ([src/state/ProgressContext.tsx](src/state/ProgressContext.tsx)): loads saved progress through `loadProgress(kv)`, exposes `record`, `recordMany`, and `reset`, and writes updates back with `saveProgress(kv, next)`. Pure transition logic lives in [src/lib/progress.ts](src/lib/progress.ts). If stored JSON fails Zod validation, [src/lib/storage.ts](src/lib/storage.ts) copies the raw value to a `.backup-<timestamp>` key and exposes `loadError` so user history is never silently dropped.
- **Theme** ([src/state/ThemeContext.tsx](src/state/ThemeContext.tsx)): wraps [src/lib/theme.ts](src/lib/theme.ts) to persist light/dark choice or follow `prefers-color-scheme` until the user picks one.
- **Locale** ([src/state/LocaleContext.tsx](src/state/LocaleContext.tsx)): wraps [src/lib/i18n.ts](src/lib/i18n.ts) to provide `locale`, `t` (UI strings), and `setLocale`, syncing the document attribute and storage on change.
- **Mock exams**: reproducible 33-question exams are built with a seeded PRNG in [src/lib/random.ts](src/lib/random.ts), composed in [src/lib/mockTest.ts](src/lib/mockTest.ts), and persisted in [src/lib/mockStore.ts](src/lib/mockStore.ts).

## 3. Data and scripts pipeline (`scripts/` and `data/`)

The 310 questions (300 general + 10 Brandenburg) are built from the official BAMF PDF plus two independent answer keys:

1. **Extract PDF text and images** (`npm run data:extract`):
   - [scripts/extract_pdf.py](scripts/extract_pdf.py) runs `pdftotext -layout` on the BAMF PDF to extract questions and options.
   - [scripts/crop_images.py](scripts/crop_images.py) uses PyMuPDF to crop embedded question pictures into [public/img](public/img).
2. **Scrape independent answer keys** (run manually when refreshing sources):
   - [scripts/scrape_oet.js](scripts/scrape_oet.js) scrapes the BAMF Online-Testcenter (`oet.bamf.de`).
   - [scripts/scrape_eto.js](scripts/scrape_eto.js) scrapes `einbuergerungstest-online.de`.
3. **Match, build, and merge explanations** (`npm run data:build`):
   - [scripts/match_sources.py](scripts/match_sources.py) aligns both answer sources to the PDF options by normalized text similarity (not option position).
   - [scripts/build_questions.py](scripts/build_questions.py) assembles [data/questions.json](data/questions.json), writes any disagreements to [CONFLICTS.md](CONFLICTS.md), and merges [data/explanations.json](data/explanations.json) via [scripts/apply_explanations.py](scripts/apply_explanations.py).

## 4. How tests and checks run

Vitest is configured in [vite.config.ts](vite.config.ts) (`environment: "node"` by default; UI tests opt into jsdom) and discovers both `src/**/*.test.{ts,tsx}` and `tests/**/*.test.{ts,tsx}`:

```bash
npm test            # vitest run (unit, UI, offline cache, and data-integrity tests)
npm run typecheck   # tsc --noEmit
npm run build       # tsc --noEmit && vite build
```

What the suites cover:

- **Content and schema checks**: [tests/questions.test.ts](tests/questions.test.ts) validates [data/questions.json](data/questions.json) against [src/schema.ts](src/schema.ts), checks that every picture question has a real file under [public/img](public/img), and ensures explanations and time-sensitive notes stay intact.
- **Core logic and storage**: [src/lib/mockTest.test.ts](src/lib/mockTest.test.ts), [src/lib/progress.test.ts](src/lib/progress.test.ts), and [src/lib/storage.test.ts](src/lib/storage.test.ts).
- **UI, i18n, theme, and PWA offline assets**: [tests/i18n.test.ts](tests/i18n.test.ts), [tests/i18n-ui.test.tsx](tests/i18n-ui.test.tsx), [tests/lightbox.test.tsx](tests/lightbox.test.tsx), [tests/theme.test.ts](tests/theme.test.ts), and [tests/offline-cache.test.ts](tests/offline-cache.test.ts).

For setup and feature overview, see [README.md](README.md).
