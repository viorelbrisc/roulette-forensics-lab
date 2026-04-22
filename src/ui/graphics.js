import {
  EUROPEAN_WHEEL_ORDER,
  RED_NUMBERS,
  BLACK_NUMBERS
} from '../data/europeanWheel.js';
import { clamp } from '../core/utils.js';

function polarToCartesian(cx, cy, radius, angleDeg) {
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad)
  };
}

function arcPath(cx, cy, outerRadius, innerRadius, startAngle, endAngle) {
  const startOuter = polarToCartesian(cx, cy, outerRadius, endAngle);
  const endOuter = polarToCartesian(cx, cy, outerRadius, startAngle);
  const startInner = polarToCartesian(cx, cy, innerRadius, startAngle);
  const endInner = polarToCartesian(cx, cy, innerRadius, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? 0 : 1;

  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 0 ${endOuter.x} ${endOuter.y}`,
    `L ${startInner.x} ${startInner.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 1 ${endInner.x} ${endInner.y}`,
    'Z'
  ].join(' ');
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function heatColor(intensity, baseColor) {
  const palette = {
    red: [255, 93, 143],
    black: [92, 104, 132],
    green: [74, 214, 154]
  };
  const [r, g, b] = palette[baseColor];
  const glow = [116, 243, 255];
  const t = clamp(intensity, 0, 1);
  return `rgb(${Math.round(lerp(r, glow[0], t * 0.45))}, ${Math.round(
    lerp(g, glow[1], t * 0.5)
  )}, ${Math.round(lerp(b, glow[2], t * 0.55))})`;
}

function numberBaseColor(number) {
  if (number === 0) {
    return 'green';
  }
  if (RED_NUMBERS.has(number)) {
    return 'red';
  }
  if (BLACK_NUMBERS.has(number)) {
    return 'black';
  }
  return 'black';
}

export function buildWheelSvg(counts, options = {}) {
  const size = options.size ?? 430;
  const center = size / 2;
  const outerRadius = size * 0.46;
  const innerRadius = size * 0.29;
  const angleStep = 360 / EUROPEAN_WHEEL_ORDER.length;
  const maxCount = Math.max(...counts, 1);
  const total = counts.reduce((sum, value) => sum + value, 0);

  const sectors = EUROPEAN_WHEEL_ORDER.map((number, index) => {
    const startAngle = index * angleStep;
    const endAngle = startAngle + angleStep;
    const midAngle = startAngle + angleStep / 2;
    const labelPoint = polarToCartesian(center, center, (outerRadius + innerRadius) / 2, midAngle);
    const count = counts[number] ?? 0;
    const intensity = count / maxCount;
    const fill = heatColor(intensity, numberBaseColor(number));
    const opacity = 0.62 + intensity * 0.34;
    const fontSize = number === 0 ? 17 : 13;

    return `
      <g>
        <path d="${arcPath(center, center, outerRadius, innerRadius, startAngle, endAngle)}" fill="${fill}" fill-opacity="${opacity}" stroke="rgba(255,255,255,0.08)" stroke-width="1.2" />
        <text x="${labelPoint.x}" y="${labelPoint.y}" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="${fontSize}" font-weight="700">${number}</text>
      </g>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Wheel heatmap" class="wheel-svg">
      <defs>
        <radialGradient id="wheelCenterGlow" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stop-color="rgba(116,243,255,0.28)" />
          <stop offset="100%" stop-color="rgba(13,20,32,0)" />
        </radialGradient>
      </defs>
      <circle cx="${center}" cy="${center}" r="${outerRadius + 10}" fill="rgba(9,14,23,0.75)" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
      ${sectors}
      <circle cx="${center}" cy="${center}" r="${innerRadius - 5}" fill="url(#wheelCenterGlow)" />
      <circle cx="${center}" cy="${center}" r="${innerRadius - 8}" fill="rgba(7,12,22,0.96)" stroke="rgba(255,255,255,0.08)" stroke-width="1.2" />
      <text x="${center}" y="${center - 14}" text-anchor="middle" fill="white" font-size="16" font-weight="700">Wheel Load</text>
      <text x="${center}" y="${center + 10}" text-anchor="middle" fill="rgba(210,223,255,0.88)" font-size="13">${total} spins</text>
      <text x="${center}" y="${center + 32}" text-anchor="middle" fill="rgba(116,243,255,0.92)" font-size="12">Max pocket: ${maxCount}</text>
    </svg>
  `;
}

export function buildTimelineSvg(spins, options = {}) {
  const recent = spins.slice(-(options.limit ?? 120));
  const width = options.width ?? 900;
  const height = options.height ?? 220;
  const padding = 24;
  const stepX = recent.length > 1 ? (width - padding * 2) / (recent.length - 1) : 0;

  const points = recent.map((spin, index) => {
    const x = padding + index * stepX;
    const y = height - padding - (spin.number / 36) * (height - padding * 2);
    return { ...spin, x, y };
  });

  const polyline = points.map((point) => `${point.x},${point.y}`).join(' ');
  const dots = points
    .map((point) => {
      const fill = point.color === 'red' ? '#ff5d8f' : point.color === 'black' ? '#8290a7' : '#4ad69a';
      return `<circle cx="${point.x}" cy="${point.y}" r="3" fill="${fill}" />`;
    })
    .join('');

  const grid = [0, 9, 18, 27, 36]
    .map((value) => {
      const y = height - padding - (value / 36) * (height - padding * 2);
      return `
        <g>
          <line x1="${padding}" y1="${y}" x2="${width - padding}" y2="${y}" stroke="rgba(255,255,255,0.08)" stroke-width="1" />
          <text x="8" y="${y + 4}" fill="rgba(200,214,243,0.75)" font-size="11">${value}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${width} ${height}" class="timeline-svg" role="img" aria-label="Spin timeline">
      ${grid}
      <polyline points="${polyline}" fill="none" stroke="rgba(116,243,255,0.88)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
    </svg>
  `;
}

export function buildMiniBars(items) {
  const max = Math.max(...items.map((item) => item.count), 1);
  return items
    .map(
      (item) => `
        <div class="mini-bar-row">
          <div class="mini-bar-label">${item.label}</div>
          <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${(item.count / max) * 100}%"></div></div>
          <div class="mini-bar-value">${item.count}</div>
        </div>
      `
    )
    .join('');
}
