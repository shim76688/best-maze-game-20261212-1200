// main.ts — hands Tideglass Chart in.
//
// Running this file copies the static game and its screenshots into the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR anywhere
// else) and writes dossier.json there using the kit's buildDossier, so the
// judge reads exactly the sources and images that ship in this repo.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The same limits the gate enforces, so a clean local run means the entry
// is inside every cap before it is ever submitted.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) throw new Error('missing ' + name + '/ next to main.ts');
  cpSync(from, join(outDir, name), { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

const dossier = buildDossier(outDir, caps);
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(
  'Tideglass Chart handed in: game/ + screenshots/ copied to ' + outDir +
  ', dossier.json written (' + dossier.length + ' bytes).',
);
