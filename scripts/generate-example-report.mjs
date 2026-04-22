import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { analyzeSession } from '../src/core/analysis.js';
import { DEMO_SESSIONS } from '../src/core/demoData.js';
import { buildReportHtml } from '../src/core/report.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');
const session = structuredClone(DEMO_SESSIONS.sectorBias);
const analysis = analyzeSession(session);
const html = buildReportHtml(analysis);

await fs.writeFile(path.join(root, 'docs', 'example-report.html'), html, 'utf8');
console.log('Generated docs/example-report.html');
