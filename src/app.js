// UI: wires the DOM to the game logic and storage.

import * as G from './logic/game.js';
import { PEERS } from './logic/sudoku.js';
import { findHint } from './logic/hints.js';
import { pickPuzzle } from './puzzles.js';
import * as store from './storage.js';
import { WIN_MESSAGES, LEVEL_NAMES } from './config.js';

const $ = (id) => document.getElementById(id);
const boardEl = $('board');
const padEl = $('pad');

let settings = store.loadSettings();
let game = null;
let sel = -1; // selected cell
let notesMode = false;
let locked = 0; // locked digit, 0 = none
let hint = null;
let paused = false;
let lastTick = performance.now();
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
darkQuery.onchange = () => render();

const fmt = (ms) => {
  const s = Math.floor(ms / 1000);
  const mm = String(Math.floor(s / 60) % 60);
  const ss = String(s % 60).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
};

// --- build static DOM -------------------------------------------------------

const cells = Array.from({ length: 81 }, (_, i) => {
  const el = document.createElement('div');
  el.className = 'cell';
  if (i % 9 === 2 || i % 9 === 5) el.classList.add('br');
  if (Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5) el.classList.add('bb');
  el.setAttribute('role', 'gridcell');
  el.onclick = () => tapCell(i);
  boardEl.append(el);
  return el;
});

const padButtons = Array.from({ length: 9 }, (_, k) => {
  const d = k + 1;
  const b = document.createElement('button');
  b.innerHTML = `<b>${d}</b><small></small>`;
  let timer = null;
  let long = false;
  b.onpointerdown = () => {
    long = false;
    timer = setTimeout(() => { long = true; locked = locked === d ? 0 : d; render(); }, 450);
  };
  b.onpointerup = b.onpointerleave = () => clearTimeout(timer);
  b.onclick = () => {
    if (long) return;
    if (locked) locked = d; // switch locked digit
    else if (sel >= 0) input(sel, d);
    render();
  };
  b.oncontextmenu = (e) => e.preventDefault();
  padEl.append(b);
  return b;
});

$('levels').innerHTML = G.LEVELS.map((l) => `<button data-level="${l}">${LEVEL_NAMES[l]}<small></small></button>`).join('');

// --- actions ----------------------------------------------------------------

function act(result) {
  if (!result.changed) return;
  hint = null;
  if (result.completed) win();
  save();
  render();
}

function input(i, d) {
  if (notesMode) return act(G.toggleNote(game, i, d));
  if (game.values[i] === d) return act(G.erase(game, i)); // tap the same digit again to clear
  act(G.placeDigit(game, i, d));
}

function tapCell(i) {
  if (paused || game.completed) return;
  sel = i;
  if (locked) input(i, locked);
  render();
}

function showHint() {
  if (game.completed) return;
  if (hint) { // second tap fills it in
    sel = hint.cell;
    return act(G.revealCell(game, hint.cell));
  }
  hint = findHint(game.values, game.solution);
  if (hint) sel = hint.cell;
  render();
}

async function newGame(level) {
  const p = await pickPuzzle(level);
  game = G.createGame({ puzzle: p.puzzle, id: p.id, level, rating: p.rating });
  settings.level = level;
  store.saveSettings(settings);
  sel = -1; hint = null; locked = 0; notesMode = false;
  resume();
  save();
  render();
}

function win() {
  tick();
  sel = -1; locked = 0;
  const s = store.recordWin(game.level, game.hintsUsed ? null : game.elapsedMs);
  const msg = WIN_MESSAGES[Math.floor(Math.random() * WIN_MESSAGES.length)];
  $('win-text').innerHTML = `${msg}<br><br>Time ${fmt(game.elapsedMs)}${s.isBest ? ' (best yet!)' : ''}` +
    ` · Mistakes ${game.mistakes}${game.hintsUsed ? ` · Hints ${game.hintsUsed}` : ''}` +
    `<br>${LEVEL_NAMES[game.level]} puzzles solved: ${s.solved}`;
  setTimeout(() => $('dlg-win').showModal(), 400);
}

// --- timer, pause, save -----------------------------------------------------

function tick() {
  const now = performance.now();
  // Cap each step so time spent frozen in the background is not counted.
  if (game && !paused && !game.completed) game.elapsedMs += Math.min(now - lastTick, 5000);
  lastTick = now;
  $('timer').textContent = fmt(game ? game.elapsedMs : 0);
}

function pause() {
  if (!game || game.completed || paused) return;
  tick();
  paused = true;
  save();
  render();
  if (!$('dlg-pause').open) $('dlg-pause').showModal();
}

function resume() {
  paused = false;
  lastTick = performance.now();
  render();
}

const save = () => game && store.saveGame(game);

// --- render -----------------------------------------------------------------

function render() {
  if (!game) return;
  const { values, notes, givens } = game;
  const focus = locked || (sel >= 0 ? values[sel] : 0);
  const near = new Set(sel >= 0 && !locked ? [sel, ...PEERS[sel]] : []);
  const unit = new Set(hint?.unit || []);
  const showWrong = settings.mistakeFeedback;

  cells.forEach((el, i) => {
    const v = values[i];
    const same = settings.highlightMatching && focus && v === focus;
    el.className = el.className.replace(/ (sel|near|same|given|wrong|unit)/g, '');
    if (i === sel) el.className += ' sel';
    else if (same) el.className += ' same';
    else if (near.has(i) || unit.has(i)) el.className += ' near';
    if (givens[i]) el.className += ' given';
    else if (showWrong && G.isWrong(game, i)) el.className += ' wrong';
    el.innerHTML = v
      ? v
      : notes[i]
        ? `<div class="notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) =>
          notes[i] & (1 << d) ? `<span${settings.highlightMatching && d === focus ? ' class="hit"' : ''}>${d}</span>` : '<span></span>').join('')}</div>`
        : '';
  });

  const left = G.remainingCounts(game);
  padButtons.forEach((b, k) => {
    const d = k + 1;
    b.querySelector('small').textContent = left[d] || '';
    b.classList.toggle('done', left[d] === 0);
    b.classList.toggle('locked', locked === d);
  });

  boardEl.classList.toggle('paused', paused);
  $('btn-notes').classList.toggle('on', notesMode);
  $('notes-state').textContent = notesMode ? 'on' : 'off';
  $('btn-undo').disabled = !G.canUndo(game);
  $('level').textContent = LEVEL_NAMES[game.level] || '';
  $('mistakes').textContent = showWrong && game.mistakes ? `Mistakes: ${game.mistakes}` : '';
  $('timer').hidden = !settings.showTimer;
  $('hint-text').hidden = !hint;
  $('hint-text').textContent = hint ? `${hint.text} Tap Hint again to fill it in.` : '';
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && darkQuery.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

// --- events -----------------------------------------------------------------

$('btn-undo').onclick = () => { const r = G.undo(game); if (r.changed) sel = r.cells[0]; act(r); };
$('btn-erase').onclick = () => sel >= 0 && act(G.erase(game, sel));
$('btn-notes').onclick = () => { notesMode = !notesMode; render(); };
$('btn-fill').onclick = () => act(G.fillAllNotes(game));
$('btn-hint').onclick = showHint;
$('btn-pause').onclick = pause;
$('btn-new').onclick = () => {
  const stats = store.loadStats();
  document.querySelectorAll('#levels button').forEach((b) => {
    const s = stats[b.dataset.level];
    b.querySelector('small').textContent = s ? `${s.solved} solved${s.bestMs ? ` · best ${fmt(s.bestMs)}` : ''}` : '';
  });
  $('dlg-new').showModal();
};
$('levels').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) { $('dlg-new').close(); newGame(b.dataset.level); }
};
$('btn-win-new').onclick = () => { $('dlg-win').close(); $('btn-new').onclick(); };
$('btn-settings').onclick = () => {
  for (const k of ['mistakeFeedback', 'showTimer', 'highlightMatching']) $(`set-${k}`).checked = settings[k];
  $('set-theme').value = settings.theme;
  $('dlg-settings').showModal();
};
$('dlg-settings').onchange = (e) => {
  const key = e.target.id.replace('set-', '');
  settings[key] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  store.saveSettings(settings);
  render();
};
$('dlg-pause').onclose = resume;
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => b.closest('dialog').close(); });

document.addEventListener('visibilitychange', () => document.hidden && pause());
window.addEventListener('pagehide', save);

document.addEventListener('keydown', (e) => {
  if (!game || paused || document.querySelector('dialog[open]')) return;
  const k = e.key;
  if (k >= '1' && k <= '9' && sel >= 0) input(sel, Number(k));
  else if (['Backspace', 'Delete', '0'].includes(k) && sel >= 0) act(G.erase(game, sel));
  else if (k.startsWith('Arrow')) {
    const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
    const s = Math.max(sel, 0);
    sel = ((Math.floor(s / 9) + dr + 9) % 9) * 9 + ((s % 9) + dc + 9) % 9;
  } else if (k === 'n') notesMode = !notesMode;
  else if (k === 'z' || k === 'u') return $('btn-undo').onclick();
  else return;
  e.preventDefault();
  render();
});

// --- start ------------------------------------------------------------------

setInterval(() => { tick(); }, 1000);
setInterval(save, 10000);

game = store.loadGame();
if (game && !game.completed) render();
else newGame(settings.level);
tick();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js');
}
