// Picks puzzles from the Sudoku Exchange Puzzle Bank (public domain) and
// writes them to puzzles/<level>.txt after checking each has exactly one
// solution.
//
// Usage: node tools/build-puzzles.mjs <path-to-bank-folder> [perLevel=1000]
// Bank: https://github.com/grantm/sudoku-exchange-puzzle-bank

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGrid, solve } from '../src/logic/sudoku.js';
import { LEVELS } from '../src/logic/game.js';

const [bankDir, perLevelArg] = process.argv.slice(2);
if (!bankDir) {
  console.error('Usage: node tools/build-puzzles.mjs <bank-folder> [perLevel]');
  process.exit(1);
}
const perLevel = Number(perLevelArg) || 1000;
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'puzzles');

// Small seeded PRNG so the selection is reproducible.
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

for (const level of LEVELS) {
  const lines = readFileSync(join(bankDir, `${level}.txt`), 'utf8').split('\n').filter(Boolean);
  const rand = mulberry32(20261214 + level.length);
  // Partial Fisher-Yates shuffle: only the first picks we need.
  const picked = [];
  const idx = lines.map((_, i) => i);
  for (let k = 0; k < idx.length && picked.length < perLevel; k++) {
    const j = k + Math.floor(rand() * (idx.length - k));
    [idx[k], idx[j]] = [idx[j], idx[k]];
    const [hash, puzzle, rating] = lines[idx[k]].trim().split(/\s+/);
    const { count } = solve(parseGrid(puzzle), 2);
    if (count !== 1) { console.warn(`skip ${hash}: ${count} solutions`); continue; }
    picked.push(`${hash} ${puzzle} ${rating}`);
  }
  picked.sort((a, b) => parseFloat(a.split(' ')[2]) - parseFloat(b.split(' ')[2]));
  writeFileSync(join(outDir, `${level}.txt`), picked.join('\n') + '\n');
  const ratings = picked.map((l) => parseFloat(l.split(' ')[2]));
  console.log(`${level}: ${picked.length} puzzles, rating ${Math.min(...ratings)}-${Math.max(...ratings)}`);
}
