// Emberfall Vale — hand-in program for the make.fun open-world bounty.
//
// The game itself is the plain static site in game/ beside this file
// (game/index.html plus its ES modules, no build step and no network).
// Running `node main.ts` copies game/ and screenshots/ into the output
// directory and writes dossier.json there with the vendored make.fun
// library, which is the summary the judge reads.
//
// Locally, point MAKEFUN_OUTPUT_DIR at a scratch folder instead of /output:
//   mkdir -p /tmp/ow-out && MAKEFUN_OUTPUT_DIR=/tmp/ow-out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps handed down by the bounty: they bound the dossier text, the number
// and size of screenshots, and the size of the game tree itself.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(name: string): void {
  const from = join(here, name);
  const to = join(outDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

// Count files and bytes under a directory, for the run summary and for a
// preflight check that the screenshots the dossier needs are really there.
function treeStats(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  if (!existsSync(dir)) return { files, bytes };
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      const inner = treeStats(path);
      files += inner.files;
      bytes += inner.bytes;
    } else if (entry.isFile()) {
      files += 1;
      bytes += statSync(path).size;
    }
  }
  return { files, bytes };
}

const shotStats = treeStats(join(here, 'screenshots'));
if (shotStats.files === 0) {
  console.error('Emberfall Vale: screenshots/ is empty — the dossier needs 3-4 screenshots of the running game.');
  process.exitCode = 1;
} else {
  mkdirSync(outDir, { recursive: true });
  copyEntryTree('game');
  copyEntryTree('screenshots');

  try {
    const dossier = buildDossier(outDir, caps);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
    const gameStats = treeStats(join(outDir, 'game'));
    console.log(
      `Emberfall Vale: ${gameStats.files} game files (${gameStats.bytes} bytes), ` +
      `${shotStats.files} screenshots (${shotStats.bytes} bytes) and dossier.json written to ${outDir}`,
    );
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`Emberfall Vale: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
