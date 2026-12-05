// Starlight Salvage — the entry program (Node 22, standard library only).
// It hands the game in: it copies game/ and screenshots/ from beside this file
// to /output and writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files in all).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** A plain-language list of what is wrong, for a quick local check. */
function localProblems() {
  const found = [];
  const gameDir = join(out, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) found.push('game/index.html is missing');
  let entries = 0;
  let bytes = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) bytes += lstatSync(path).size;
      else found.push(`game/${path} is not a plain file`);
    }
  };
  try {
    walk(gameDir);
  } catch {
    found.push('game/ cannot be read');
  }
  if (entries > caps.game_max_files) found.push(`game/ has ${entries} entries (max ${caps.game_max_files})`);
  if (bytes > caps.game_max_bytes) found.push(`game/ is ${bytes} bytes (max ${caps.game_max_bytes})`);
  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length < 3 || shots.length > 4) found.push(`screenshots/ has ${shots.length} images (need 3 or 4)`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > caps.screenshots.max_bytes) found.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots.max_bytes})`);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`screenshots/${name}: bad name`);
    }
  }
  return found;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems = localProblems();
  console.error('main.ts: no dossier.json written: buildDossier refuses this entry.');
  for (const line of problems) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at: ${err.message})`);
  process.exitCode = 1;
}
