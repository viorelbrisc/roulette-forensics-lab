import { APP_CONFIG } from './config.js';
import { analyzeSession } from './core/analysis.js';
import { DEMO_SESSIONS, sessionToCsv, sessionToJson } from './core/demoData.js';
import { parseFile, parseInput } from './core/parser.js';
import { buildReportFilename, buildReportHtml } from './core/report.js';
import { downloadTextFile } from './core/utils.js';
import { renderAnalysis } from './ui/render.js';

const root = document.querySelector('#app');
const fileInput = document.querySelector('#fileInput');
const rawInput = document.querySelector('#rawInput');
const demoSelect = document.querySelector('#demoSelect');
const loadDemoButton = document.querySelector('#loadDemo');
const analyzeRawButton = document.querySelector('#analyzeRaw');
const exportReportButton = document.querySelector('#exportReport');
const exportJsonButton = document.querySelector('#exportJson');
const downloadSampleButton = document.querySelector('#downloadSample');
const resetButton = document.querySelector('#resetApp');
const statusLine = document.querySelector('#statusLine');

let currentSession = null;
let currentAnalysis = null;

function hydrateBrandLinks() {
  const { credits } = APP_CONFIG;

  const setAnchor = (selector, href, text) => {
    const node = document.querySelector(selector);
    if (!node) return;
    node.href = href;
    node.textContent = text;
  };

  setAnchor('#projectLink', credits.projectUrl, 'Project repo');
  setAnchor('#creatorLink', credits.creatorUrl, credits.creatorName);
  setAnchor('#authorLink', credits.authorUrl, credits.authorLabel);
  setAnchor('#brandLink', credits.brandUrl, credits.brandName);
  setAnchor('#siteLink', credits.websiteUrl, credits.websiteLabel);
  setAnchor('#footerCreator', credits.creatorUrl, credits.creatorName);
  setAnchor('#footerAuthor', credits.authorUrl, 'Author page');
  setAnchor('#footerRepo', credits.projectUrl, credits.projectShortUrl);
  setAnchor('#footerOrg', credits.brandUrl, credits.brandName);
  setAnchor('#footerBrand', credits.websiteUrl, credits.websiteLabel);
}

function setStatus(message, tone = 'neutral') {
  statusLine.textContent = message;
  statusLine.dataset.tone = tone;
}

function persistSession(session) {
  localStorage.setItem(APP_CONFIG.storageKey, JSON.stringify(session));
}

function render(session) {
  currentSession = session;
  currentAnalysis = analyzeSession(session);
  renderAnalysis(root, currentAnalysis);
  persistSession(session);
  setStatus(`Loaded ${session.label} with ${session.spins.length} validated spins.`, 'good');
}

function loadDemo(key) {
  const session = DEMO_SESSIONS[key] ?? DEMO_SESSIONS.sectorBias;
  rawInput.value = '';
  render(structuredClone(session));
}

async function handleFile(event) {
  const [file] = event.target.files ?? [];
  if (!file) {
    return;
  }

  try {
    const session = await parseFile(file);
    render(session);
  } catch (error) {
    console.error(error);
    setStatus(`Could not parse file: ${error.message}`, 'bad');
  } finally {
    fileInput.value = '';
  }
}

function handleRawAnalyze() {
  const payload = rawInput.value.trim();
  if (!payload) {
    setStatus('Paste CSV or JSON data first.', 'bad');
    return;
  }

  try {
    const session = parseInput(payload, 'pasted-session');
    render(session);
  } catch (error) {
    console.error(error);
    setStatus(`Could not analyze pasted data: ${error.message}`, 'bad');
  }
}

function handleExportReport() {
  if (!currentAnalysis) {
    setStatus('Nothing to export yet.', 'bad');
    return;
  }
  const html = buildReportHtml(currentAnalysis);
  downloadTextFile(buildReportFilename(currentAnalysis), html, 'text/html;charset=utf-8');
  setStatus('Standalone HTML report exported.', 'good');
}

function handleExportJson() {
  if (!currentSession || !currentAnalysis) {
    setStatus('Nothing to export yet.', 'bad');
    return;
  }
  const payload = JSON.stringify({ session: currentSession, analysis: currentAnalysis }, null, 2);
  const label = currentSession.label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  downloadTextFile(`${label}-analysis.json`, payload, 'application/json;charset=utf-8');
  setStatus('Analysis JSON exported.', 'good');
}

function handleDownloadSample() {
  const key = demoSelect.value;
  const session = DEMO_SESSIONS[key] ?? DEMO_SESSIONS.sectorBias;
  downloadTextFile(`${key}-fixture.csv`, sessionToCsv(session), 'text/csv;charset=utf-8');
  setStatus('Fixture CSV exported.', 'good');
}

function reset() {
  localStorage.removeItem(APP_CONFIG.storageKey);
  rawInput.value = '';
  loadDemo('sectorBias');
  setStatus('Workspace reset to the default benchmark fixture.', 'neutral');
}

function restore() {
  const persisted = localStorage.getItem(APP_CONFIG.storageKey);
  if (!persisted) {
    loadDemo('sectorBias');
    return;
  }

  try {
    const parsed = JSON.parse(persisted);
    render(parsed);
  } catch {
    loadDemo('sectorBias');
  }
}

function wire() {
  fileInput.addEventListener('change', handleFile);
  loadDemoButton.addEventListener('click', () => loadDemo(demoSelect.value));
  analyzeRawButton.addEventListener('click', handleRawAnalyze);
  exportReportButton.addEventListener('click', handleExportReport);
  exportJsonButton.addEventListener('click', handleExportJson);
  downloadSampleButton.addEventListener('click', handleDownloadSample);
  resetButton.addEventListener('click', reset);

  document.querySelectorAll('[data-demo-shortcut]').forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.getAttribute('data-demo-shortcut');
      demoSelect.value = key;
      loadDemo(key);
    });
  });

  rawInput.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      handleRawAnalyze();
    }
  });
}

hydrateBrandLinks();
wire();
restore();

window.__RFL__ = {
  config: APP_CONFIG,
  loadDemo,
  getCurrentSession: () => currentSession,
  getCurrentAnalysis: () => currentAnalysis,
  exportFixtureJson(key = demoSelect.value) {
    const session = DEMO_SESSIONS[key] ?? DEMO_SESSIONS.sectorBias;
    downloadTextFile(`${key}-fixture.json`, sessionToJson(session), 'application/json;charset=utf-8');
  }
};
