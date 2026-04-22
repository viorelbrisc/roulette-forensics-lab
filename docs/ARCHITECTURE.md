# Architecture

Roulette Forensics Lab is intentionally kept **static-first** and **dependency-light**.

## Stack

- HTML
- CSS
- browser-native JavaScript modules
- Node only for local serving, tests, and example-report generation

## Runtime shape

### App shell
- `index.html` defines the public app structure and metadata
- `styles/main.css` provides the visual system
- `src/app.js` wires fixtures, import, export, persistence, and link hydration

### Analysis core
- `src/core/parser.js` normalizes CSV / JSON input
- `src/core/analysis.js` computes distribution, wheel, transition, and anomaly metrics
- `src/core/report.js` produces a standalone exportable HTML report
- `src/core/demoData.js` provides deterministic synthetic benchmark fixtures

### Domain data
- `src/data/europeanWheel.js` contains the canonical European wheel order and pocket metadata helpers

### UI
- `src/ui/render.js` renders the workspace
- `src/ui/graphics.js` draws the wheel SVG, timeline SVG, and bar visuals

## Why no framework

This repository is optimized for:
- direct inspection,
- very fast static hosting,
- zero bundle dependencies,
- easy long-term maintenance,
- simple GitHub Pages deployment.

## Persistence model

The app stores the last loaded session in `localStorage` using the key defined in `src/config.js`.

## Export model

- HTML export uses `src/core/report.js`
- JSON export contains both session data and computed analysis
- `scripts/generate-example-report.mjs` regenerates the sample report in `docs/`

## Branding / identity layer

All public link targets are centralized in `src/config.js` and echoed in:
- UI hero links,
- UI footer links,
- exported report footer,
- metadata in `index.html`,
- `manifest.webmanifest`,
- `README.md`.
