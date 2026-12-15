// Hand-in program (Node 22, stdlib only): copy game/ and screenshots/ to the
// output directory and write dossier.json with make.fun's library, unchanged.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || '/output';
if (!existsSync(out)) mkdirSync(out, { recursive: true });
for (const part of ['game', 'screenshots']) {
  const dest = join(out, part);
  if (!existsSync(dest)) mkdirSync(dest, { recursive: true });
  cpSync(join(here, part), dest, { recursive: true });
}
const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('dossier.json written:', dossier.length, 'bytes');
