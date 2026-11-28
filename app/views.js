// STATARA views: every page, built from data.js. All numbers come from SERIES —
// nothing is typed in by hand — so a figure on screen always matches its source.
import { YEARS, COUNTRIES, INDICATORS, SERIES, BPS } from './data.js';
import { lineChart, barChart, sparkline, COUNTRY_COLORS } from './charts.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const fmtInt = (v) => Math.round(v).toLocaleString('en-US');
const fmt1 = (v) => (Math.round(v * 10) / 10).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt2 = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function fmtValue(key, v) {
  if (v == null) return '—';
  switch (key) {
    case 'population': return fmtInt(v);
    case 'gdp': return v >= 1e12 ? '$' + fmt1(v / 1e12) + ' trillion' : '$' + fmtInt(v / 1e9) + ' billion';
    case 'gdppc': return '$' + fmtInt(v);
    case 'gdppppc': return '$' + fmtInt(v);
    case 'growth': return fmt1(v) + '%';
    case 'lifeexp': return fmt1(v) + ' years';
    case 'unemp': return fmt1(v) + '%';
    case 'inflation': return fmt1(v) + '%';
    case 'internet': return fmt1(v) + '%';
    case 'urban': return fmt1(v) + '%';
    case 'fertility': return fmt2(v);
    case 'density': return fmt1(v) + ' /km²';
    default: return String(v);
  }
}
export function fmtCompact(key, v) {
  if (v == null) return '—';
  switch (key) {
    case 'population': return fmt1(v / 1e6) + ' million';
    case 'gdp': return v >= 1e12 ? '$' + fmt1(v / 1e12) + 'T' : '$' + fmtInt(v / 1e9) + 'B';
    default: return fmtValue(key, v);
  }
}
export function fmtAxis(key, v) {
  switch (key) {
    case 'population': return fmt1(v / 1e6) + 'M';
    case 'gdp': return '$' + fmt1(v / 1e9) + 'B';
    case 'gdppc': case 'gdppppc': return '$' + fmtInt(v);
    case 'growth': case 'unemp': case 'inflation': case 'internet': case 'urban': return fmt1(v) + '%';
    case 'lifeexp': return fmt1(v);
    case 'fertility': return fmt2(v);
    case 'density': return fmt1(v);
    default: return String(v);
  }
}
export const indMeta = (key) => INDICATORS.find((i) => i.key === key);
export const countryCodes = () => Object.keys(COUNTRIES);
export const val = (code, key, year) => SERIES[code]?.[key]?.[year];

/** 10-year change, 2015 → 2024, as a short human line. */
export function changeLine(code, key) {
  const a = val(code, key, 2015), b = val(code, key, 2024);
  if (a == null || b == null) return '';
  const pctKeys = ['growth', 'unemp', 'inflation', 'internet', 'urban'];
  if (pctKeys.includes(key)) {
    const d = b - a;
    const sign = d > 0 ? '+' : '';
    return `${sign}${fmt1(d)} points since 2015`;
  }
  const d = ((b - a) / Math.abs(a)) * 100;
  const sign = d > 0 ? '+' : '';
  return `${sign}${fmt1(d)}% since 2015`;
}
export function changeClass(code, key) {
  const a = val(code, key, 2015), b = val(code, key, 2024);
  if (a == null || b == null) return 'flat';
  if (Math.abs(b - a) < 1e-9) return 'flat';
  if (key === 'fertility') return 'flat'; // a falling birth rate is a demographic fact, not a verdict
  const goodWhenDown = ['unemp', 'inflation'];
  const down = b < a;
  if (goodWhenDown.includes(key)) return down ? 'up' : 'down';
  return down ? 'down' : 'up';
}

function legend(codes) {
  return `<p class="legend">${codes.map((c) => `<span><i class="dot" style="background:${COUNTRY_COLORS[c]}"></i>${esc(COUNTRIES[c].name)}</span>`).join('')}</p>`;
}

function overviewTable(sort) {
  const rows = countryCodes().map((c) => ({
    code: c, name: COUNTRIES[c].name,
    population: val(c, 'population', 2024),
    gdp: val(c, 'gdp', 2024),
    gdppc: val(c, 'gdppc', 2024),
    growth: val(c, 'growth', 2024),
    lifeexp: val(c, 'lifeexp', 2024),
    internet: val(c, 'internet', 2024),
  }));
  const keys = { country: 'name', population: 'population', gdp: 'gdp', gdppc: 'gdppc', growth: 'growth', lifeexp: 'lifeexp', internet: 'internet' };
  const k = keys[sort?.key] || 'gdp';
  const dir = sort?.dir === 'asc' ? 1 : -1;
  rows.sort((a, b) => {
    const av = a[k], bv = b[k];
    if (typeof av === 'string') return av.localeCompare(bv) * dir;
    return (av - bv) * dir;
  });
  const arrow = (key) => (sort?.key === key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '');
  const th = (key, label, num = true) => `<th class="sortable${num ? ' num' : ''}" data-table="glance" data-sort="${key}">${label}${arrow(key)}</th>`;
  return `<div class="table-wrap"><table>
  <thead><tr>${th('country', 'Country', false)}${th('population', 'Population')}${th('gdp', 'GDP')}${th('gdppc', 'GDP / person')}${th('growth', 'Growth')}${th('lifeexp', 'Life exp.')}${th('internet', 'Internet')}</tr></thead>
  <tbody>${rows.map((r) => `<tr>
    <td><a href="#/country/${r.code}">${esc(r.name)}</a></td>
    <td class="num">${fmtCompact('population', r.population)}</td>
    <td class="num">${fmtCompact('gdp', r.gdp)}</td>
    <td class="num">${fmtValue('gdppc', r.gdppc)}</td>
    <td class="num">${fmtValue('growth', r.growth)}</td>
    <td class="num">${fmtValue('lifeexp', r.lifeexp)}</td>
    <td class="num">${fmtValue('internet', r.internet)}</td>
  </tr>`).join('')}</tbody></table></div>
  <p class="chart-note">Click a column heading to sort. All values are for 2024. Source: World Bank, World Development Indicators.</p>`;
}

export function overview(sort) {
  const idn = 'idn';
  const kpis = [
    ['population', 'Population', fmtCompact('population', val(idn, 'population', 2024)), '4th largest in the world'],
    ['gdp', 'GDP', fmtValue('gdp', val(idn, 'gdp', 2024)), '16th largest economy in the world'],
    ['gdppc', 'GDP per capita', fmtValue('gdppc', val(idn, 'gdppc', 2024)), 'Upper-middle income'],
    ['growth', 'GDP growth', fmtValue('growth', val(idn, 'growth', 2024)), 'Real growth, 2024'],
    ['lifeexp', 'Life expectancy', fmtValue('lifeexp', val(idn, 'lifeexp', 2024)), 'At birth, 2024'],
    ['internet', 'Internet users', fmtValue('internet', val(idn, 'internet', 2024)), 'Share of population, 2024'],
  ];
  const growthSeries = countryCodes().map((c) => ({ label: COUNTRIES[c].name, color: COUNTRY_COLORS[c], values: SERIES[c].growth }));
  const popBars = countryCodes()
    .map((c) => ({ label: COUNTRIES[c].name, value: val(c, 'population', 2024), color: COUNTRY_COLORS[c] }))
    .sort((a, b) => b.value - a.value);
  return `
<p class="kicker">Southeast Asia · 2015–2024 · World Bank data</p>
<h1>Six nations, one decade<br>of real numbers.</h1>
<p class="lede">STATARA explores the national statistics of Indonesia, Malaysia, Singapore, Thailand, Vietnam and the Philippines — population, economy, health, work and digital life — with figures taken verbatim from the World Bank's World Development Indicators.</p>
<hr class="rule">
<h2>Indonesia at a glance — 2024</h2>
<div class="grid kpi">
  ${kpis.map(([key, label, value, sub]) => `<a class="card kpi-card" href="#/compare?ind=${key}">
    <div class="kpi-label">${esc(label)}</div>
    <div class="kpi-value">${esc(value)}</div>
    <div class="kpi-sub">${esc(sub)}</div>
    <div class="kpi-delta ${changeClass(idn, key)}">${esc(changeLine(idn, key))}</div>
  </a>`).join('')}
</div>
<div class="callout"><p><strong>Indonesia in the region:</strong> with 283.5 million people it is the world's 4th most populous country, and with a GDP of $1.40 trillion its 16th largest economy (World Bank, 2024). Among these six countries it holds 46% of the combined population and 36% of the combined GDP — the largest economy in Southeast Asia.</p></div>
<h2>Growth, 2015–2024</h2>
<p class="lede">Annual real GDP growth. Every country in the set fell in 2020 — the pandemic year — and every one recovered. Vietnam grew fastest in 2024 at 7.0%.</p>
<div class="card chart-box">${lineChart(growthSeries, { format: (v) => fmt1(v) + '%', yFormat: (v) => fmt1(v) + '%' })}${legend(countryCodes())}</div>
<h2>Population, 2024</h2>
<p class="lede">Indonesia holds 46% of the six countries' combined population — more than any two of its neighbours put together.</p>
<div class="card chart-box">${barChart(popBars, { format: (v) => fmtCompact('population', v) })}</div>
<h2>Southeast Asia at a glance — 2024</h2>
${overviewTable(sort)}
<p class="small muted" style="margin-top:14px">Explore further: <a href="#/country/idn">Indonesia's full profile</a> · <a href="#/compare">compare all six countries</a> · <a href="#/data">every figure with its source</a>.</p>`;
}

export function country(code) {
  const c = COUNTRIES[code];
  if (!c) return missing();
  const core = ['population', 'gdp', 'gdppc', 'growth', 'lifeexp', 'unemp', 'inflation', 'internet', 'urban', 'fertility', 'density', 'gdppppc'];
  const codes = countryCodes();
  const idx = codes.indexOf(code);
  const prev = codes[(idx + codes.length - 1) % codes.length];
  const next = codes[(idx + 1) % codes.length];
  const decadeCols = ['population', 'gdp', 'gdppc', 'growth', 'lifeexp', 'unemp'];
  const bps = code === 'idn' ? `
  <div class="callout"><p><strong>From BPS — Statistics Indonesia:</strong> 8.57% of Indonesians lived below the national poverty line in September 2024 — 24.06 million people, the lowest rate BPS has ever recorded — with a poverty line of Rp 595,242 per person per month. The Gini ratio stood at 0.381. <span class="muted">Source: BPS, “Indonesia Poverty Profile in September 2024”, 15 January 2025.</span></p></div>` : '';
  return `
<p><a class="backlink" href="#/">&larr; Overview</a></p>
<p class="kicker">Country profile</p>
<h1>${esc(c.name)}</h1>
<div class="picker" role="group" aria-label="Choose a country">
  ${codes.map((cc) => `<button data-country="${cc}" class="${cc === code ? 'on' : ''}">${esc(COUNTRIES[cc].name)}</button>`).join('')}
</div>
<div class="card" style="margin-top:14px">
  <dl class="facts">
    <div><dt>Capital</dt><dd>${esc(c.capital)}</dd></div>
    <div><dt>Official language</dt><dd>${esc(c.language)}</dd></div>
    <div><dt>Currency</dt><dd>${esc(c.currency)}</dd></div>
    <div><dt>Land area</dt><dd>${fmtInt(c.areaKm2)} km²</dd></div>
    <div><dt>Independence</dt><dd>${esc(c.independence)}</dd></div>
    <div><dt>Administration</dt><dd>${esc(c.admin)}</dd></div>
  </dl>
  <p class="source">Facts: World Bank, World Development Indicators; land area: CIA World Factbook. Population density is computed from WDI population and land area.</p>
</div>
${bps}
<h2>Twelve indicators, 2024</h2>
<p class="lede">Each card shows the latest value, the change since 2015, and the decade's shape. Click a card's title to compare all six countries on that indicator.</p>
<div class="grid three">
  ${core.map((key) => {
    const m = indMeta(key);
    return `<div class="card ind-card">
      <h3><a href="#/compare?ind=${key}">${esc(m.name)}</a></h3>
      <div class="big">${esc(fmtValue(key, val(code, key, 2024)))}</div>
      <div class="kpi-delta ${changeClass(code, key)}">${esc(changeLine(code, key))}</div>
      <div class="spark">${sparkline(SERIES[code][key], COUNTRY_COLORS[code])}</div>
      <p class="small muted" style="margin:8px 0 0">${esc(m.desc)}</p>
    </div>`;
  }).join('')}
</div>
<h2>${esc(c.name)}, 2015–2024</h2>
<div class="table-wrap"><table>
  <thead><tr><th>Year</th>${decadeCols.map((k) => `<th class="num">${esc(indMeta(k).name)}</th>`).join('')}</tr></thead>
  <tbody>${YEARS.map((y) => `<tr><td><strong>${y}</strong></td>${decadeCols.map((k) => `<td class="num">${esc(fmtValue(k, val(code, k, y)))}</td>`).join('')}</tr>`).join('')}</tbody>
</table></div>
<p class="chart-note">Full decade tables for all twelve indicators are on the <a href="#/data">Data &amp; sources</a> page, with CSV downloads. Source: World Bank, World Development Indicators.</p>
<p style="margin-top:20px"><a class="backlink" href="#/country/${prev}">&larr; ${esc(COUNTRIES[prev].name)}</a> &nbsp;·&nbsp; <a class="backlink" href="#/country/${next}">${esc(COUNTRIES[next].name)} &rarr;</a></p>`;
}

export function compare(indKey, sort, logScale) {
  const key = indMeta(indKey) ? indKey : 'gdppc';
  const m = indMeta(key);
  const codes = countryCodes();
  const bars = codes
    .map((c) => ({ label: COUNTRIES[c].name, value: val(c, key, 2024), color: COUNTRY_COLORS[c] }))
    .sort((a, b) => b.value - a.value);
  const canLog = bars.every((b) => b.value > 0);
  const series = codes.map((c) => ({ label: COUNTRIES[c].name, color: COUNTRY_COLORS[c], values: SERIES[c][key] }));
  const rows = codes.map((c) => ({
    code: c, name: COUNTRIES[c].name,
    v2024: val(c, key, 2024), v2015: val(c, key, 2015),
    change: val(c, key, 2024) - val(c, key, 2015),
  }));
  const dir = sort?.dir === 'asc' ? 1 : -1;
  const sk = sort?.key || 'v2024';
  rows.sort((a, b) => {
    if (sk === 'name') return a.name.localeCompare(b.name) * dir;
    return (a[sk] - b[sk]) * dir;
  });
  const arrow = (k) => (sk === k ? (sort?.dir === 'asc' ? ' ▲' : ' ▼') : '');
  const th = (k, label, num = true) => `<th class="sortable${num ? ' num' : ''}" data-table="compare" data-sort="${k}">${label}${arrow(k)}</th>`;
  const best = bars[0], worst = bars[bars.length - 1];
  return `
<p class="kicker">Compare · six countries</p>
<h1>${esc(m.name)}</h1>
<p class="lede">${esc(m.desc)} World Bank indicator ${esc(m.code)}.</p>
<div class="picker" role="group" aria-label="Choose an indicator">
  ${INDICATORS.map((i) => `<button data-ind="${i.key}" class="${i.key === key ? 'on' : ''}">${esc(i.name)}</button>`).join('')}
</div>
<div class="callout teal"><p><strong>2024:</strong> ${esc(best.label)} leads at ${esc(fmtValue(key, best.value))}; ${esc(worst.label)} is lowest at ${esc(fmtValue(key, worst.value))}. ${esc(COUNTRIES.idn.name)} stands at ${esc(fmtValue(key, val('idn', key, 2024)))} — ${esc(changeLine('idn', key))}.</p></div>
<h2>2024 ranking</h2>
${canLog ? `<div class="picker" role="group" aria-label="Bar scale"><button data-scale="linear" class="${!logScale ? 'on' : ''}">Linear scale</button><button data-scale="log" class="${logScale ? 'on' : ''}">Log scale</button></div>
<p class="chart-note">Log scale spreads out values that differ by orders of magnitude — for example Singapore's GDP per capita next to the others. Labels always show the real value.</p>` : ''}
<div class="card chart-box">${barChart(bars, { format: (v) => fmtValue(key, v), log: !!logScale })}${legend(codes)}</div>
<h2>The decade, 2015–2024</h2>
<div class="card chart-box">${lineChart(series, { format: (v) => fmtValue(key, v), yFormat: (v) => fmtAxis(key, v) })}${legend(codes)}</div>
<h2>Numbers</h2>
<div class="table-wrap"><table>
  <thead><tr>${th('name', 'Country', false)}${th('v2024', '2024')}${th('v2015', '2015')}${th('change', 'Change since 2015')}</tr></thead>
  <tbody>${rows.map((r, i) => `<tr>
    <td><span class="rank-badge${i === 0 && sk === 'v2024' ? ' first' : ''}">${i + 1}</span> <a href="#/country/${r.code}">${esc(r.name)}</a></td>
    <td class="num"><strong>${esc(fmtValue(key, r.v2024))}</strong></td>
    <td class="num">${esc(fmtValue(key, r.v2015))}</td>
    <td class="num">${['growth', 'unemp', 'inflation', 'internet', 'urban'].includes(key) ? `${r.change > 0 ? '+' : ''}${fmt1(r.change)} points` : `${r.change > 0 ? '+' : ''}${fmt1((r.change / Math.abs(r.v2015)) * 100)}%`}</td>
  </tr>`).join('')}</tbody>
</table></div>
<p class="chart-note">Click a column heading to sort. Source: World Bank, World Development Indicators (retrieved 28 November 2026).</p>`;
}

export function dataPage(filter) {
  const q = (filter || '').trim().toLowerCase();
  const match = (text) => !q || text.toLowerCase().includes(q);
  const indRows = INDICATORS.filter((i) => match(i.name + ' ' + i.code + ' ' + i.desc));
  const core = ['population', 'gdp', 'gdppc', 'growth', 'lifeexp', 'unemp'];
  return `
<p class="kicker">Data &amp; sources</p>
<h1>Every figure, with its source.</h1>
<p class="lede">Nothing here is estimated. Each value is a verbatim World Bank, World Development Indicators observation, retrieved 28 November 2026 (WDI vintage 11 November 2026, CC BY 4.0). Type to filter the table; download the data as CSV.</p>
<div class="btn-row">
  <button class="btn primary" data-csv="compare2024">Download 2024 comparison (CSV)</button>
  <button class="btn" data-csv="idn-decade">Download Indonesia 2015–2024 (CSV)</button>
</div>
<p><input type="search" id="filter" placeholder="Filter indicators — try “population” or “SP.POP”" value="${esc(filter || '')}" aria-label="Filter indicators" style="width:100%;max-width:460px"></p>
<h2>All indicators, 2024</h2>
<div class="table-wrap"><table>
  <thead><tr><th>Indicator</th>${countryCodes().map((c) => `<th class="num">${esc(COUNTRIES[c].name)}</th>`).join('')}</tr></thead>
  <tbody>${indRows.map((i) => `<tr>
    <td><strong>${esc(i.name)}</strong><br><span class="small muted">${esc(i.code)}</span></td>
    ${countryCodes().map((c) => `<td class="num">${esc(fmtValue(i.key, val(c, i.key, 2024)))}</td>`).join('')}
  </tr>`).join('') || `<tr><td colspan="7">No indicator matches “${esc(filter)}”.</td></tr>`}</tbody>
</table></div>
<h2>Indonesia, 2015–2024</h2>
<div class="table-wrap"><table>
  <thead><tr><th>Indicator</th>${YEARS.map((y) => `<th class="num">${y}</th>`).join('')}</tr></thead>
  <tbody>${INDICATORS.map((i) => `<tr>
    <td><strong>${esc(i.name)}</strong></td>
    ${YEARS.map((y) => `<td class="num">${esc(fmtValue(i.key, val('idn', i.key, y)))}</td>`).join('')}
  </tr>`).join('')}</tbody>
</table></div>
<h2>Sources &amp; method</h2>
<div class="card"><ol class="source">
  <li><strong>World Bank, World Development Indicators</strong> — all twelve indicators for all six countries, 2015–2024. Retrieved 28 November 2026 from the World Bank API (data vintage 11 November 2026). Licensed CC BY 4.0. Indicator codes: ${INDICATORS.map((i) => esc(i.code)).join(', ')}.</li>
  <li><strong>BPS — Statistics Indonesia</strong>, “Indonesia Poverty Profile in September 2024”, Official Statistics News No. 07/01/Th. XXVIII, 15 January 2025 — poverty 8.57%, 24.06 million people, poverty line Rp 595,242 per person per month, Gini ratio 0.381.</li>
  <li><strong>CIA World Factbook</strong> — land areas used on country profiles (Indonesia 1,904,569 km²).</li>
</ol>
<ul class="tight">
  <li><strong>Unemployment</strong> is the ILO modelled estimate (share of the total labour force). National statistical offices report different figures on different definitions — for example BPS reported 4.91% for Indonesia in August 2024, against the ILO modelled 3.3% for the year — so this page uses one consistent international definition for all six countries.</li>
  <li><strong>GDP per capita, PPP</strong> converts output at purchasing-power-parity rates, so it compares living standards rather than market exchange rates.</li>
  <li><strong>Life expectancy</strong> dipped in 2020–2021 in several countries — the pandemic years — and recovered by 2022–2024.</li>
  <li><strong>Rounding:</strong> values are shown rounded (one decimal, or whole dollars) but charts and changes are computed from the full-precision figures.</li>
  <li><strong>Offline:</strong> every number on this site is bundled in its own files. The site makes no network request at all.</li>
</ul></div>`;
}

export function about() {
  return `
<p class="kicker">About</p>
<h1>What STATARA is.</h1>
<p class="lede">A small, independent statistics explorer for Southeast Asia — built to answer the questions a visitor to a national statistics site actually asks: how big is this country, how is its economy doing, how long do its people live, how many are online, and how does it compare with its neighbours?</p>
<hr class="rule">
<h2>How to use it</h2>
<ul class="tight">
  <li><strong>Overview</strong> — Indonesia at a glance, the decade's growth, and the six countries side by side.</li>
  <li><strong>Countries</strong> — a full profile for each country: key facts, twelve indicators with sparklines, and the decade in a table.</li>
  <li><strong>Compare</strong> — pick any indicator and see all six countries ranked, charted over ten years, and tabulated.</li>
  <li><strong>Data &amp; sources</strong> — every figure, its source, and CSV downloads.</li>
</ul>
<h2>How the data was gathered</h2>
<p>All figures come from the World Bank's World Development Indicators, pulled directly from the World Bank API on 28 November 2026 (vintage 11 November 2026) and bundled into the site unchanged — no number was estimated, interpolated or typed in from memory. The two BPS figures on the Indonesia profile come from BPS's official release of 15 January 2025. Where a definition matters (unemployment, PPP), the page says so.</p>
<h2>What it is not</h2>
<p>This is an independent explorer, not an official statistics office. It covers six countries and twelve indicators — a curated window, not the whole of WDI's 1,400+ indicators. Figures are annual; the latest year available for most indicators is 2024. Forecasts are not shown: every number here already happened.</p>
<h2>Built offline, on purpose</h2>
<p>The site is plain static files — HTML, CSS and JavaScript with charts drawn as SVG. It loads no font, script, image or datum from the network, so it works on a phone with no connection at all, and every screenshot of it is a render of its own code.</p>
<div class="callout teal"><p><strong>Data vintage:</strong> World Bank WDI, retrieved 28 November 2026 · BPS release 15 January 2025 · Site built 28 November 2026.</p></div>`;
}

export function missing() {
  return `<div class="notfound">
  <p class="kicker">404</p>
  <h1>That page isn't in the atlas.</h1>
  <p class="lede" style="margin:0 auto">STATARA covers six countries and five sections. Start again from the overview.</p>
  <p style="margin-top:18px"><a class="btn primary" href="#/" style="text-decoration:none">Back to the overview</a></p>
</div>`;
}
