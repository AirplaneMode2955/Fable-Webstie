# blunders

Builds `src/lib/blunder/puzzles.json`, the positions behind `/play/blunder-of-the-day`.

```bash
cd scripts/blunders && npm install      # chess.js + Stockfish, kept out of the site's own install
node fetch.mjs                          # my games -> .cache/games (slow on purpose, see below)
node build.mjs                          # analyze new games, append new puzzles
cd ../.. && npm test                    # checks every puzzle is legal and playable
```

A scheduled Claude task does this on the 2nd of every month with `node fetch.mjs 45 2` (the
newest two months only) and opens a pull request when there are new puzzles.

- **Fetching is slow by design.** Chess.com blocks fast crawls. `fetch.mjs` sends one
  request every 45 seconds, remembers ETags, skips finished months it already has, and
  stops at the first refusal. The first run takes a while; later runs need a request or two.
- **What counts as a puzzle:** I was at least even, my move cost 25+ points of winning
  chances, and one move (two at most) was clearly better than everything else. One per game.
- **How long a puzzle runs:** 2 to 4 moves. `solve` in `engine.mjs` keeps going while there is
  one clear move to find. When the opponent has several equally good replies, it picks the one
  that keeps the puzzle going. Positions with only one clear move are skipped.
- **Published puzzles never move.** New ones are appended, so past days stay the same until
  the list wraps around. `LAUNCH` in `src/lib/blunder/game.ts` is day 0.
