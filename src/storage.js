// Local storage for the saved game, settings and stats.
// Kept in one small module so a native wrapper (e.g. Capacitor Preferences)
// can replace it later without touching the game logic or UI.

const PREFIX = 'sudoku.v1.';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked (private mode). The game still works, it just won't resume.
  }
}

export const DEFAULT_SETTINGS = {
  mistakeFeedback: true,
  showTimer: true,
  highlightMatching: true,
  theme: 'auto', // 'auto' | 'light' | 'dark'
  level: 'easy',
};

export const loadSettings = () => ({ ...DEFAULT_SETTINGS, ...read('settings', {}) });
export const saveSettings = (s) => write('settings', s);

export const loadGame = () => read('game', null);
export const saveGame = (g) => write('game', g);

export const loadPlayed = () => read('played', {});
export const savePlayed = (p) => write('played', p);

export const loadStats = () => read('stats', {});

/** Record a solved puzzle. Pass ms = null to skip the best-time check (e.g. hints used). */
export function recordWin(level, ms) {
  const stats = loadStats();
  const s = stats[level] || { solved: 0, bestMs: null };
  const isBest = ms != null && (s.bestMs == null || ms < s.bestMs);
  stats[level] = { solved: s.solved + 1, bestMs: isBest ? ms : s.bestMs };
  write('stats', stats);
  return { ...stats[level], isBest };
}
