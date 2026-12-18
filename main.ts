// Starforge Duels dossier entrypoint (Node 22, no dependencies).
// Copies game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (when set and
// different from this directory), then writes dossier.json built by
// the vendored make.fun game library. Deterministic: repeated runs
// over the same tree produce byte-identical output.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : here;

mkdirSync(outDir, { recursive: true });
if (resolve(here) !== outDir) {
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), {
    recursive: true,
  });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`dossier.json written: ${dossier.length} bytes`);
