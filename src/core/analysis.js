import {
  EUROPEAN_WHEEL_ORDER,
  getWheelDistance,
  getWheelSector
} from '../data/europeanWheel.js';
import {
  clamp,
  formatPercent,
  mean,
  median,
  percentile,
  sum
} from './utils.js';

function createBucket(labels) {
  return Object.fromEntries(labels.map((label) => [label, 0]));
}

function rankCountMap(countsArray) {
  return countsArray
    .map((count, number) => ({ number, count }))
    .sort((a, b) => b.count - a.count || a.number - b.number);
}

function computeBreakdown(spins, key, order, labelMap = null) {
  const bucket = createBucket(order);
  for (const spin of spins) {
    bucket[spin[key]] += 1;
  }
  return order.map((label) => ({
    key: label,
    label: labelMap?.[label] ?? label,
    count: bucket[label],
    share: spins.length ? bucket[label] / spins.length : 0
  }));
}

function getExpectedMaxStreak(totalSpins, probability) {
  if (!totalSpins || !probability || probability >= 1) {
    return 0;
  }
  return Math.log(totalSpins) / Math.log(1 / probability);
}

function computeLongestRun(spins, selector) {
  if (!spins.length) {
    return { value: null, length: 0, start: 0, end: 0 };
  }

  let best = { value: selector(spins[0]), length: 1, start: 0, end: 0 };
  let currentValue = selector(spins[0]);
  let currentStart = 0;
  let currentLength = 1;

  for (let index = 1; index < spins.length; index += 1) {
    const value = selector(spins[index]);
    if (value === currentValue) {
      currentLength += 1;
    } else {
      if (currentLength > best.length) {
        best = { value: currentValue, length: currentLength, start: currentStart, end: index - 1 };
      }
      currentValue = value;
      currentStart = index;
      currentLength = 1;
    }
  }

  if (currentLength > best.length) {
    best = { value: currentValue, length: currentLength, start: currentStart, end: spins.length - 1 };
  }

  return best;
}

function computeGaps(spins) {
  const lastSeen = new Map();
  const byNumber = new Map();

  spins.forEach((spin, index) => {
    if (lastSeen.has(spin.number)) {
      const gap = index - lastSeen.get(spin.number);
      const current = byNumber.get(spin.number) ?? [];
      current.push(gap);
      byNumber.set(spin.number, current);
    }
    lastSeen.set(spin.number, index);
  });

  const details = Array.from(byNumber.entries())
    .map(([number, gaps]) => ({
      number,
      averageGap: mean(gaps),
      minGap: Math.min(...gaps),
      maxGap: Math.max(...gaps),
      samples: gaps.length
    }))
    .sort((a, b) => a.averageGap - b.averageGap || b.samples - a.samples);

  const allGaps = Array.from(byNumber.values()).flat();

  return {
    details,
    globalMedianGap: median(allGaps),
    globalMeanGap: mean(allGaps),
    allGaps
  };
}

function computeSectorWindows(counts, totalSpins, size = 5) {
  const expected = totalSpins ? (totalSpins * size) / EUROPEAN_WHEEL_ORDER.length : 0;
  const sectors = EUROPEAN_WHEEL_ORDER.map((_, startIndex) => {
    const numbers = getWheelSector(startIndex, size);
    const total = sum(numbers.map((number) => counts[number]));
    return {
      startIndex,
      numbers,
      total,
      expected,
      ratio: expected ? total / expected : 0
    };
  });

  return sectors.sort((a, b) => b.total - a.total || a.startIndex - b.startIndex);
}

function computeWheelTransitions(spins) {
  const distances = [];
  const timeline = [];
  let samePocketPairs = 0;
  let neighborPairs = 0;
  let radius2Pairs = 0;
  let longestBurst = 0;
  let currentBurst = 0;

  for (let index = 1; index < spins.length; index += 1) {
    const previous = spins[index - 1];
    const current = spins[index];
    const distance = getWheelDistance(previous.number, current.number);
    distances.push(distance);
    const isSamePocket = distance === 0;
    const isNeighbor = distance === 1;
    const isRadius2 = distance <= 2;
    if (isSamePocket) {
      samePocketPairs += 1;
    }
    if (isNeighbor) {
      neighborPairs += 1;
    }
    if (isRadius2) {
      radius2Pairs += 1;
      currentBurst += 1;
      longestBurst = Math.max(longestBurst, currentBurst);
    } else {
      currentBurst = 0;
    }

    timeline.push({
      id: current.id,
      number: current.number,
      color: current.color,
      distance,
      proximity: isSamePocket ? 'same-pocket' : isNeighbor ? 'neighbor' : isRadius2 ? 'radius-2' : 'far',
      timestamp: current.timestamp
    });
  }

  const denominator = Math.max(spins.length - 1, 1);

  return {
    distances,
    timeline,
    averageDistance: mean(distances),
    medianDistance: median(distances),
    samePocketRatio: samePocketPairs / denominator,
    neighborRatio: neighborPairs / denominator,
    radius2Ratio: radius2Pairs / denominator,
    longestRadius2Burst: longestBurst
  };
}

function computeHhi(counts, totalSpins) {
  if (!totalSpins) {
    return 0;
  }
  return counts.reduce((accumulator, count) => {
    const share = count / totalSpins;
    return accumulator + share * share;
  }, 0);
}

function computeEntropy(counts, totalSpins) {
  if (!totalSpins) {
    return 0;
  }
  return counts.reduce((accumulator, count) => {
    if (!count) {
      return accumulator;
    }
    const share = count / totalSpins;
    return accumulator - share * Math.log(share);
  }, 0);
}

function normalizeCount(count, expected) {
  if (!expected) {
    return 0;
  }
  const variance = expected * (1 - 1 / 37);
  return variance > 0 ? (count - expected) / Math.sqrt(variance) : 0;
}

function gammaLn(z) {
  const coefficients = [
    57.1562356658629235,
    -59.5979603554754912,
    14.1360979747417471,
    -0.491913816097620199,
    0.0000339946499848118887,
    0.0000465236289270485756,
    -0.0000983744753048795646,
    0.000158088703224912494,
    -0.000210264441724104883,
    0.000217439618115212643,
    -0.00016431810653676389,
    0.0000844182239838527433,
    -0.0000261908384015814087,
    0.00000368991826595316234
  ];

  let x = 0.999999999999997092;
  for (let i = 0; i < coefficients.length; i += 1) {
    x += coefficients[i] / (z + i + 1);
  }
  const t = z + coefficients.length - 0.5;
  return (
    0.9189385332046727 +
    (z + 0.5) * Math.log(t) -
    t +
    Math.log(x / z)
  );
}

function gammaSeries(a, x) {
  let sumValue = 1 / a;
  let delta = sumValue;
  let ap = a;
  for (let n = 1; n <= 100; n += 1) {
    ap += 1;
    delta *= x / ap;
    sumValue += delta;
    if (Math.abs(delta) < Math.abs(sumValue) * 1e-14) {
      break;
    }
  }
  return sumValue * Math.exp(-x + a * Math.log(x) - gammaLn(a));
}

function gammaContinuedFraction(a, x) {
  const tiny = 1e-30;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;

  for (let i = 1; i <= 100; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) {
      d = tiny;
    }
    c = b + an / c;
    if (Math.abs(c) < tiny) {
      c = tiny;
    }
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-14) {
      break;
    }
  }

  return Math.exp(-x + a * Math.log(x) - gammaLn(a)) * h;
}

function regularizedGammaQ(a, x) {
  if (x < 0 || a <= 0) {
    return 1;
  }
  if (x === 0) {
    return 1;
  }
  if (x < a + 1) {
    return 1 - gammaSeries(a, x);
  }
  return gammaContinuedFraction(a, x);
}

function chiSquareStats(counts, totalSpins) {
  const expected = totalSpins / 37;
  const chiSquare = counts.reduce((stat, observed) => {
    if (!expected) {
      return stat;
    }
    return stat + (observed - expected) ** 2 / expected;
  }, 0);
  const degreesOfFreedom = 36;
  const pValue = regularizedGammaQ(degreesOfFreedom / 2, chiSquare / 2);
  return { chiSquare, pValue, expected };
}

function scoreDistribution({ pValue, chiSquare }) {
  if (pValue < 0.001) {
    return { level: 'critical', score: clamp(92 + chiSquare / 10, 0, 100) };
  }
  if (pValue < 0.01) {
    return { level: 'high', score: clamp(76 + chiSquare / 12, 0, 100) };
  }
  if (pValue < 0.05) {
    return { level: 'elevated', score: clamp(58 + chiSquare / 14, 0, 100) };
  }
  if (pValue < 0.15) {
    return { level: 'watch', score: clamp(38 + chiSquare / 18, 0, 100) };
  }
  return { level: 'normal', score: clamp(18 + chiSquare / 24, 0, 100) };
}

function buildAnomalies({
  totalSpins,
  chiSquare,
  pValue,
  hottestSector5,
  hottestSector7,
  hotNumbers,
  transitions,
  normalizedEntropy,
  zeroRate,
  longestColorRun,
  sameNumberRun,
  omittedCount,
  expectedOmitted,
  firstHalf,
  secondHalf
}) {
  const anomalies = [];
  const distribution = scoreDistribution({ pValue, chiSquare });

  if (distribution.score >= 40) {
    anomalies.push({
      id: 'distribution-skew',
      title: 'Distribution skew',
      severity: distribution.level,
      score: distribution.score,
      reason:
        pValue < 0.05
          ? `Pocket frequencies deviate from a uniform expectation (p=${pValue.toExponential(2)}).`
          : 'Pocket frequencies are beginning to lean away from a uniform baseline.',
      metric: `χ² ${chiSquare.toFixed(2)}`
    });
  }

  if (hottestSector5.ratio >= 1.45) {
    anomalies.push({
      id: 'sector-bias-5',
      title: 'Tight sector concentration',
      severity: hottestSector5.ratio >= 1.8 ? 'high' : 'elevated',
      score: clamp((hottestSector5.ratio - 1) * 82, 0, 100),
      reason: `The hottest 5-pocket wheel arc is running ${formatPercent(hottestSector5.ratio - 1, 0)} above expectation.`,
      metric: hottestSector5.numbers.join(' · ')
    });
  }

  if (hottestSector7.ratio >= 1.35) {
    anomalies.push({
      id: 'sector-bias-7',
      title: 'Wide arc pressure',
      severity: hottestSector7.ratio >= 1.65 ? 'high' : 'watch',
      score: clamp((hottestSector7.ratio - 1) * 66, 0, 100),
      reason: 'A wider contiguous arc is still elevated, which suggests sustained wheel-side pressure.',
      metric: hottestSector7.numbers.join(' · ')
    });
  }

  if (transitions.radius2Ratio >= 0.22) {
    anomalies.push({
      id: 'neighbor-clustering',
      title: 'Neighbor clustering',
      severity: transitions.radius2Ratio >= 0.28 ? 'high' : 'elevated',
      score: clamp((transitions.radius2Ratio - 0.135) * 540, 0, 100),
      reason:
        'Consecutive outcomes are landing unusually close on the wheel, which is useful for local-cluster review.',
      metric: formatPercent(transitions.radius2Ratio)
    });
  }

  if (normalizedEntropy <= 0.9 && totalSpins >= 160) {
    anomalies.push({
      id: 'entropy-compression',
      title: 'Entropy compression',
      severity: normalizedEntropy <= 0.84 ? 'high' : 'watch',
      score: clamp((0.94 - normalizedEntropy) * 260, 0, 100),
      reason: 'Outcome diversity is lower than expected for a broad European-wheel session window.',
      metric: `H ${normalizedEntropy.toFixed(3)}`
    });
  }

  if (zeroRate >= 0.055 && totalSpins >= 120) {
    anomalies.push({
      id: 'zero-surge',
      title: 'Zero surge',
      severity: zeroRate >= 0.08 ? 'high' : 'watch',
      score: clamp((zeroRate - 1 / 37) * 1800, 0, 100),
      reason: 'Zero is appearing materially more often than the European-wheel baseline.',
      metric: formatPercent(zeroRate)
    });
  }

  const expectedColorRun = getExpectedMaxStreak(totalSpins, 18 / 37);
  if (longestColorRun.length >= expectedColorRun + 2.5) {
    anomalies.push({
      id: 'color-run',
      title: 'Extended color run',
      severity: longestColorRun.length >= expectedColorRun + 4 ? 'elevated' : 'watch',
      score: clamp((longestColorRun.length - expectedColorRun) * 18, 0, 100),
      reason: `A ${longestColorRun.value} run stretched to ${longestColorRun.length} spins.`,
      metric: `${longestColorRun.value} × ${longestColorRun.length}`
    });
  }

  if (sameNumberRun.length >= 2) {
    anomalies.push({
      id: 'same-pocket-repeat',
      title: 'Same-pocket replay',
      severity: sameNumberRun.length >= 3 ? 'elevated' : 'watch',
      score: clamp(24 + sameNumberRun.length * 16, 0, 100),
      reason: 'The same pocket repeated in direct succession, which is worth marking in a forensic session log.',
      metric: `${sameNumberRun.value} × ${sameNumberRun.length}`
    });
  }

  if (omittedCount > expectedOmitted + 4) {
    anomalies.push({
      id: 'omitted-pockets',
      title: 'Large omission set',
      severity: omittedCount > expectedOmitted + 7 ? 'elevated' : 'watch',
      score: clamp((omittedCount - expectedOmitted) * 8, 0, 100),
      reason: 'More pockets than expected have not appeared at all in the session window.',
      metric: `${omittedCount} omitted`
    });
  }

  if (firstHalf && secondHalf) {
    const firstNumbers = new Set(firstHalf.hottestSector5.numbers);
    const overlap = secondHalf.hottestSector5.numbers.filter((number) => firstNumbers.has(number)).length;
    if (overlap <= 1) {
      anomalies.push({
        id: 'phase-shift',
        title: 'Phase shift between halves',
        severity: 'watch',
        score: 41,
        reason: 'The dominant wheel arc changed materially between the first and second half of the session.',
        metric: `${firstHalf.hottestSector5.numbers.join(' · ')} → ${secondHalf.hottestSector5.numbers.join(' · ')}`
      });
    }
  }

  if (!anomalies.length && hotNumbers[0]?.count > 0) {
    anomalies.push({
      id: 'baseline-observation',
      title: 'Session reads as mostly baseline',
      severity: 'normal',
      score: 16,
      reason: 'No major statistical flags were triggered at current thresholds.',
      metric: `${hotNumbers[0].number} leads with ${hotNumbers[0].count} hits`
    });
  }

  return anomalies.sort((a, b) => b.score - a.score);
}

function computeSegmentSummary(label, spins) {
  if (!spins.length) {
    return null;
  }
  const counts = Array(37).fill(0);
  for (const spin of spins) {
    counts[spin.number] += 1;
  }
  const ranked = rankCountMap(counts);
  const hottestSector5 = computeSectorWindows(counts, spins.length, 5)[0];
  return {
    label,
    totalSpins: spins.length,
    leadPocket: ranked[0],
    hottestSector5,
    zeroRate: counts[0] / spins.length
  };
}

function buildNarrative({ session, overview, anomalies, hottestSector5, hottestSector7, hotNumbers, firstHalf, secondHalf }) {
  const headline = anomalies[0]?.severity === 'critical'
    ? 'Critical concentration detected'
    : anomalies[0]?.severity === 'high'
      ? 'High-signal session'
      : anomalies[0]?.severity === 'elevated'
        ? 'Elevated statistical pressure'
        : 'Mostly baseline session';

  const notes = [
    `${session.label} spans ${overview.totalSpins} spins across ${overview.uniqueNumbers} unique pockets.`,
    `Primary 5-pocket arc: ${hottestSector5.numbers.join(' · ')} (${hottestSector5.total} hits, ${formatPercent(overview.dominantArcShare)} of the session).`,
    `Wide arc support: ${hottestSector7.numbers.join(' · ')} (${hottestSector7.total} hits).`,
    `Lead pocket: ${hotNumbers[0].number} with ${hotNumbers[0].count} hits.`,
    `Normalized entropy: ${overview.normalizedEntropy.toFixed(3)}.`,
    `Locality lift: ${overview.localityLift.toFixed(2)}× versus random wheel expectation.`
  ];

  if (firstHalf && secondHalf) {
    notes.push(
      `Half split: ${firstHalf.hottestSector5.numbers.join(' · ')} in H1, ${secondHalf.hottestSector5.numbers.join(' · ')} in H2.`
    );
  }

  return {
    headline,
    verdict:
      anomalies[0]?.score >= 70
        ? 'Prioritize manual review of sector concentration and transition clustering.'
        : anomalies[0]?.score >= 40
          ? 'Worth monitoring across adjacent sessions or dealer shifts.'
          : 'Use as a baseline reference session or compare against known biased samples.',
    notes
  };
}

export function analyzeSession(session) {
  const spins = session.spins ?? [];
  const counts = Array(37).fill(0);
  const timelinePreview = [];

  for (const spin of spins) {
    counts[spin.number] += 1;
    if (timelinePreview.length < 20) {
      timelinePreview.push(spin.number);
    }
  }

  const ranked = rankCountMap(counts);
  const uniqueNumbers = counts.filter((count) => count > 0).length;
  const { chiSquare, pValue, expected } = chiSquareStats(counts, spins.length);
  const zScores = counts.map((count, number) => ({
    number,
    count,
    zScore: normalizeCount(count, expected)
  }));
  const hottestSector5 = computeSectorWindows(counts, spins.length, 5)[0] ?? {
    numbers: [],
    total: 0,
    ratio: 0,
    expected: 0
  };
  const hottestSector7 = computeSectorWindows(counts, spins.length, 7)[0] ?? {
    numbers: [],
    total: 0,
    ratio: 0,
    expected: 0
  };
  const transitions = computeWheelTransitions(spins);
  const gaps = computeGaps(spins);
  const omittedNumbers = counts
    .map((count, number) => ({ number, count }))
    .filter((item) => item.count === 0)
    .map((item) => item.number);
  const omittedCount = omittedNumbers.length;
  const expectedOmitted = 37 * (36 / 37) ** spins.length;
  const hhi = computeHhi(counts, spins.length);
  const effectivePocketCount = hhi ? 1 / hhi : 0;
  const entropy = computeEntropy(counts, spins.length);
  const normalizedEntropy = Math.log(37) ? entropy / Math.log(37) : 0;

  const hotNumbers = ranked.slice(0, 6).map(({ number, count }) => ({
    number,
    count,
    share: spins.length ? count / spins.length : 0,
    zScore: zScores[number].zScore
  }));
  const coldNumbers = [...ranked]
    .sort((a, b) => a.count - b.count || a.number - b.number)
    .slice(0, 6)
    .map(({ number, count }) => ({
      number,
      count,
      share: spins.length ? count / spins.length : 0,
      zScore: zScores[number].zScore
    }));

  const colorBreakdown = computeBreakdown(spins, 'color', ['red', 'black', 'green'], {
    red: 'Red',
    black: 'Black',
    green: 'Green'
  });
  const parityBreakdown = computeBreakdown(spins, 'parity', ['odd', 'even', 'zero'], {
    odd: 'Odd',
    even: 'Even',
    zero: 'Zero'
  });
  const rangeBreakdown = computeBreakdown(spins, 'range', ['low', 'high', 'zero'], {
    low: '1–18',
    high: '19–36',
    zero: '0'
  });
  const dozenBreakdown = computeBreakdown(spins, 'dozen', ['first', 'second', 'third', 'zero'], {
    first: '1st 12',
    second: '2nd 12',
    third: '3rd 12',
    zero: '0'
  });
  const columnBreakdown = computeBreakdown(spins, 'column', ['first', 'second', 'third', 'zero'], {
    first: '1st Col',
    second: '2nd Col',
    third: '3rd Col',
    zero: '0'
  });

  const longestColorRun = computeLongestRun(spins, (spin) => spin.color);
  const longestParityRun = computeLongestRun(spins, (spin) => spin.parity);
  const longestRangeRun = computeLongestRun(spins, (spin) => spin.range);
  const sameNumberRun = computeLongestRun(spins, (spin) => spin.number);

  const midpoint = Math.floor(spins.length / 2);
  const firstHalf = computeSegmentSummary('First half', spins.slice(0, midpoint));
  const secondHalf = computeSegmentSummary('Second half', spins.slice(midpoint));
  const dealerGroups = Array.from(
    spins.reduce((map, spin) => {
      const key = spin.dealerId || 'unknown';
      const current = map.get(key) ?? [];
      current.push(spin);
      map.set(key, current);
      return map;
    }, new Map()).entries()
  )
    .filter(([dealerId]) => dealerId !== 'unknown')
    .map(([dealerId, dealerSpins]) => ({
      dealerId,
      summary: computeSegmentSummary(dealerId, dealerSpins)
    }));

  const zeroRate = spins.length ? counts[0] / spins.length : 0;
  const coverage = uniqueNumbers / 37;
  const dominantArcShare = spins.length ? hottestSector5.total / spins.length : 0;
  const localityLift = (5 / 37) ? transitions.radius2Ratio / (5 / 37) : 0;
  const samePocketLift = (1 / 37) ? transitions.samePocketRatio / (1 / 37) : 0;
  const anomalies = buildAnomalies({
    totalSpins: spins.length,
    chiSquare,
    pValue,
    hottestSector5,
    hottestSector7,
    hotNumbers,
    transitions,
    normalizedEntropy,
    zeroRate,
    longestColorRun,
    sameNumberRun,
    omittedCount,
    expectedOmitted,
    firstHalf,
    secondHalf
  });
  const anomalyScore = Math.round(mean(anomalies.map((item) => item.score)) || 0);
  const uniformityScore = Math.round(
    clamp(100 - (scoreDistribution({ pValue, chiSquare }).score - 18) * 1.05, 0, 100)
  );

  const overview = {
    totalSpins: spins.length,
    uniqueNumbers,
    zeroRate,
    anomalyScore,
    uniformityScore,
    chiSquare,
    pValue,
    omittedCount,
    effectivePocketCount,
    entropy,
    normalizedEntropy,
    coverage,
    dominantArcShare,
    localityLift,
    samePocketLift,
    averageWheelDistance: transitions.averageDistance,
    radius2Ratio: transitions.radius2Ratio,
    samePocketRatio: transitions.samePocketRatio,
    concentrationIndex: hhi,
    fingerprint: `RFL-${String(Math.round(anomalyScore)).padStart(2, '0')}-${String(Math.round(localityLift * 100)).padStart(3, '0')}-${String(Math.round(normalizedEntropy * 100)).padStart(3, '0')}`
  };

  return {
    session: {
      label: session.label,
      description: session.description,
      warnings: session.warnings ?? [],
      preview: timelinePreview,
      firstTimestamp: spins.find((spin) => spin.timestamp)?.timestamp ?? null,
      lastTimestamp: [...spins].reverse().find((spin) => spin.timestamp)?.timestamp ?? null,
      tableIds: [...new Set(spins.map((spin) => spin.tableId).filter(Boolean))],
      dealerIds: [...new Set(spins.map((spin) => spin.dealerId).filter(Boolean))]
    },
    overview,
    breakdowns: {
      color: colorBreakdown,
      parity: parityBreakdown,
      range: rangeBreakdown,
      dozen: dozenBreakdown,
      column: columnBreakdown
    },
    hotNumbers,
    coldNumbers,
    wheel: {
      counts,
      zScores,
      hottestSector5,
      hottestSector7,
      topSectors5: computeSectorWindows(counts, spins.length, 5).slice(0, 5),
      topSectors7: computeSectorWindows(counts, spins.length, 7).slice(0, 5),
      omittedNumbers,
      countPercentile90: percentile(counts, 0.9),
      countPercentile10: percentile(counts, 0.1)
    },
    streaks: {
      color: longestColorRun,
      parity: longestParityRun,
      range: longestRangeRun,
      sameNumber: sameNumberRun,
      radius2Burst: transitions.longestRadius2Burst
    },
    transitions,
    gaps,
    anomalies,
    segments: {
      firstHalf,
      secondHalf,
      dealerGroups
    },
    narrative: buildNarrative({
      session,
      overview,
      anomalies,
      hottestSector5,
      hottestSector7,
      hotNumbers,
      firstHalf,
      secondHalf
    })
  };
}
