// Ink & Oath — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (index.html plus its ES
// modules, no library and no network). This program hands it in: it copies
// game/ and screenshots/ beside this file into /output and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts, the
// summary the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Play locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's caps: text_max_bytes shapes the dossier text; the screenshot
// caps refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB), and the game caps keep /output inside its own limits.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  console.error(`main.ts: no dossier.json written: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
