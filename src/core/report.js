import { APP_CONFIG } from '../config.js';
import { buildMiniBars, buildTimelineSvg, buildWheelSvg } from '../ui/graphics.js';
import { escapeHtml, formatNumber, formatPercent, slugify } from './utils.js';

function anomalyMarkup(anomalies) {
  return anomalies
    .map(
      (anomaly) => `
        <article class="anomaly ${escapeHtml(anomaly.severity)}">
          <div>
            <strong>${escapeHtml(anomaly.title)}</strong>
            <p>${escapeHtml(anomaly.reason)}</p>
          </div>
          <div class="anomaly-side">
            <span class="score">${Math.round(anomaly.score)}</span>
            <span class="metric">${escapeHtml(anomaly.metric)}</span>
          </div>
        </article>
      `
    )
    .join('');
}

function numberTable(numbers) {
  return `
    <table>
      <thead>
        <tr><th>Number</th><th>Hits</th><th>Share</th><th>Z-score</th></tr>
      </thead>
      <tbody>
        ${numbers
          .map(
            (item) => `
              <tr>
                <td>${item.number}</td>
                <td>${item.count}</td>
                <td>${formatPercent(item.share)}</td>
                <td>${formatNumber(item.zScore)}</td>
              </tr>
            `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

export function buildReportFilename(analysis) {
  const label = slugify(analysis.session.label || 'session');
  return `${APP_CONFIG.reportPrefix}-${label}.html`;
}

export function buildReportHtml(analysis) {
  const wheelSvg = buildWheelSvg(analysis.wheel.counts, { size: 420 });
  const timelineSvg = buildTimelineSvg(
    analysis.transitions.timeline.map((entry, index) => ({
      id: index,
      number: entry.number,
      color: entry.color
    })),
    { width: 920, height: 220, limit: 100 }
  );
  const { credits } = APP_CONFIG;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(analysis.session.label)} — Roulette Forensics Report</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #07101b;
      --panel: rgba(13, 21, 34, 0.92);
      --muted: rgba(198, 214, 244, 0.72);
      --line: rgba(255,255,255,0.08);
      --accent: #74f3ff;
      --text: #eef6ff;
      --shadow: 0 24px 70px rgba(0, 0, 0, 0.35);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background:
        radial-gradient(circle at top left, rgba(116,243,255,0.12), transparent 28%),
        radial-gradient(circle at top right, rgba(120,132,255,0.16), transparent 24%),
        linear-gradient(180deg, #08111c 0%, #050b13 100%);
      color: var(--text);
      padding: 38px;
    }
    a { color: #9aefff; text-decoration: none; }
    .shell {
      max-width: 1320px;
      margin: 0 auto;
      display: grid;
      gap: 20px;
    }
    .hero, .panel {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 24px;
      box-shadow: var(--shadow);
      padding: 24px;
      backdrop-filter: blur(18px);
    }
    .hero h1 { margin: 0 0 8px; font-size: 34px; }
    .muted { color: var(--muted); }
    .hero-grid, .grid { display: grid; gap: 20px; }
    .hero-grid { grid-template-columns: 1.15fr 0.85fr; align-items: center; }
    .grid.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-top: 18px; }
    .hero-links { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      border: 1px solid var(--line);
      border-radius: 999px;
      background: rgba(255,255,255,0.03);
      padding: 8px 12px;
      color: var(--muted);
      font-size: 12px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .card {
      background: rgba(255,255,255,0.03);
      border: 1px solid var(--line);
      border-radius: 18px;
      padding: 16px;
    }
    .card .label { color: var(--muted); font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; }
    .card .value { font-size: 28px; font-weight: 800; margin-top: 8px; }
    h2 { margin: 0 0 16px; font-size: 22px; }
    h3 { margin: 0 0 10px; font-size: 16px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 10px 12px; border-bottom: 1px solid var(--line); text-align: left; }
    th { color: var(--muted); font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: 0.07em; }
    .mini-bar-row { display: grid; grid-template-columns: 112px 1fr 48px; gap: 12px; align-items: center; margin-bottom: 10px; }
    .mini-bar-track { height: 12px; border-radius: 999px; background: rgba(255,255,255,0.06); overflow: hidden; }
    .mini-bar-fill { height: 100%; border-radius: inherit; background: linear-gradient(90deg, rgba(116,243,255,0.72), rgba(169,122,255,0.92)); }
    .mini-bar-label, .mini-bar-value { font-size: 13px; }
    .anomaly {
      display: flex; justify-content: space-between; gap: 18px; align-items: center;
      padding: 16px; border-radius: 18px; border: 1px solid var(--line); background: rgba(255,255,255,0.03); margin-bottom: 12px;
    }
    .anomaly p { margin: 6px 0 0; color: var(--muted); }
    .anomaly-side { text-align: right; min-width: 120px; }
    .score { display: block; font-size: 28px; font-weight: 800; }
    .metric { color: var(--muted); font-size: 13px; }
    .footer-note { text-align: center; color: var(--muted); font-size: 13px; padding-bottom: 12px; }
    @media (max-width: 980px) {
      body { padding: 18px; }
      .hero-grid, .grid.two, .cards { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <main class="shell">
    <section class="hero">
      <div class="hero-grid">
        <div>
          <div class="hero-links">
            <span class="chip">Roulette Forensics Report</span>
            <a class="chip" href="${escapeHtml(credits.creatorUrl)}">${escapeHtml(credits.creatorName)}</a>
            <a class="chip" href="${escapeHtml(credits.authorUrl)}">${escapeHtml(credits.authorLabel)}</a>
            <a class="chip" href="${escapeHtml(credits.projectUrl)}">Repo</a>
            <a class="chip" href="${escapeHtml(credits.websiteUrl)}">${escapeHtml(credits.websiteLabel)}</a>
          </div>
          <div class="muted">${escapeHtml(APP_CONFIG.creatorLine)}</div>
          <h1>${escapeHtml(analysis.session.label)}</h1>
          <p class="muted">${escapeHtml(analysis.session.description)}</p>
          <p>${escapeHtml(analysis.narrative.headline)} — ${escapeHtml(analysis.narrative.verdict)}</p>
          <div class="cards">
            <div class="card"><div class="label">Spins</div><div class="value">${analysis.overview.totalSpins}</div></div>
            <div class="card"><div class="label">Anomaly score</div><div class="value">${analysis.overview.anomalyScore}</div></div>
            <div class="card"><div class="label">Normalized entropy</div><div class="value">${formatNumber(analysis.overview.normalizedEntropy, 3)}</div></div>
            <div class="card"><div class="label">Locality lift</div><div class="value">${formatNumber(analysis.overview.localityLift)}×</div></div>
          </div>
        </div>
        <div>${wheelSvg}</div>
      </div>
    </section>

    <section class="grid two">
      <article class="panel">
        <h2>Key findings</h2>
        ${anomalyMarkup(analysis.anomalies)}
      </article>
      <article class="panel">
        <h2>Breakdowns</h2>
        <h3>Color split</h3>
        ${buildMiniBars(analysis.breakdowns.color)}
        <h3>Parity split</h3>
        ${buildMiniBars(analysis.breakdowns.parity)}
        <h3>Dozens</h3>
        ${buildMiniBars(analysis.breakdowns.dozen)}
      </article>
    </section>

    <section class="grid two">
      <article class="panel">
        <h2>Hot numbers</h2>
        ${numberTable(analysis.hotNumbers)}
      </article>
      <article class="panel">
        <h2>Cold numbers</h2>
        ${numberTable(analysis.coldNumbers)}
      </article>
    </section>

    <section class="panel">
      <h2>Session timeline</h2>
      <p class="muted">Recent output path used for quick phase-shift inspection.</p>
      ${timelineSvg}
    </section>

    <section class="grid two">
      <article class="panel">
        <h2>Wheel sectors</h2>
        <table>
          <thead><tr><th>Arc</th><th>Hits</th><th>Expected</th><th>Ratio</th></tr></thead>
          <tbody>
            ${analysis.wheel.topSectors5
              .map(
                (sector) => `
                  <tr>
                    <td>${sector.numbers.join(' · ')}</td>
                    <td>${sector.total}</td>
                    <td>${formatNumber(sector.expected)}</td>
                    <td>${formatNumber(sector.ratio)}×</td>
                  </tr>
                `
              )
              .join('')}
          </tbody>
        </table>
      </article>
      <article class="panel">
        <h2>Signal summary</h2>
        <table>
          <tbody>
            <tr><th>Fingerprint</th><td>${escapeHtml(analysis.overview.fingerprint)}</td></tr>
            <tr><th>Coverage</th><td>${formatPercent(analysis.overview.coverage)}</td></tr>
            <tr><th>Dominant 5-pocket share</th><td>${formatPercent(analysis.overview.dominantArcShare)}</td></tr>
            <tr><th>Average wheel distance</th><td>${formatNumber(analysis.overview.averageWheelDistance)}</td></tr>
            <tr><th>Same-pocket lift</th><td>${formatNumber(analysis.overview.samePocketLift)}×</td></tr>
            <tr><th>Chi-square</th><td>${formatNumber(analysis.overview.chiSquare)}</td></tr>
            <tr><th>p-value</th><td>${analysis.overview.pValue.toExponential(2)}</td></tr>
            <tr><th>Omitted pockets</th><td>${analysis.wheel.omittedNumbers.join(', ') || 'None'}</td></tr>
          </tbody>
        </table>
      </article>
    </section>

    <section class="panel">
      <h2>Analyst notes</h2>
      <ul>
        ${analysis.narrative.notes.map((note) => `<li>${escapeHtml(note)}</li>`).join('')}
      </ul>
    </section>

    <div class="footer-note">Generated by ${escapeHtml(APP_CONFIG.title)} · ${escapeHtml(APP_CONFIG.creatorLine)} · <a href="${escapeHtml(credits.projectUrl)}">${escapeHtml(credits.projectShortUrl)}</a> · Version ${escapeHtml(APP_CONFIG.version)}</div>
  </main>
</body>
</html>`;
}
