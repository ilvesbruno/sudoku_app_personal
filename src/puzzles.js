// Loads bundled puzzles (from the Sudoku Exchange Puzzle Bank) and picks one
// the player has not seen yet.

import { loadPlayed, savePlayed } from './storage.js';

const cache = new Map();

async function loadLevel(level) {
  if (cache.has(level)) return cache.get(level);
  const res = await fetch(`puzzles/${level}.txt`);
  if (!res.ok) throw new Error(`Could not load ${level} puzzles`);
  const list = (await res.text())
    .trim()
    .split('\n')
    .map((line) => {
      const [id, puzzle, rating] = line.trim().split(/\s+/);
      return { id, puzzle, rating: Number(rating), level };
    });
  cache.set(level, list);
  return list;
}

/** Pick a random puzzle of this level that has not been played yet. */
export async function pickPuzzle(level) {
  const list = await loadLevel(level);
  const played = loadPlayed();
  const seen = new Set(played[level] || []);
  let pool = list.filter((p) => !seen.has(p.id));
  if (!pool.length) {
    // Played them all: start the cycle again.
    played[level] = [];
    pool = list;
  }
  const choice = pool[Math.floor(Math.random() * pool.length)];
  played[level] = [...(played[level] || []), choice.id];
  savePlayed(played);
  return choice;
}
