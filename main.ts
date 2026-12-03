// Frost GP's hand-in program: it assembles the entry the grader reads. The game
// itself is plain static files under game/ and the screenshots under screenshots/;
// this program copies both beside the dossier it writes with the kit's vendored
// library, so the output directory holds exactly what the gate checks.
//
// Local run (the grader runs it with /output as the target):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Run it twice: both runs must write the same bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const REPO = fileURLToPath(new URL('.', import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: the dossier text stays under 160 KiB, at most four
// screenshots of 256 KiB, and game/ stays within its file and byte budget.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function assemble() {
  mkdirSync(OUT, { recursive: true });
  cpSync(join(REPO, 'game'), join(OUT, 'game'), { recursive: true });
  mkdirSync(join(OUT, 'screenshots'), { recursive: true });
  if (existsSync(join(REPO, 'screenshots'))) {
    cpSync(join(REPO, 'screenshots'), join(OUT, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(OUT, 'dossier.json'), buildDossier(OUT, CAPS));
}

try {
  assemble();
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written: buildDossier refuses this entry:');
    for (const line of refusals(OUT)) console.error(`  ${line}`);
    console.error(`(buildDossier stopped at the first it met: ${err.message})`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

/**
 * Every refusal the entry would meet, one line each, found by walking the assembled
 * output the way the dossier library walks it. Only for local debugging: the
 * grader reports the first refusal itself.
 */
function refusals(dir) {
  const found = [];
  const shotNames = readShotNames(join(dir, 'screenshots'), found);
  for (const name of shotNames) {
    const bytes = statSync(join(dir, 'screenshots', name)).size;
    if (bytes > CAPS.screenshots.max_bytes) {
      found.push(`dossier cap: screenshots/${name} is ${bytes} bytes (max ${CAPS.screenshots.max_bytes})`);
    }
  }
  if (!existsSync(join(dir, 'game', 'index.html'))) {
    found.push('dossier: game/index.html is missing (the page a browser opens)');
  }
  return found;
}

function readShotNames(shotsDir, found) {
  let names = [];
  try {
    names = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  } catch {
    found.push('dossier: screenshots/ is missing or cannot be read');
    return names;
  }
  if (names.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > CAPS.screenshots.max) {
    found.push(`dossier cap: screenshots/ has ${names.length} files (max ${CAPS.screenshots.max})`);
  }
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
  }
  return names;
}
