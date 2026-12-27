# Einbürgerungstest-Trainer (Brandenburg and Berlin)

Live: [einbuergerung-trainer.vercel.app](https://einbuergerung-trainer.vercel.app)

![Practice mode with instant feedback and an explanation](docs/screenshot.png)

## What I learned

See [docs/LEARN.md](docs/LEARN.md) for how dual-source verification, content tests, the seeded shuffle, and storage backups work, with pointers at the files.

## Data

- `data/questions.json`: 300 general questions plus the 10 for Brandenburg. Question and option wording comes from the BAMF Gesamtfragenkatalog PDF (Stand 07.05.2025), with options in PDF order.
- `data/berlin.json`: the 10 questions for Berlin (BE1 to BE10), from pages 122 to 126 of the same BAMF PDF. See [Berlin pack](#berlin-pack).
- `public/img/*.png`: pictures for the 15 image questions, cropped from the PDF.
- `src/schema.ts`: zod schema. `tests/questions.test.ts`: vitest checks (`npm test`).
- `CONFLICTS.md`: answer-key disagreements and the checks done by hand.

## Answer key
Each answer has to be confirmed by two sources, and every answer is mapped onto the PDF option order by matching option text, not position:
1. **BAMF Online-Testcenter** (`oet.bamf.de/ords/oetut/f?p=514:1`, Bundesland Brandenburg, 310 Aufgaben). The page HTML marks the correct option with `id="FARBE"`. Scraper: `scripts/scrape_oet.js`.
2. **einbuergerungstest-online.de** (`/fragen/1..10/` and `/fragen/bb`). The correct option is marked with ✅. Scraper: `scripts/scrape_eto.js`.

`verified: true` means both sources give the same answer.

## Berlin pack

The State / Bundesland picker in the header switches between Brandenburg (default) and Berlin. Each Land shows the 300 general questions and its own 10 state questions in practice, mock tests, weak questions and progress. Progress is stored by question id, so switching never changes or removes saved progress. The chosen Land is saved in `einb-trainer.land.v1`. Each Land keeps its own mock test; Brandenburg keeps the original key.

Berlin answers were checked on 27.12.2026 against two sources, which agree on all 10:

1. [einbuergerungstest-online.de, Berlin](https://www.einbuergerungstest-online.de/fragen/be)
2. [Alpha-Zentrum e.V., Berlin](https://www.alpha-zentrum.de/pr%C3%BCfungen/test-leben-in-deutschland/berlin/)

The BAMF Online-Testcenter could not be reached on that day, so Alpha-Zentrum was used as the second answer source for Berlin. The two Berlin pictures (BE1 coat of arms, BE8 map) are cropped from the official BAMF PDF, like the Brandenburg pictures, and their numbering was compared with einbuergerungstest-online.de.

## Rebuild
```
python3 scripts/extract_pdf.py /workspace/bamf.pdf   # -> raw/pdf_extract.json
python3 scripts/crop_images.py /workspace/bamf.pdf   # -> public/img, raw/images.json
NODE_PATH=... CHROME_PATH=... node scripts/scrape_oet.js   # -> raw/oet_brandenburg.json
NODE_PATH=... CHROME_PATH=... node scripts/scrape_eto.js   # -> raw/eto.json
python3 scripts/match_sources.py && python3 scripts/build_questions.py
npm test
```

## App (Batch 2)

Themes: Khaki, Graphite and Midnight (header theme button, or Progress > Appearance). The default follows the device (dark = Graphite). Older stored Light / Dark blue / Dark grey values are migrated. A motion toggle sits next to the theme switch and defaults to static; `prefers-reduced-motion` always forces static. The choice is stored in localStorage (`einb-trainer.theme.v1` and `einb-trainer.motion.v1`, zod-validated) and applied before first paint by an inline script in index.html. All colours are CSS variables in src/index.css; tests/theme.test.ts checks WCAG AA contrast for every theme.

Pictures: tap or click any question picture (practice, weak questions, mock test and its review) to open it large in an accessible lightbox (role=dialog + aria-modal, focus trap, Esc / backdrop / × to close, focus returns to the picture). The picture sits on a white backing in every theme with its alt text as caption; pinch zoom is not blocked and the mock-test timer keeps running. Tests: tests/lightbox.test.tsx (jsdom + Testing Library).

Vite + React 18 + strict TypeScript, hash routing (wouter). Mobile-first; German question text, English UI.

- `npm run dev` (port 5181) · `npm run build` · `npm run preview` (port 4181) · `npm test`
- Pages: Home, Practice (by topic / Brandenburg / picture questions, instant feedback), Mock test
  (30 general + 3 Brandenburg, 60 min, pass mark 17, result + mistake review; survives reloads),
  Weak spots (list + practice until right twice in a row), Progress per topic.
- Progress is stored in `localStorage` (`einb-trainer.progress.v1`) and validated with zod; corrupt data is
  kept untouched under a `.backup-<timestamp>` key and the app starts fresh with a warning banner.
- Every question has a why / trap / trick explanation. `tests/questions.test.ts` requires all three on all 310 questions. The explanation box is hidden if a future question has no text.
- PWA: `public/manifest.webmanifest` + icons (installable / add to home screen). A service worker (vite-plugin-pwa, `registerType: autoUpdate`) precaches the app shell, the bundled question bank, and the 13 question pictures, so a first visit online can still run Practice offline. New deploys replace the cache (`skipWaiting`, `cleanupOutdatedCaches`) so an old worker cannot stick around after an update.
