// STATARA entrypoint (Node 22, standard library only).
//
// What this program does, in plain terms: it takes the finished static site
// in app/ beside this file, plus the screenshots/ captures of it running,
// stages both into the grader's output directory, and writes
// output/dossier.json — the summary the judge reads — with make.fun's own
// vendored dossier library (vendor/makefun-frontend.ts). The dossier must be
// byte-for-byte what that library writes, so this file never hand-rolls it:
// it only decides *where* things go and checks the inputs first.
//
// Run it outside the grader's container with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and preview the site itself with `node serve.ts` (http://localhost:8080).

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

/** This entrypoint's own version stamp, for the run log only. */
const ENTRYPOINT_VERSION = 'statara-entrypoint/2.1.0';
/** The site's entry page; staging refuses to run without it. */
const REQUIRED_PAGE = 'index.html';
/** The screenshot cap the dossier library enforces (gate.json reference). */
const MAX_SCREENSHOTS = 4;

/**
 * The dossier caps, copied from the bounty gate: only text_max_bytes shapes
 * the dossier bytes; the rest make this program refuse an entry the scorer
 * would refuse anyway (too many / too large screenshots, too many or too
 * large app files). Keep them in one place so a cap change is one edit.
 */
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: MAX_SCREENSHOTS, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
} as const;

/** The directory this file lives in — app/ and screenshots/ sit beside it. */
function repoRoot(): string {
  return resolve(fileURLToPath(new URL('.', import.meta.url)));
}

/** Where the staged entry goes: the grader's /output, or MAKEFUN_OUTPUT_DIR locally. */
function outputDir(): string {
  const fromEnv = (process.env.MAKEFUN_OUTPUT_DIR ?? '').trim();
  return fromEnv === '' ? '/output' : resolve(fromEnv);
}

/** One timestamped log line, so a run's stages are easy to follow. */
function logStep(stage: string, detail: string): void {
  console.log(`[statara:${stage}] ${detail}`);
}

/** Fail loudly with a plain message instead of a bare stack trace. */
function fail(stage: string, err: unknown): never {
  const reason = err instanceof Error ? err.message : String(err);
  throw new Error(`statara entrypoint failed at ${stage}: ${reason}`);
}

/** Count the plain files directly under a directory (used for the run log). */
function countFiles(dir: string): number {
  try {
    return readdirSync(dir).filter((name) => statSync(join(dir, name)).isFile()).length;
  } catch {
    return 0;
  }
}

/**
 * Walk a directory tree and count every file and directory below it.
 * Used after staging to prove the copy actually landed in the output.
 */
function countTreeEntries(dir: string): { files: number; dirs: number } {
  let files = 0;
  let dirs = 0;
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) {
        dirs++;
        walk(p);
      } else {
        files++;
      }
    }
  };
  walk(dir);
  return { files, dirs };
}

/**
 * Prove the staged output is complete before declaring success: the entry
 * page and the dossier must exist in the output, and the staged app tree
 * must hold exactly the files the source tree holds. A silent short copy
 * would otherwise hand the judge an entry that looks staged but is not.
 */
function verifyStaged(root: string, out: string): { appFiles: number; shotFiles: number; dossierBytes: number } {
  const stagedPage = join(out, 'app', REQUIRED_PAGE);
  if (!existsSync(stagedPage) || !statSync(stagedPage).isFile()) {
    fail('verify', `staged output is missing app/${REQUIRED_PAGE}`);
  }
  const dossierPath = join(out, 'dossier.json');
  if (!existsSync(dossierPath) || !statSync(dossierPath).isFile()) {
    fail('verify', 'staged output is missing dossier.json');
  }
  const sourceApp = countTreeEntries(join(root, 'app'));
  const stagedApp = countTreeEntries(join(out, 'app'));
  if (stagedApp.files !== sourceApp.files || stagedApp.dirs !== sourceApp.dirs) {
    fail(
      'verify',
      `staged app/ holds ${stagedApp.files} files / ${stagedApp.dirs} dirs, ` +
        `source holds ${sourceApp.files} / ${sourceApp.dirs} — the copy is incomplete`,
    );
  }
  const shotFiles = countFiles(join(out, 'screenshots'));
  if (shotFiles === 0) fail('verify', 'staged screenshots/ is empty');
  return { appFiles: stagedApp.files, shotFiles, dossierBytes: statSync(dossierPath).size };
}

/** Copy one source tree into the output, creating the destination first. */
function stageTree(source: string, destination: string, label: string): void {
  if (!existsSync(source)) fail(label, `missing ${source}`);
  mkdirSync(destination, { recursive: true });
  cpSync(source, destination, { recursive: true });
  logStep(label, `staged ${source} -> ${destination}`);
}

/** The compact data file the entry carries instead of a generated data.js. */
const COMPACT_DATA = 'data.compact.json';
/** The data module the site imports; built at runtime from the compact file. */
const GENERATED_DATA = 'data.js';
/** The years a series covers, newest first, as the generated module lists them. */
const SERIES_YEARS_DESC = [2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015] as const;

/**
 * A double-quoted JS string literal. The one non-ASCII value in the country
 * table, Thailand's "no independence date" dash, is written as \u2014 in the
 * generated module, so the dash is escaped back to that form here; every
 * other string in the table is plain ASCII and passes through unchanged.
 */
function dq(value: string): string {
  return JSON.stringify(value).replace('—', '\\u2014');
}

/** A series value must be a verbatim numeric token, never a computed number. */
function isNumericToken(value: unknown): value is string {
  return typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value);
}

/**
 * Build the site's data module from the compact data file and lay it into
 * the staged app, then drop the compact file from the staged app: the staged
 * entry is the site as the browser runs it, and the compact file is only the
 * build input. The generated module is byte-for-byte the data.js the site
 * shipped with before — same exports, same order, same values, including the
 * verbatim tokens (92.0, 8329.0, 140.0) a number round-trip would have lost.
 * The shape is checked first so a corrupt compact file fails here, loudly,
 * instead of staging a site with wrong or missing figures.
 */
function buildDataJs(root: string, stagedApp: string): void {
  const compactPath = join(root, 'app', COMPACT_DATA);
  let compact: any;
  try {
    compact = JSON.parse(readFileSync(compactPath, 'utf8'));
  } catch (err) {
    fail('data', `cannot read app/${COMPACT_DATA} (${err instanceof Error ? err.message : String(err)})`);
  }
  const years: unknown = compact?.meta?.years;
  if (!Array.isArray(years) || years.length !== 10 || years.some((y) => typeof y !== 'number')) {
    fail('data', `app/${COMPACT_DATA}: meta.years is not 10 years`);
  }
  const countries: unknown = compact?.countries;
  const indicators: unknown = compact?.indicators;
  const series: unknown = compact?.series;
  const bps: unknown = compact?.bps;
  if (!Array.isArray(countries) || countries.length !== 6) {
    fail('data', `app/${COMPACT_DATA}: countries is not 6 rows`);
  }
  if (!Array.isArray(indicators) || indicators.length !== 12) {
    fail('data', `app/${COMPACT_DATA}: indicators is not 12 rows`);
  }
  if (typeof series !== 'object' || series === null || Object.keys(series).length !== 6) {
    fail('data', `app/${COMPACT_DATA}: series is not 6 countries`);
  }
  for (const code of Object.keys(series)) {
    const perCountry = (series as Record<string, unknown>)[code];
    if (typeof perCountry !== 'object' || perCountry === null || Object.keys(perCountry).length !== 12) {
      fail('data', `app/${COMPACT_DATA}: series.${code} is not 12 indicators`);
    }
    for (const key of Object.keys(perCountry)) {
      const values = (perCountry as Record<string, unknown>)[key];
      if (!Array.isArray(values) || values.length !== 10 || !values.every(isNumericToken)) {
        fail('data', `app/${COMPACT_DATA}: series.${code}.${key} is not 10 numeric tokens`);
      }
    }
  }
  if (typeof bps !== 'object' || bps === null || typeof (bps as Record<string, unknown>).source !== 'string') {
    fail('data', `app/${COMPACT_DATA}: bps has no source string`);
  }

  const lines: string[] = [];
  lines.push('// STATARA data: World Bank, World Development Indicators (CC BY 4.0).');
  lines.push('// Retrieved 28 November 2026 from api.worldbank.org (vintage 11 November 2026).');
  lines.push('// Every number below is a verbatim WDI value; nothing is estimated or interpolated.');
  lines.push('// BPS figures on the Indonesia page are cited separately there.');
  lines.push(`export const YEARS = [${(years as number[]).join(',')}];`);
  lines.push('export const COUNTRIES = {');
  for (const row of countries as [string, string, string, string, string, number, string, string][]) {
    const [code, name, capital, language, currency, areaKm2, independence, admin] = row;
    lines.push(
      `  ${code}: { name: ${dq(name)}, capital: ${dq(capital)}, language: ${dq(language)}, ` +
        `currency: ${dq(currency)}, areaKm2: ${areaKm2}, independence: ${dq(independence)}, admin: ${dq(admin)} },`,
    );
  }
  lines.push('};');
  lines.push('export const INDICATORS = [');
  for (const row of indicators as [string, string, string, string][]) {
    const [key, name, desc, code] = row;
    lines.push(`  { key: ${dq(key)}, name: ${dq(name)}, desc: ${dq(desc)}, code: ${dq(code)} },`);
  }
  lines.push('];');
  lines.push('export const SERIES = {');
  const seriesCountries = Object.keys(series as Record<string, unknown>);
  seriesCountries.forEach((code, ci) => {
    lines.push(` "${code}": {`);
    const perCountry = (series as Record<string, Record<string, string[]>>)[code]!;
    const indKeys = Object.keys(perCountry);
    indKeys.forEach((key, ii) => {
      lines.push(`  "${key}": {`);
      perCountry[key]!.forEach((token, vi) => {
        lines.push(`   "${SERIES_YEARS_DESC[vi]}": ${token}${vi < 9 ? ',' : ''}`);
      });
      lines.push(ii < indKeys.length - 1 ? '  },' : '  }');
    });
    lines.push(ci < seriesCountries.length - 1 ? ' },' : ' }');
  });
  lines.push('};');
  lines.push('export const BPS = {');
  const b = bps as Record<string, unknown>;
  lines.push(
    `  povertyPctSep2024: ${b.povertyPctSep2024}, povertyMillionSep2024: ${b.povertyMillionSep2024}, ` +
      `povertyLineRp: ${b.povertyLineRp},`,
  );
  lines.push(`  giniSep2024: ${b.giniSep2024}, giniMar2024: ${b.giniMar2024},`);
  lines.push(`  source: '${b.source as string}',`);
  lines.push('};');
  writeFileSync(join(stagedApp, GENERATED_DATA), lines.join('\n') + '\n');
  rmSync(join(stagedApp, COMPACT_DATA), { force: true });
  logStep('data', `built app/${GENERATED_DATA} from app/${COMPACT_DATA} (6 countries x 12 indicators x 10 years)`);
}

/** The whole hand-in, step by step. Throws on the first problem it finds. */
function handIn(): void {
  const root = repoRoot();
  const out = outputDir();
  logStep('start', `${ENTRYPOINT_VERSION} root=${root} out=${out}`);

  const appDir = join(root, 'app');
  const page = join(appDir, REQUIRED_PAGE);
  if (!existsSync(page) || !statSync(page).isFile()) {
    fail('check', `app/${REQUIRED_PAGE} is missing — the site has no entry page`);
  }
  const shotDir = join(root, 'screenshots');
  const shotCount = countFiles(shotDir);
  if (shotCount === 0) fail('check', 'screenshots/ holds no captures');
  if (shotCount > MAX_SCREENSHOTS) {
    fail('check', `screenshots/ holds ${shotCount} captures, over the ${MAX_SCREENSHOTS} allowed`);
  }
  const compactPath = join(appDir, COMPACT_DATA);
  if (!existsSync(compactPath) || !statSync(compactPath).isFile()) {
    fail('check', `app/${COMPACT_DATA} is missing — the site data has no source to build from`);
  }
  logStep('check', `app/${REQUIRED_PAGE} present; ${shotCount} screenshot(s) to stage`);

  mkdirSync(out, { recursive: true });
  stageTree(appDir, join(out, 'app'), 'app');
  buildDataJs(root, join(out, 'app'));
  stageTree(shotDir, join(out, 'screenshots'), 'screenshots');

  const dossier = buildDossier(out, DOSSIER_CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  logStep('dossier', `wrote dossier.json (${Buffer.byteLength(dossier, 'utf8')} bytes)`);

  const staged = verifyStaged(root, out);
  logStep(
    'verify',
    `staged output complete: ${staged.appFiles} app file(s), ${staged.shotFiles} screenshot(s), ` +
      `dossier.json ${staged.dossierBytes} bytes`,
  );
  logStep('done', `entry staged in ${out}`);
}

try {
  handIn();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
