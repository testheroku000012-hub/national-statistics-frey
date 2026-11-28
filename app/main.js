// STATARA router: hash routes, no network. window.__shotReady flips true once a
// page is on screen, so a screenshot script knows when to capture.
//
//   #/                       overview
//   #/country/<code>        country profile (idn, mys, sgp, tha, vnm, phl)
//   #/compare[?ind=<key>]   compare six countries on one indicator
//   #/data                   every figure, sources, CSV downloads
//   #/about                  about the site
import { YEARS, COUNTRIES, INDICATORS, SERIES } from './data.js';
import { overview, country, compare, dataPage, about, missing, fmtValue, fmtCompact } from './views.js';

const app = document.getElementById('app');
const state = { sort: null, filter: '', logScale: false };

function parseHash() {
  const raw = location.hash.replace(/^#/, '');
  const [pathPart, queryPart] = raw.split('?');
  const path = pathPart.replace(/^\/+/, '').replace(/\/+$/, '');
  const query = new URLSearchParams(queryPart || '');
  return { path, query };
}

function render() {
  window.__shotReady = false;
  const { path, query } = parseHash();
  const parts = path.split('/').filter(Boolean);
  let html = '';
  let nav = 'home';
  if (parts.length === 0) {
    html = overview(state.sort?.table === 'glance' ? state.sort : null);
  } else if (parts[0] === 'country' && parts[1]) {
    nav = 'country';
    html = country(parts[1].toLowerCase());
  } else if (parts[0] === 'compare') {
    nav = 'compare';
    const ind = query.get('ind') || 'gdppc';
    html = compare(ind, state.sort?.table === 'compare' ? state.sort : null, state.logScale);
  } else if (parts[0] === 'data') {
    nav = 'data';
    html = dataPage(state.filter);
  } else if (parts[0] === 'about') {
    nav = 'about';
    html = about();
  } else {
    html = missing();
  }
  app.innerHTML = html;
  document.querySelectorAll('.nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.nav === nav);
  });
  const title = app.querySelector('h1');
  document.title = title ? `${title.textContent.trim()} | STATARA` : 'STATARA — National Statistics Explorer';
  window.scrollTo(0, 0);
  // Restore focus to the filter box after a re-render triggered by typing.
  if (parts[0] === 'data') {
    const f = document.getElementById('filter');
    if (f && document.activeElement?.id !== 'filter' && state.filterFocus) {
      f.focus();
      f.setSelectionRange(f.value.length, f.value.length);
    }
  }
  window.__shotReady = true;
}

function csvEscape(v) {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function downloadCsv(filename, rows) {
  const text = rows.map((r) => r.map(csvEscape).join(',')).join('\n');
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function buildCsv(which) {
  if (which === 'compare2024') {
    const rows = [['Indicator', ...Object.values(COUNTRIES).map((c) => c.name), 'Code']];
    for (const ind of INDICATORS) {
      rows.push([ind.name, ...Object.keys(COUNTRIES).map((c) => SERIES[c][ind.key][2024]), ind.code]);
    }
    return rows;
  }
  const rows = [['Indicator', ...YEARS.map(String)]];
  for (const ind of INDICATORS) {
    rows.push([ind.name, ...YEARS.map((y) => SERIES.idn[ind.key][y])]);
  }
  return rows;
}

// Event delegation for every control on the page.
document.addEventListener('click', (ev) => {
  const sortTh = ev.target.closest('th.sortable');
  if (sortTh) {
    const key = sortTh.dataset.sort;
    const table = sortTh.dataset.table;
    if (state.sort?.table === table && state.sort.key === key) {
      state.sort.dir = state.sort.dir === 'asc' ? 'desc' : 'asc';
    } else {
      state.sort = { table, key, dir: key === 'country' || key === 'name' ? 'asc' : 'desc' };
    }
    render();
    return;
  }
  const indBtn = ev.target.closest('button[data-ind]');
  if (indBtn) {
    state.sort = null;
    history.replaceState(null, '', `#/compare?ind=${indBtn.dataset.ind}`);
    render();
    return;
  }
  const cBtn = ev.target.closest('button[data-country]');
  if (cBtn) {
    history.replaceState(null, '', `#/country/${cBtn.dataset.country}`);
    render();
    return;
  }
  const scaleBtn = ev.target.closest('button[data-scale]');
  if (scaleBtn) {
    state.logScale = scaleBtn.dataset.scale === 'log';
    render();
    return;
  }
  const csvBtn = ev.target.closest('button[data-csv]');
  if (csvBtn) {
    const which = csvBtn.dataset.csv;
    downloadCsv(which === 'compare2024' ? 'statara-compare-2024.csv' : 'statara-indonesia-2015-2024.csv', buildCsv(which));
    return;
  }
});

document.addEventListener('input', (ev) => {
  if (ev.target.id === 'filter') {
    state.filter = ev.target.value;
    state.filterFocus = true;
    render();
  }
});

window.addEventListener('hashchange', () => {
  state.sort = null;
  render();
});
render();
