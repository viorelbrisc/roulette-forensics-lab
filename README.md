# Roulette Forensics Lab

Roulette Forensics Lab is a **modern roulette intelligence workstation** built for **session reconstruction**, **wheel-order heatmaps**, **sector-bias review**, **transition clustering**, **benchmark fixtures**, and **standalone forensic reports**.

**Created by [Viorel Brisc](https://www.limit.ro/viorel-brisc.html) · [LiMiT](https://www.limit.ro/)**

- Personal GitHub: <https://github.com/limitwebdesign>
- Project repository target: <https://github.com/limitwebdesign/roulette-forensics-lab>
- Organization: <https://github.com/LiMiT-Technologies>
- Website: <https://www.limit.ro/>
- Author page: <https://www.limit.ro/viorel-brisc.html>
- GitHub Pages target: <https://limitwebdesign.github.io/roulette-forensics-lab/>

![Roulette Forensics Lab Logo](./assets/logo.svg)

## Positioning

This repository treats roulette as a **data system** and **forensic object**, not as a betting strategy toy.

It is built for:
- wheel-order concentration analysis,
- local clustering inspection,
- distribution review,
- benchmark comparison,


## What it does

### Import layer

- CSV parser with flexible headers
- JSON parser for arrays or structured session objects
- validation and normalization of incoming records
- optional fields: `timestamp`, `dealerId`, `tableId`, `sourceNote`

### Core analytics

- per-pocket hit counts for **0–36**
- hot/cold pocket ranking
- z-score normalization against uniform expectation
- chi-square uniformity test with p-value estimate
- color / parity / range / dozen / column breakdowns
- gap analysis and repeat spacing
- omission tracking for unseen pockets
- normalized entropy and coverage scoring

### Wheel intelligence

- European wheel-order mapping
- 5-pocket and 7-pocket contiguous sector windows
- wheel heatmap rendering
- average wheel distance between consecutive outcomes
- same-pocket, neighbor, and radius-2 transition ratios
- locality lift against a random-wheel baseline
- burst detection for local clustering

### Forensics layer

- anomaly scoring
- sector concentration flags
- transition clustering flags
- entropy compression flags
- color run flags
- zero-rate flags
- phase-shift notes between first and second half
- dealer-group summary cards when `dealerId` is present
- session fingerprint generation

### Report layer

- standalone HTML report export
- JSON export of session + analysis state
- local browser persistence for the last session
- regenerated sample report in `docs/example-report.html`

## Benchmark fixtures

The repository includes three **synthetic research fixtures** for repeatable testing and screenshots:

- **Sector Pressure Benchmark**
- **Cluster Compression Benchmark**
- **Balanced Reference Benchmark**

These are synthetic fixtures for analysis validation and UI verification. They are not presented as real casino logs.

## Design goals

- **Modern**: premium dark-glass interface without third-party UI dependencies
- **Stable**: zero external runtime dependencies
- **Portable**: works on GitHub Pages or any static host
- **Inspectable**: modular source with no opaque build pipeline
- **Attributable**: all public links point back to Viorel Brisc / LiMiT
- **Expandable**: clean base for OCR, compare mode, and desktop packaging

## Project structure

```text
roulette-forensics-lab/
├── .github/
├── assets/
├── datasets/
├── docs/
├── scripts/
├── src/
│   ├── core/
│   ├── data/
│   └── ui/
├── styles/
├── tests/
├── index.html
├── manifest.webmanifest
├── package.json
└── README.md
```

## Quick start

### Open directly

Open `index.html` in a browser.

### Local server

```bash
npm run serve
```

### Tests

```bash
npm test
```

### Regenerate the sample report

```bash
npm run generate:example-report
```

## Accepted input formats

### CSV

```csv
number,timestamp,dealerId,tableId
32,2026-01-01T20:00:00Z,D-ALPHA,EU-17
15,2026-01-01T20:01:00Z,D-ALPHA,EU-17
19,2026-01-01T20:02:00Z,D-ALPHA,EU-17
```

### JSON array

```json
[32, 15, 19, 4, 21, 2]
```

### JSON object

```json
{
  "label": "Night session",
  "description": "Example import",
  "spins": [
    { "number": 32, "timestamp": "2026-01-01T20:00:00Z", "dealerId": "D-ALPHA" },
    { "number": 15, "timestamp": "2026-01-01T20:01:00Z", "dealerId": "D-ALPHA" }
  ]
}
```

## Deployment

A GitHub Pages workflow is already included in `.github/workflows/deploy-pages.yml`.

Recommended deployment target:
- repository owner: `limitwebdesign`
- repository name: `roulette-forensics-lab`
- Pages URL: `https://limitwebdesign.github.io/roulette-forensics-lab/`

Once the repository exists:
1. push the contents of this project to `main`,
2. open **Settings → Pages**,
3. set the source to **GitHub Actions**,
4. let the included workflow publish automatically.

## Suggested GitHub topics

- `roulette`
- `forensics`
- `analytics`
- `statistics`
- `wheel-intelligence`
- `gambling-research`
- `heatmap`
- `github-pages`

## Disclaimer

This project is an analytics and reporting workspace. It does **not** claim predictive certainty and it is **not** a betting bot or financial advice tool.

## Roadmap

See:
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- [`docs/ROADMAP.md`](./docs/ROADMAP.md)
- [`docs/FUTURE-IMPROVEMENTS.md`](./docs/FUTURE-IMPROVEMENTS.md)
- [`docs/PUBLISHING.md`](./docs/PUBLISHING.md)

## Attribution

This repository is publicly marked as:
- **Created by Viorel Brisc**
- **Brand / ecosystem: LiMiT**
- **Primary website: limit.ro**
- **Primary GitHub identity: limitwebdesign**
