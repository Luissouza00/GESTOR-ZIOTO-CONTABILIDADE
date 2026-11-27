import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = resolve(here, '..', '..');
const scratchCerebro = 'C:/Users/luisf/.gemini/antigravity/brain/c324eb98-f924-418e-a5a0-78d6ac93cae8/scratch/cerebro_src/CEREBRO';

const candidateNodeModules = [
  process.env.CEREBRO_NODE_MODULES,
  join(projectRoot, 'cerebro_runtime', 'node_modules'),
  join(scratchCerebro, 'node_modules'),
  join(projectRoot, 'node_modules')
].filter(Boolean);

const activeNodeModules = candidateNodeModules.find(dir => existsSync(join(dir, 'cheerio'))) || candidateNodeModules[0];
const req = createRequire(join(activeNodeModules, '_resolver.cjs'));

export const cheerio = req('cheerio');
export const fflate = req('fflate');

export async function loadPdfJs() {
  const pdfEntry = join(activeNodeModules, 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs');
  const mod = await import(pathToFileURL(pdfEntry).href);
  return {
    getDocument: mod.getDocument,
    cMapUrl: join(activeNodeModules, 'pdfjs-dist', 'cmaps') + '/',
    standardFontDataUrl: join(activeNodeModules, 'pdfjs-dist', 'standard_fonts') + '/'
  };
}

export function resolveCerebroDataDir() {
  const candidates = [
    process.env.CEREBRO_DATA_DIR,
    join(projectRoot, 'cerebro_runtime', 'base_legislacao'),
    join(scratchCerebro, 'base_legislacao'),
    join(projectRoot, 'cerebro', 'base_legislacao')
  ].filter(Boolean);
  return candidates.find(dir => existsSync(join(dir, 'indice-legal.sqlite'))) || candidates[2] || candidates[3];
}
