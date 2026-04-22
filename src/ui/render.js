import { buildMiniBars, buildTimelineSvg, buildWheelSvg } from './graphics.js';
import { formatNumber, formatPercent } from '../core/utils.js';

function badgeClass(severity) {
  return severity === 'critical' || severity === 'high'
    ? 'is-hot'
    : severity === 'elevated' || severity === 'watch'
      ? 'is-warm'
      : 'is-cool';
}

function card(label, value, meta = '') {
  return `
    <article class="metric-card">
      <div class="metric-label">${label}</div>
      <div class="metric-value">${value}</div>
      <div class="metric-meta">${meta}</div>
    </article>
  `;
}

function numberRows(numbers) {
  return numbers
    .map(
      (entry) => `
        <tr>
          <td><span class="number-pill">${entry.number}</span></td>
          <td>${entry.count}</td>
          <td>${formatPercent(entry.share)}</td>
          <td>${formatNumber(entry.zScore)}</td>
        </tr>
      `
    )
    .join('');
}

export function renderAnalysis(container, analysis) {
  container.querySelector('#sessionName').textContent = analysis.session.label;
  container.querySelector('#sessionDescription').textContent = analysis.session.description;
  container.querySelector('#sessionHeadline').textContent = analysis.narrative.headline;
  container.querySelector('#sessionVerdict').textContent = analysis.narrative.verdict;

  const sessionMeta = [
    `${analysis.overview.totalSpins} spins`,
    `${analysis.overview.uniqueNumbers} unique pockets`,
    `Coverage ${formatPercent(analysis.overview.coverage, 0)}`,
    `Fingerprint ${analysis.overview.fingerprint}`,
    analysis.session.firstTimestamp ? `From ${new Date(analysis.session.firstTimestamp).toLocaleString()}` : null,
    analysis.session.lastTimestamp ? `To ${new Date(analysis.session.lastTimestamp).toLocaleString()}` : null,
    analysis.session.tableIds.length ? `Tables: ${analysis.session.tableIds.join(', ')}` : null,
    analysis.session.dealerIds.length ? `Dealers: ${analysis.session.dealerIds.join(', ')}` : null
  ].filter(Boolean);
  container.querySelector('#sessionMeta').innerHTML = sessionMeta
    .map((item) => `<span class="meta-chip">${item}</span>`)
    .join('');

  container.querySelector('#metricCards').innerHTML = [
    card('Anomaly score', analysis.overview.anomalyScore, 'Weighted severity across active forensic flags'),
    card('Normalized entropy', formatNumber(analysis.overview.normalizedEntropy, 3), 'Closer to 1.00 means broader outcome diversity'),
    card('Locality lift', `${formatNumber(analysis.overview.localityLift)}×`, 'Observed radius-2 clustering vs random wheel baseline'),
    card('Dominant 5-pocket share', formatPercent(analysis.overview.dominantArcShare), 'Share captured by the hottest contiguous 5-pocket arc'),
    card('Uniformity score', analysis.overview.uniformityScore, `p-value ${analysis.overview.pValue.toExponential(2)}`),
    card('Average wheel distance', formatNumber(analysis.overview.averageWheelDistance), 'Lower values imply tighter local clustering'),
    card('Zero rate', formatPercent(analysis.overview.zeroRate), 'European baseline ≈ 2.7%'),
    card('Omitted pockets', analysis.overview.omittedCount, analysis.wheel.omittedNumbers.join(', ') || 'None')
  ].join('');

  container.querySelector('#wheelHeatmap').innerHTML = buildWheelSvg(analysis.wheel.counts);
  container.querySelector('#timelinePanel').innerHTML = buildTimelineSvg(
    analysis.transitions.timeline,
    { width: 980, height: 240, limit: 120 }
  );

  container.querySelector('#breakdownsPanel').innerHTML = `
    <div class="bar-group">
      <h4>Color</h4>
      ${buildMiniBars(analysis.breakdowns.color)}
    </div>
    <div class="bar-group">
      <h4>Parity</h4>
      ${buildMiniBars(analysis.breakdowns.parity)}
    </div>
    <div class="bar-group">
      <h4>Range</h4>
      ${buildMiniBars(analysis.breakdowns.range)}
    </div>
    <div class="bar-group">
      <h4>Dozens</h4>
      ${buildMiniBars(analysis.breakdowns.dozen)}
    </div>
    <div class="bar-group">
      <h4>Columns</h4>
      ${buildMiniBars(analysis.breakdowns.column)}
    </div>
  `;

  container.querySelector('#anomalyList').innerHTML = analysis.anomalies
    .map(
      (anomaly) => `
        <article class="anomaly-card ${badgeClass(anomaly.severity)}">
          <div>
            <div class="anomaly-topline">
              <span class="severity-pill">${anomaly.severity}</span>
              <h4>${anomaly.title}</h4>
            </div>
            <p>${anomaly.reason}</p>
          </div>
          <div class="anomaly-score-block">
            <div class="anomaly-score">${Math.round(anomaly.score)}</div>
            <div class="anomaly-metric">${anomaly.metric}</div>
          </div>
        </article>
      `
    )
    .join('');

  container.querySelector('#hotNumbers tbody').innerHTML = numberRows(analysis.hotNumbers);
  container.querySelector('#coldNumbers tbody').innerHTML = numberRows(analysis.coldNumbers);

  container.querySelector('#sectorTable tbody').innerHTML = analysis.wheel.topSectors5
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
    .join('');

  container.querySelector('#streakTable tbody').innerHTML = `
    <tr><td>Longest color run</td><td>${analysis.streaks.color.value} × ${analysis.streaks.color.length}</td></tr>
    <tr><td>Longest parity run</td><td>${analysis.streaks.parity.value} × ${analysis.streaks.parity.length}</td></tr>
    <tr><td>Longest range run</td><td>${analysis.streaks.range.value} × ${analysis.streaks.range.length}</td></tr>
    <tr><td>Same-pocket run</td><td>${analysis.streaks.sameNumber.value} × ${analysis.streaks.sameNumber.length}</td></tr>
    <tr><td>Radius-2 burst</td><td>${analysis.streaks.radius2Burst}</td></tr>
    <tr><td>Median gap</td><td>${formatNumber(analysis.gaps.globalMedianGap)}</td></tr>
    <tr><td>Normalized entropy</td><td>${formatNumber(analysis.overview.normalizedEntropy, 3)}</td></tr>
    <tr><td>Same-pocket lift</td><td>${formatNumber(analysis.overview.samePocketLift)}×</td></tr>
  `;

  container.querySelector('#segmentCards').innerHTML = [analysis.segments.firstHalf, analysis.segments.secondHalf]
    .filter(Boolean)
    .map(
      (segment) => `
        <article class="segment-card">
          <div class="segment-label">${segment.label}</div>
          <div class="segment-main">${segment.hottestSector5.numbers.join(' · ')}</div>
          <div class="segment-meta">${segment.hottestSector5.total} hits in hottest 5-pocket arc</div>
          <div class="segment-meta">Lead pocket: ${segment.leadPocket.number} (${segment.leadPocket.count})</div>
          <div class="segment-meta">Zero rate: ${formatPercent(segment.zeroRate)}</div>
        </article>
      `
    )
    .join('');

  const dealerMarkup = analysis.segments.dealerGroups.length
    ? analysis.segments.dealerGroups
        .map(
          ({ dealerId, summary }) => `
            <article class="dealer-card">
              <div class="dealer-id">${dealerId}</div>
              <div class="dealer-main">${summary.hottestSector5.numbers.join(' · ')}</div>
              <div class="dealer-meta">${summary.totalSpins} spins · lead ${summary.leadPocket.number} (${summary.leadPocket.count})</div>
            </article>
          `
        )
        .join('')
    : '<p class="empty-note">Dealer segmentation becomes available when the input contains dealerId values.</p>';
  container.querySelector('#dealerCards').innerHTML = dealerMarkup;

  container.querySelector('#warnings').innerHTML = analysis.session.warnings.length
    ? analysis.session.warnings.map((warning) => `<div class="warning-pill">${warning}</div>`).join('')
    : '';

  container.querySelector('#notesList').innerHTML = analysis.narrative.notes
    .map((note) => `<li>${note}</li>`)
    .join('');
}
