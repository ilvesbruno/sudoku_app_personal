// Game state and moves. Pure data in, pure data out (state is a plain,
// JSON-serialisable object so it can be autosaved as is).

import { CELLS, PEERS, candidatesMask, findConflicts, parseGrid, solveUnique } from './sudoku.js';

export const LEVELS = ['easy', 'medium', 'hard', 'diabolical'];
const UNDO_LIMIT = 500;

/**
 * Create a new game.
 * @param {{ puzzle: string, id?: string, level?: string, rating?: number, solution?: string }} p
 */
export function createGame({ puzzle, id = null, level = null, rating = null, solution = null }) {
  const givens = parseGrid(puzzle);
  const sol = solution ? parseGrid(solution) : solveUnique(givens);
  return {
    version: 1,
    id,
    level,
    rating,
    givens,
    solution: sol,
    values: givens.slice(),
    notes: new Array(CELLS).fill(0), // bitmask per cell, bit d = note d
    history: [],
    mistakes: 0,
    hintsUsed: 0,
    elapsedMs: 0,
    completed: false,
  };
}

export const isGiven = (g, i) => g.givens[i] !== 0;
export const hasNote = (g, i, d) => (g.notes[i] & (1 << d)) !== 0;
export const isWrong = (g, i) => g.values[i] !== 0 && g.values[i] !== g.solution[i];

// --- internal helpers -------------------------------------------------------

function snapshot(g, cells) {
  return cells.map((i) => ({ i, v: g.values[i], n: g.notes[i] }));
}

function pushHistory(g, changes) {
  // Only keep entries that actually changed something.
  const real = changes.filter((c) => c.v !== g.values[c.i] || c.n !== g.notes[c.i]);
  if (!real.length) return false;
  g.history.push(real);
  if (g.history.length > UNDO_LIMIT) g.history.shift();
  return true;
}

function checkComplete(g) {
  g.completed = g.values.every((v, i) => v === g.solution[i]);
  return g.completed;
}

// --- moves ------------------------------------------------------------------
// Each move mutates `g` and returns a small result object the UI can react to.

/** Place a digit in a cell. Clears notes in the cell and removes the digit from peer notes. */
export function placeDigit(g, i, d) {
  if (g.completed || isGiven(g, i)) return { changed: false };
  if (g.values[i] === d) return { changed: false };
  const affected = [i, ...PEERS[i].filter((p) => hasNote(g, p, d))];
  const before = snapshot(g, affected);
  g.values[i] = d;
  g.notes[i] = 0;
  for (const p of affected) if (p !== i) g.notes[p] &= ~(1 << d);
  pushHistory(g, before);
  const mistake = d !== g.solution[i];
  if (mistake) g.mistakes++;
  return { changed: true, mistake, completed: checkComplete(g) };
}

/** Toggle a pencil note. Does nothing on a filled cell. */
export function toggleNote(g, i, d) {
  if (g.completed || g.values[i] !== 0) return { changed: false };
  const before = snapshot(g, [i]);
  g.notes[i] ^= 1 << d;
  pushHistory(g, before);
  return { changed: true };
}

/** Clear the value and notes of a non-given cell. */
export function erase(g, i) {
  if (g.completed || isGiven(g, i)) return { changed: false };
  const before = snapshot(g, [i]);
  g.values[i] = 0;
  g.notes[i] = 0;
  return { changed: pushHistory(g, before) };
}

/** Undo the last move. */
export function undo(g) {
  if (g.completed) return { changed: false };
  const last = g.history.pop();
  if (!last) return { changed: false };
  for (const { i, v, n } of last) {
    g.values[i] = v;
    g.notes[i] = n;
  }
  return { changed: true, cells: last.map((c) => c.i) };
}

/**
 * Fill every empty cell with all candidates that do not clash with placed
 * digits. Counts as one undo step.
 */
export function fillAllNotes(g) {
  if (g.completed) return { changed: false };
  const empties = [];
  for (let i = 0; i < CELLS; i++) if (!g.values[i]) empties.push(i);
  const before = snapshot(g, empties);
  for (const i of empties) g.notes[i] = candidatesMask(g.values, i);
  return { changed: pushHistory(g, before) };
}

/** Write the correct digit into a cell (used by hints). */
export function revealCell(g, i) {
  if (g.completed || isGiven(g, i)) return { changed: false };
  const res = placeDigit(g, i, g.solution[i]);
  if (res.changed) g.hintsUsed++;
  return res;
}

// --- queries ----------------------------------------------------------------

/** How many more of each digit still need placing (index 1..9), counting only correct ones. */
export function remainingCounts(g) {
  const left = new Array(10).fill(9);
  left[0] = 0;
  for (let i = 0; i < CELLS; i++) {
    const v = g.values[i];
    if (v && v === g.solution[i]) left[v]--;
  }
  return left;
}

/** Cells that clash with a peer holding the same digit (rule breaks, not solution checks). */
export const conflicts = (g) => findConflicts(g.values);

export const canUndo = (g) => g.history.length > 0 && !g.completed;
