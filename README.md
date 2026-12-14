# Sudoku

A small, offline-capable sudoku web app made for iPhone. Plain HTML, CSS and
JavaScript modules: no framework and no build step.

## Run it

```sh
npm run serve      # serves this folder at http://localhost:8080
npm test           # logic tests (Node 20+)
```

Opening `index.html` straight from disk will not work, because browsers block
module and puzzle loading from `file://`. Any static web server works.


## Layout

| Path | What it is |
|---|---|
| `src/logic/` | Pure game logic, no DOM: solver, moves, notes, undo, hints |
| `src/app.js` | The interface |
| `src/storage.js` | Saved game, settings and stats (localStorage) |
| `src/puzzles.js` | Loads bundled puzzles and picks an unplayed one |
| `src/config.js` | Win messages and level names: personal touches go here |
| `styles.css` | Colours at the top; change `--accent` to any favourite colour |
| `puzzles/` | 1,000 puzzles per level from the Sudoku Exchange Puzzle Bank |
| `tools/build-puzzles.mjs` | Re-picks puzzles from the bank and checks each is unique |
| `tests/` | Node tests for the logic and every bundled puzzle |

Levels use the bank's ratings, which come from the solving techniques a
puzzle needs, not from how many cells are blank.
