// STATARA charts: hand-rolled SVG, no libraries, no network.
import { YEARS } from './data.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const COUNTRY_COLORS = {
  idn: '#e36414',
  mys: '#0f4c5c',
  sgp: '#5f0f40',
  tha: '#2a9d8f',
  vnm: '#9a031e',
  phl: '#c99a2b',
};

function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  const stepRaw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(stepRaw)));
  const norm = stepRaw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step * 0.5; v += step) ticks.push(v);
  return { lo, hi, ticks };
}

function fmtTick(v, fmt) {
  return fmt ? fmt(v) : String(Math.round(v * 100) / 100);
}

/** Multi-series line chart. series: [{label, color, values: {year: number}}] */
export function lineChart(series, { height = 300, format, yFormat, title = '' } = {}) {
  const W = 920, H = height, PL = 64, PR = 16, PT = 14, PB = 34;
  const iw = W - PL - PR, ih = H - PT - PB;
  let min = Infinity, max = -Infinity;
  for (const s of series) for (const y of YEARS) {
    const v = s.values[y];
    if (v == null) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!isFinite(min)) return '<p class="muted">No data for this chart.</p>';
  const pad = (max - min) * 0.08 || 1;
  min -= pad; max += pad;
  const { lo, hi, ticks } = niceTicks(min, max);
  const x = (i) => PL + (i / (YEARS.length - 1)) * iw;
  const y = (v) => PT + (1 - (v - lo) / (hi - lo)) * ih;
  let g = '';
  for (const t of ticks) {
    g += `<line x1="${PL}" y1="${y(t)}" x2="${W - PR}" y2="${y(t)}" stroke="#e8e2d4" stroke-width="1"/>`;
    g += `<text x="${PL - 8}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="#6b7688">${esc(fmtTick(t, yFormat))}</text>`;
  }
  for (let i = 0; i < YEARS.length; i++) {
    g += `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" font-size="11" fill="#6b7688">${YEARS[i]}</text>`;
  }
  for (const s of series) {
    const pts = YEARS.map((yr, i) => [x(i), y(s.values[yr])]).filter((p) => isFinite(p[1]));
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    for (let i = 0; i < YEARS.length; i++) {
      const v = s.values[YEARS[i]];
      if (v == null) continue;
      g += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="${s.color}" stroke="#fff" stroke-width="1.2"><title>${esc(s.label)} · ${YEARS[i]}: ${esc(format ? format(v) : String(v))}</title></circle>`;
    }
  }
  const label = title ? `<text x="${PL}" y="12" font-size="12" font-weight="700" fill="#14213d">${esc(title)}</text>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart">${label}${g}</svg>`;
}

/** Horizontal bar chart. items: [{label, value, color}] — sorted descending by caller.
 * With log: true, bar lengths use a log10 scale (only for all-positive values). */
export function barChart(items, { height, format, maxLabel = 110, log = false } = {}) {
  const rowH = 34, top = 8, bottom = 8;
  const W = 920, H = height || top + bottom + items.length * rowH;
  const PL = maxLabel, PR = 96;
  const bw = W - PL - PR;
  const useLog = log && items.every((i) => i.value > 0);
  const scale = (v) => {
    if (!useLog) return v;
    return Math.log10(v);
  };
  const max = Math.max(...items.map((i) => scale(i.value)), 0) || 1;
  const min = useLog ? Math.min(...items.map((i) => scale(i.value))) : 0;
  const span = max - min || 1;
  let g = '';
  items.forEach((it, i) => {
    const y = top + i * rowH;
    const w = Math.max(2, ((scale(it.value) - min) / span) * bw);
    g += `<text x="${PL - 10}" y="${y + 17}" text-anchor="end" font-size="13" font-weight="600" fill="#14213d">${esc(it.label)}</text>`;
    g += `<rect x="${PL}" y="${y + 4}" width="${w.toFixed(1)}" height="20" rx="4" fill="${it.color}"><title>${esc(it.label)}: ${esc(format ? format(it.value) : String(it.value))}</title></rect>`;
    g += `<text x="${PL + w + 8}" y="${y + 19}" font-size="13" font-weight="700" fill="#14213d">${esc(format ? format(it.value) : String(it.value))}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart">${g}</svg>`;
}

/** Small sparkline for one series. values: {year: number} */
export function sparkline(values, color, { width = 260, height = 56 } = {}) {
  const vals = YEARS.map((y) => values[y]).filter((v) => v != null);
  if (vals.length < 2) return '';
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const x = (i) => 4 + (i / (YEARS.length - 1)) * (width - 8);
  const y = (v) => 4 + (1 - (v - min) / span) * (height - 8);
  const pts = YEARS.map((yr, i) => `${x(i).toFixed(1)},${y(values[yr]).toFixed(1)}`).join(' ');
  const last = values[YEARS[YEARS.length - 1]];
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Trend 2015–2024"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2"/><circle cx="${x(YEARS.length - 1)}" cy="${y(last)}" r="3.5" fill="${color}"><title>2024: ${last}</title></circle></svg>`;
}
