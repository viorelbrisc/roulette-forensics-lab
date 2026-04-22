import test from 'node:test';
import assert from 'node:assert/strict';

import { analyzeSession } from '../src/core/analysis.js';
import { parseInput } from '../src/core/parser.js';

function sessionFromNumbers(label, numbers) {
  return parseInput(JSON.stringify({ label, spins: numbers.map((number) => ({ number })) }), `${label}.json`);
}

test('analysis returns overview metrics', () => {
  const session = sessionFromNumbers('simple', [0, 1, 1, 2, 3, 4, 5, 6]);
  const analysis = analyzeSession(session);

  assert.equal(analysis.overview.totalSpins, 8);
  assert.equal(analysis.hotNumbers[0].number, 1);
  assert.equal(analysis.streaks.sameNumber.length, 2);
  assert.ok(analysis.overview.zeroRate > 0);
});

test('analysis detects sector concentration in a biased session', () => {
  const hotArc = [32, 15, 19, 4, 21];
  const numbers = [];
  for (let index = 0; index < 240; index += 1) {
    numbers.push(hotArc[index % hotArc.length]);
  }
  numbers.push(0, 1, 2, 3, 4, 5, 6, 7, 8, 9);

  const session = sessionFromNumbers('biased', numbers);
  const analysis = analyzeSession(session);

  assert.ok(analysis.wheel.hottestSector5.ratio > 3);
  assert.ok(analysis.anomalies.some((anomaly) => anomaly.id === 'sector-bias-5'));
  assert.ok(analysis.overview.anomalyScore >= 40);
});

test('analysis detects local wheel clustering', () => {
  const numbers = [32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11];
  const clustered = [];
  for (let index = 0; index < 12; index += 1) {
    clustered.push(...numbers.slice(0, 5));
  }

  const session = sessionFromNumbers('cluster', clustered);
  const analysis = analyzeSession(session);

  assert.ok(analysis.transitions.radius2Ratio > 0.2);
  assert.ok(analysis.anomalies.some((anomaly) => anomaly.id === 'neighbor-clustering'));
});
