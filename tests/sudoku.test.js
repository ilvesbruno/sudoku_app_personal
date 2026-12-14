import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PEERS, parseGrid, solve, solveUnique, candidatesMask, digitsOfMask, findConflicts } from '../src/logic/sudoku.js';
import { LEVELS } from '../src/logic/game.js';

const PUZZLE = '050703060007000800000816000000030000005000100730040086906000204840572093000409000';

test('every cell has 20 peers', () => {
  for (const p of PEERS) assert.equal(p.length, 20);
});

test('solver finds a unique, valid solution', () => {
  const sol = solveUnique(parseGrid(PUZZLE));
  assert.equal(sol.length, 81);
  assert.equal(findConflicts(sol).size, 0);
  parseGrid(PUZZLE).forEach((d, i) => { if (d) assert.equal(sol[i], d); });
});

test('solver detects several solutions and no solution', () => {
  assert.equal(solve(new Array(81).fill(0), 2).count, 2);
  const broken = parseGrid(PUZZLE); broken[0] = 5; // 5 already in row 1
  assert.equal(solve(broken, 2).count, 0);
});

test('candidates exclude digits seen by peers', () => {
  const g = parseGrid(PUZZLE);
  const c = digitsOfMask(candidatesMask(g, 0));
  for (const d of [5, 7, 3, 6, 8, 9]) assert.ok(!c.includes(d));
});

test('parseGrid rejects bad input', () => {
  assert.throws(() => parseGrid('123'));
});

for (const level of LEVELS) {
  test(`every bundled ${level} puzzle has exactly one solution`, () => {
    const lines = readFileSync(new URL(`../puzzles/${level}.txt`, import.meta.url), 'utf8').trim().split('\n');
    assert.ok(lines.length >= 100);
    for (const line of lines) {
      const [id, puzzle] = line.split(' ');
      assert.equal(solve(parseGrid(puzzle), 2).count, 1, id);
    }
  });
}
