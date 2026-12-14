import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, placeDigit, toggleNote, erase, undo, fillAllNotes, remainingCounts, hasNote, revealCell, canUndo } from '../src/logic/game.js';
import { findHint } from '../src/logic/hints.js';
import { PEERS } from '../src/logic/sudoku.js';

const PUZZLE = '050703060007000800000816000000030000005000100730040086906000204840572093000409000';
const fresh = () => createGame({ puzzle: PUZZLE, level: 'easy' });
const firstEmpty = (g) => g.values.findIndex((v) => v === 0);

test('givens cannot be changed', () => {
  const g = fresh();
  assert.equal(placeDigit(g, 1, 9).changed, false);
  assert.equal(erase(g, 1).changed, false);
  assert.equal(g.values[1], 5);
});

test('placing a digit clears it from notes in its row, column and box', () => {
  const g = fresh();
  const i = firstEmpty(g);
  const d = g.solution[i];
  const peersEmpty = PEERS[i].filter((p) => !g.values[p]);
  for (const p of peersEmpty) toggleNote(g, p, d);
  toggleNote(g, i, 1);
  placeDigit(g, i, d);
  for (const p of peersEmpty) assert.equal(hasNote(g, p, d), false);
  assert.equal(g.notes[i], 0);
});

test('undo restores the value and the cleared notes in one step', () => {
  const g = fresh();
  const i = firstEmpty(g);
  const d = g.solution[i];
  const p = PEERS[i].find((x) => !g.values[x]);
  toggleNote(g, p, d);
  placeDigit(g, i, d);
  undo(g);
  assert.equal(g.values[i], 0);
  assert.equal(hasNote(g, p, d), true);
  undo(g);
  assert.equal(hasNote(g, p, d), false);
  assert.equal(canUndo(g), false);
});

test('wrong digits count as mistakes', () => {
  const g = fresh();
  const i = firstEmpty(g);
  const wrong = (g.solution[i] % 9) + 1;
  assert.equal(placeDigit(g, i, wrong).mistake, true);
  assert.equal(g.mistakes, 1);
  erase(g, i);
  assert.equal(g.values[i], 0);
});

test('notes cannot go in filled cells', () => {
  const g = fresh();
  assert.equal(toggleNote(g, 1, 3).changed, false);
});

test('remaining counts track correct placements', () => {
  const g = fresh();
  const before = remainingCounts(g);
  const i = firstEmpty(g);
  placeDigit(g, i, g.solution[i]);
  assert.equal(remainingCounts(g)[g.solution[i]], before[g.solution[i]] - 1);
});

test('fill all notes is one undo step and never contradicts the solution', () => {
  const g = fresh();
  fillAllNotes(g);
  g.values.forEach((v, i) => { if (!v) assert.ok(hasNote(g, i, g.solution[i])); });
  undo(g);
  assert.ok(g.notes.every((n) => n === 0));
});

test('solving with hints completes the game', () => {
  const g = fresh();
  let guard = 0;
  while (!g.completed && guard++ < 100) {
    const h = findHint(g.values, g.solution);
    assert.ok(h);
    assert.equal(h.digit, g.solution[h.cell]);
    revealCell(g, h.cell);
  }
  assert.equal(g.completed, true);
  assert.equal(findHint(g.values, g.solution), null);
  assert.equal(placeDigit(g, 0, 1).changed, false);
});

test('hint points out a wrong digit first', () => {
  const g = fresh();
  const i = firstEmpty(g);
  placeDigit(g, i, (g.solution[i] % 9) + 1);
  assert.equal(findHint(g.values, g.solution).type, 'mistake');
});

test('state survives a JSON round trip', () => {
  const g = fresh();
  placeDigit(g, firstEmpty(g), 4);
  const copy = JSON.parse(JSON.stringify(g));
  assert.deepEqual(copy, g);
  undo(copy);
  assert.equal(copy.values[firstEmpty(g)], 0);
});
