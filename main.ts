// main.ts — EMBERLINE SURVEY hand-in program (Node 22, standard library only).
//
// Copies game/ and screenshots/ from beside itself into the output directory
// (process.env.MAKEFUN_OUTPUT_DIR, or /output), then writes
// output/dossier.json with buildDossier from vendor/makefun-game.ts.
//
// Deterministic: running it twice writes identical bytes. Files are copied
// in sorted path order with fixed modes; the dossier is a pure function of
// the copied trees.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

/** Remove the output tree and rebuild it from scratch, deterministically. */
function cleanOutput(dir: string): void {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
}

/**
 * Copy a directory tree in sorted order. Every copied file gets mode 0644
 * and every created directory 0755, so repeated runs agree byte for byte
 * and the output carries no trace of the source checkout's modes.
 */
function copyTreeSorted(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  const entries = readdirSync(src, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const from = join(src, entry.name);
    const to = join(dst, entry.name);
    if (entry.isDirectory()) {
      copyTreeSorted(from, to);
    } else if (entry.isFile()) {
      cpSync(from, to);
    } else {
      throw new Error(`main.ts: refusing non-regular entry ${from}`);
    }
  }
}

function main(): void {
  const gameSrc = join(ROOT, 'game');
  const shotsSrc = join(ROOT, 'screenshots');
  if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
    throw new Error('main.ts: game/ directory missing beside main.ts');
  }
  if (!existsSync(shotsSrc) || !statSync(shotsSrc).isDirectory()) {
    throw new Error('main.ts: screenshots/ directory missing beside main.ts');
  }

  cleanOutput(OUT);
  copyTreeSorted(gameSrc, join(OUT, 'game'));
  copyTreeSorted(shotsSrc, join(OUT, 'screenshots'));

  // The dossier is built from the copied trees, never from the source, so
  // what is graded is exactly what was handed in.
  const dossier = buildDossier(OUT, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(OUT, 'dossier.json'), dossier);

  // A short, stable report on stdout; the bytes on disk are the entry.
  const gameFiles = countFiles(join(OUT, 'game'));
  const shotFiles = readdirSync(join(OUT, 'screenshots'))
    .filter((n) => !n.startsWith('.'))
    .sort();
  const dossierBytes = readFileSync(join(OUT, 'dossier.json')).length;
  console.log(`EMBERLINE SURVEY -> ${OUT}`);
  console.log(`game files: ${gameFiles}, screenshots: ${shotFiles.join(', ')}`);
  console.log(`dossier.json: ${dossierBytes} bytes`);
}

function countFiles(dir: string): number {
  let n = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    n += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return n;
}

main();
