// Pure sudoku board helpers and solver. No DOM, no storage.
// A grid is an array of 81 numbers, 0 meaning empty, read row by row.

export const SIZE = 9;
export const CELLS = 81;
export const ALL_DIGITS_MASK = 0b1111111110; // bits 1..9

export const rowOf = (i) => Math.floor(i / 9);
export const colOf = (i) => i % 9;
export const boxOf = (i) => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);

/** Cell indexes of each unit (9 rows, 9 columns, 9 boxes). */
export const ROWS = Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => r * 9 + c));
export const COLS = Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => r * 9 + c));
export const BOXES = Array.from({ length: 9 }, (_, b) => {
  const r0 = Math.floor(b / 3) * 3;
  const c0 = (b % 3) * 3;
  const cells = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cells.push((r0 + r) * 9 + c0 + c);
  return cells;
});

/** PEERS[i] = the 20 cells that share a row, column or box with cell i. */
export const PEERS = Array.from({ length: CELLS }, (_, i) => {
  const set = new Set([...ROWS[rowOf(i)], ...COLS[colOf(i)], ...BOXES[boxOf(i)]]);
  set.delete(i);
  return [...set];
});

export function parseGrid(str) {
  const s = String(str).trim().replace(/[.]/g, '0');
  if (!/^[0-9]{81}$/.test(s)) throw new Error('A grid needs exactly 81 digits');
  return Array.from(s, Number);
}

export const gridToString = (grid) => grid.join('');

export const bitCount = (mask) => {
  let n = 0;
  for (let m = mask; m; m &= m - 1) n++;
  return n;
};

export const digitsOfMask = (mask) => {
  const out = [];
  for (let d = 1; d <= 9; d++) if (mask & (1 << d)) out.push(d);
  return out;
};

/** Bitmask of digits that could go in cell i without clashing with a peer. */
export function candidatesMask(grid, i) {
  if (grid[i]) return 0;
  let used = 0;
  for (const p of PEERS[i]) used |= 1 << grid[p];
  return ALL_DIGITS_MASK & ~used;
}

/** Cells whose value clashes with a peer of the same value. */
export function findConflicts(grid) {
  const bad = new Set();
  for (let i = 0; i < CELLS; i++) {
    if (!grid[i]) continue;
    for (const p of PEERS[i]) if (grid[p] === grid[i]) bad.add(i);
  }
  return bad;
}

/**
 * Backtracking solver with bitmasks and "fewest candidates first".
 * Stops after `limit` solutions. Returns { count, solution } where
 * solution is the first solution found (or null).
 */
export function solve(input, limit = 2) {
  const grid = input.slice();
  const rows = new Array(9).fill(0);
  const cols = new Array(9).fill(0);
  const boxes = new Array(9).fill(0);
  for (let i = 0; i < CELLS; i++) {
    const d = grid[i];
    if (!d) continue;
    const bit = 1 << d;
    const r = rowOf(i), c = colOf(i), b = boxOf(i);
    if ((rows[r] | cols[c] | boxes[b]) & bit) return { count: 0, solution: null };
    rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
  }

  let count = 0;
  let first = null;

  const search = () => {
    let best = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let i = 0; i < CELLS; i++) {
      if (grid[i]) continue;
      const mask = ALL_DIGITS_MASK & ~(rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)]);
      const n = bitCount(mask);
      if (n < bestCount) {
        best = i; bestMask = mask; bestCount = n;
        if (n <= 1) break;
      }
    }
    if (best === -1) {
      count++;
      if (!first) first = grid.slice();
      return count >= limit;
    }
    if (bestCount === 0) return false;
    const r = rowOf(best), c = colOf(best), b = boxOf(best);
    for (let d = 1; d <= 9; d++) {
      const bit = 1 << d;
      if (!(bestMask & bit)) continue;
      grid[best] = d;
      rows[r] |= bit; cols[c] |= bit; boxes[b] |= bit;
      const stop = search();
      rows[r] &= ~bit; cols[c] &= ~bit; boxes[b] &= ~bit;
      grid[best] = 0;
      if (stop) return true;
    }
    return false;
  };

  search();
  return { count, solution: first };
}

/** Returns the unique solution, or throws if the puzzle has none or several. */
export function solveUnique(grid) {
  const { count, solution } = solve(grid, 2);
  if (count === 0) throw new Error('Puzzle has no solution');
  if (count > 1) throw new Error('Puzzle has more than one solution');
  return solution;
}
