import test from 'node:test';
import assert from 'node:assert/strict';

import { parseInput } from '../src/core/parser.js';

test('parseInput reads CSV with metadata', () => {
  const csv = [
    'number,timestamp,dealerId,tableId',
    '32,2026-01-01T20:00:00Z,D-ALPHA,EU-17',
    '15,2026-01-01T20:01:00Z,D-ALPHA,EU-17'
  ].join('\n');

  const session = parseInput(csv, 'night-run.csv');
  assert.equal(session.label, 'night run');
  assert.equal(session.spins.length, 2);
  assert.equal(session.spins[0].number, 32);
  assert.equal(session.spins[0].dealerId, 'D-ALPHA');
  assert.equal(session.spins[1].color, 'black');
});

test('parseInput reads JSON object payloads', () => {
  const json = JSON.stringify({
    label: 'Import test',
    description: 'Structured session',
    spins: [
      { number: 0, timestamp: '2026-01-01T20:00:00Z' },
      { number: 19, timestamp: '2026-01-01T20:01:00Z' }
    ]
  });

  const session = parseInput(json, 'import.json');
  assert.equal(session.label, 'Import test');
  assert.equal(session.description, 'Structured session');
  assert.equal(session.spins[0].color, 'green');
  assert.equal(session.spins[1].range, 'high');
});

test('parseInput skips invalid rows and records warning', () => {
  const csv = [
    'number,timestamp',
    '32,2026-01-01T20:00:00Z',
    '99,2026-01-01T20:01:00Z',
    '15,2026-01-01T20:02:00Z'
  ].join('\n');

  const session = parseInput(csv, 'bad.csv');
  assert.equal(session.spins.length, 2);
  assert.equal(session.warnings.length, 1);
});
