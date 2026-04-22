import {
  EUROPEAN_WHEEL_ORDER,
  WHEEL_INDEX,
  getWheelSector
} from '../data/europeanWheel.js';
import { createSeededRandom } from './utils.js';

function buildBaseWeights() {
  return Object.fromEntries(EUROPEAN_WHEEL_ORDER.map((number) => [number, 1]));
}

function weightedPick(weights, random) {
  const entries = Object.entries(weights).map(([number, weight]) => [Number(number), weight]);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let target = random() * total;
  for (const [number, weight] of entries) {
    target -= weight;
    if (target <= 0) {
      return number;
    }
  }
  return entries[entries.length - 1][0];
}

function buildSession({
  seed,
  totalSpins,
  label,
  description,
  weightMutator,
  clusterMode = false,
  startTime = '2026-01-15T20:00:00Z'
}) {
  const random = createSeededRandom(seed);
  const start = new Date(startTime);
  const spins = [];
  let previous = 0;

  for (let index = 0; index < totalSpins; index += 1) {
    const weights = buildBaseWeights();
    weightMutator?.(weights, index, previous, random);

    if (clusterMode && index > 0 && random() < 0.34) {
      const previousIndex = WHEEL_INDEX[previous];
      for (const offset of [-2, -1, 0, 1, 2]) {
        const sectorIndex = (previousIndex + offset + EUROPEAN_WHEEL_ORDER.length) % EUROPEAN_WHEEL_ORDER.length;
        weights[EUROPEAN_WHEEL_ORDER[sectorIndex]] += offset === 0 ? 4 : 2.4;
      }
    }

    const number = weightedPick(weights, random);
    const timestamp = new Date(start.getTime() + index * 42_000).toISOString();
    const sourceNote = index % 53 === 0 ? 'pit-rotation' : 'live-feed';
    spins.push({
      id: index + 1,
      number,
      timestamp,
      tableId: 'EU-17',
      dealerId: index < totalSpins / 2 ? 'D-ALPHA' : 'D-BETA',
      sourceNote
    });
    previous = number;
  }

  return { label, description, spins };
}

export const DEMO_SESSIONS = {
  balanced: buildSession({
    seed: 21,
    totalSpins: 370,
    label: 'Balanced Reference Benchmark',
    description: 'Synthetic near-uniform reference fixture for baseline comparison and QA.',
    weightMutator(weights, index, previous, random) {
      if (index % 71 === 0) {
        weights[0] += 0.6;
      }
      if (random() < 0.08) {
        weights[(previous + 1) % 37] += 0.35;
      }
    }
  }),
  sectorBias: buildSession({
    seed: 77,
    totalSpins: 520,
    label: 'Sector Pressure Benchmark',
    description: 'Synthetic fixture with deliberate pressure on a contiguous wheel arc for anomaly review.',
    weightMutator(weights, index, previous, random) {
      const hotSector = getWheelSector(1, 7);
      for (const number of hotSector) {
        weights[number] += 1.4;
      }
      if (index % 17 === 0) {
        weights[0] += 1.1;
      }
      if (random() < 0.11) {
        weights[32] += 1.5;
        weights[15] += 1.2;
      }
    }
  }),
  clusterBurst: buildSession({
    seed: 91,
    totalSpins: 460,
    label: 'Cluster Compression Benchmark',
    description: 'Synthetic fixture with repeated local wheel compression and neighbor-heavy transitions.',
    clusterMode: true,
    weightMutator(weights, index, previous, random) {
      if (index > 0 && random() < 0.18) {
        weights[previous] += 4.2;
      }
      if (index % 29 === 0) {
        for (const number of getWheelSector(20, 5)) {
          weights[number] += 1.1;
        }
      }
    }
  })
};

export function sessionToCsv(session) {
  const header = ['id', 'number', 'timestamp', 'tableId', 'dealerId', 'sourceNote'];
  const rows = session.spins.map((spin) =>
    [spin.id, spin.number, spin.timestamp, spin.tableId, spin.dealerId, spin.sourceNote].join(',')
  );
  return `${header.join(',')}\n${rows.join('\n')}`;
}

export function sessionToJson(session) {
  return JSON.stringify(
    {
      label: session.label,
      description: session.description,
      spins: session.spins
    },
    null,
    2
  );
}
