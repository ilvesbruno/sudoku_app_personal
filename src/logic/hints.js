// Hints that explain the logic. Looks for the simplest technique that
// places a digit right now, and describes it in plain words.

import { BOXES, CELLS, COLS, ROWS, candidatesMask, colOf, digitsOfMask, rowOf } from './sudoku.js';

const cellName = (i) => `row ${rowOf(i) + 1}, column ${colOf(i) + 1}`;

const UNITS = [
  ...ROWS.map((cells, n) => ({ cells, label: `row ${n + 1}`, kind: 'row' })),
  ...COLS.map((cells, n) => ({ cells, label: `column ${n + 1}`, kind: 'column' })),
  ...BOXES.map((cells, n) => ({ cells, label: `box ${n + 1}`, kind: 'box' })),
];

/**
 * Find a hint for the current grid.
 * Wrong digits are reported first, since logic built on them misleads.
 * @returns {{ type: string, cell: number, digit: number, unit?: number[], text: string } | null}
 */
export function findHint(values, solution) {
  for (let i = 0; i < CELLS; i++) {
    if (values[i] && values[i] !== solution[i]) {
      return {
        type: 'mistake',
        cell: i,
        digit: values[i],
        text: `The ${values[i]} at ${cellName(i)} is not right.`,
      };
    }
  }

  // Hidden single: a digit has only one possible cell in a row, column or box.
  // Checked first because people usually spot these by scanning.
  for (const unit of UNITS) {
    for (let d = 1; d <= 9; d++) {
      if (unit.cells.some((i) => values[i] === d)) continue;
      const spots = unit.cells.filter((i) => candidatesMask(values, i) & (1 << d));
      if (spots.length === 1) {
        return {
          type: 'hidden-single',
          cell: spots[0],
          digit: d,
          unit: unit.cells,
          text: `In ${unit.label}, ${d} can only go in one place: ${cellName(spots[0])}. Every other empty cell in this ${unit.kind} already sees a ${d}.`,
        };
      }
    }
  }

  // Naked single: a cell with only one digit left.
  for (let i = 0; i < CELLS; i++) {
    if (values[i]) continue;
    const digits = digitsOfMask(candidatesMask(values, i));
    if (digits.length === 1) {
      return {
        type: 'naked-single',
        cell: i,
        digit: digits[0],
        text: `${cellName(i)} can only be ${digits[0]}. Its row, column and box already contain every other digit.`,
      };
    }
  }

  // Nothing simple: point at the emptiest cell and give its answer.
  let best = -1;
  let fewest = 10;
  for (let i = 0; i < CELLS; i++) {
    if (values[i]) continue;
    const n = digitsOfMask(candidatesMask(values, i)).length;
    if (n < fewest) { fewest = n; best = i; }
  }
  if (best === -1) return null;
  return {
    type: 'reveal',
    cell: best,
    digit: solution[best],
    text: `No single is visible right now, so this needs a harder technique. ${cellName(best)} is ${solution[best]}.`,
  };
}
