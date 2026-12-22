# blunders

Builds `src/lib/blunder/puzzles.json`, the positions behind `/play/blunder-of-the-day`.

```bash
cd scripts/blunders && npm install      # chess.js + Stockfish, kept out of the site's own install
node fetch.mjs                          # my games -> .cache/games (slow on purpose, see below)
node build.mjs                          # analyze new games, append new puzzles
cd ../.. && npm test                    # checks every puzzle is legal and playable
```

- **Fetching is slow by design.** Chess.com blocks fast crawls. `fetch.mjs` sends one
  request every 45 seconds, remembers ETags, skips finished months it already has, and
  stops at the first refusal. The first run takes a while; later runs need a request or two.
- **What counts as a puzzle:** I was at least even, my move cost 25+ points of winning
  chances, and one move (two at most) was clearly better than everything else. One per game.
- **At least two moves to find.** `extend.mjs` plays the opponent's best reply and looks for
  my next move, up to four in all. It stops where the answer isn't clear: more than two good
  moves, or a runner-up less than 10 points worse. Positions with only one move are left out.
- **The slow work is cached** in `.cache` (scan, check, follow), so later runs only look at
  new games.
- **Published puzzles never move.** New ones are appended, so past days stay the same until
  the list wraps around. `LAUNCH` in `src/lib/blunder/game.ts` is day 0.
