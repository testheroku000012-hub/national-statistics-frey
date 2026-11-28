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

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

/** This entrypoint's own version stamp, for the run log only. */
const ENTRYPOINT_VERSION = 'statara-entrypoint/2.0.0';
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
  logStep('check', `app/${REQUIRED_PAGE} present; ${shotCount} screenshot(s) to stage`);

  mkdirSync(out, { recursive: true });
  stageTree(appDir, join(out, 'app'), 'app');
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
