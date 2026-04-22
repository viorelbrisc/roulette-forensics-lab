import { getNumberMeta } from '../data/europeanWheel.js';

const NUMBER_KEYS = ['number', 'result', 'outcome', 'pocket', 'spin', 'value'];
const TIMESTAMP_KEYS = ['timestamp', 'time', 'datetime', 'date'];
const TABLE_KEYS = ['tableId', 'table', 'table_id'];
const DEALER_KEYS = ['dealerId', 'dealer', 'dealer_id'];
const NOTE_KEYS = ['sourceNote', 'note', 'source', 'comment'];

function findKey(record, keys) {
  return keys.find((key) => key in record);
}

function normalizeNumber(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 36) {
    return null;
  }
  return number;
}

function normalizeSpin(record, index) {
  if (typeof record === 'number' || typeof record === 'string') {
    const number = normalizeNumber(record);
    if (number === null) {
      return null;
    }
    return {
      id: index + 1,
      number,
      ...getNumberMeta(number),
      timestamp: null,
      tableId: null,
      dealerId: null,
      sourceNote: null
    };
  }

  if (!record || typeof record !== 'object') {
    return null;
  }

  const numberKey = findKey(record, NUMBER_KEYS);
  const timestampKey = findKey(record, TIMESTAMP_KEYS);
  const tableKey = findKey(record, TABLE_KEYS);
  const dealerKey = findKey(record, DEALER_KEYS);
  const noteKey = findKey(record, NOTE_KEYS);
  const number = normalizeNumber(numberKey ? record[numberKey] : record[0]);
  if (number === null) {
    return null;
  }

  return {
    id: normalizeNumber(record.id) ?? index + 1,
    number,
    ...getNumberMeta(number),
    timestamp: timestampKey ? String(record[timestampKey]) : null,
    tableId: tableKey ? String(record[tableKey]) : null,
    dealerId: dealerKey ? String(record[dealerKey]) : null,
    sourceNote: noteKey ? String(record[noteKey]) : null
  };
}

function detectDelimiter(line) {
  const candidates = [',', ';', '\t', '|'];
  const ranked = candidates
    .map((delimiter) => ({ delimiter, score: line.split(delimiter).length }))
    .sort((a, b) => b.score - a.score);
  return ranked[0]?.delimiter ?? ',';
}

function parseCsv(text) {
  const rawLines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!rawLines.length) {
    return [];
  }

  const delimiter = detectDelimiter(rawLines[0]);
  const firstLine = rawLines[0].split(delimiter).map((part) => part.trim());
  const hasHeader = firstLine.some((part) => /[a-zA-Z]/.test(part));
  const header = hasHeader
    ? firstLine.map((value) => value.replace(/^"|"$/g, ''))
    : ['number'];
  const lines = hasHeader ? rawLines.slice(1) : rawLines;

  return lines
    .map((line) => line.split(delimiter).map((part) => part.trim().replace(/^"|"$/g, '')))
    .map((values) => {
      const record = {};
      header.forEach((key, index) => {
        record[key] = values[index] ?? null;
      });
      return record;
    });
}

function parseJson(text) {
  const payload = JSON.parse(text);
  if (Array.isArray(payload)) {
    return { label: null, description: null, spins: payload };
  }

  const spins = payload.spins ?? payload.results ?? payload.data ?? payload.session ?? [];
  return {
    label: payload.label ?? payload.name ?? null,
    description: payload.description ?? payload.notes ?? null,
    spins: Array.isArray(spins) ? spins : []
  };
}

function buildSession({ label = null, description = null, spins = [] }, fallbackLabel = 'Imported Session') {
  const normalized = spins
    .map((record, index) => normalizeSpin(record, index))
    .filter(Boolean)
    .map((spin, index) => ({ ...spin, id: index + 1 }));

  return {
    label: label || fallbackLabel,
    description: description || 'Imported roulette session.',
    spins: normalized,
    warnings: normalized.length === spins.length ? [] : ['Some rows were skipped during validation.']
  };
}

export function parseInput(text, filename = 'imported-session') {
  const trimmed = text.trim();
  const fallbackLabel = filename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');

  if (!trimmed) {
    return buildSession({ label: fallbackLabel, description: 'Empty import.', spins: [] }, fallbackLabel);
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return buildSession(parseJson(trimmed), fallbackLabel);
  }

  return buildSession({ spins: parseCsv(trimmed) }, fallbackLabel);
}

export async function parseFile(file) {
  const text = await file.text();
  return parseInput(text, file.name);
}
