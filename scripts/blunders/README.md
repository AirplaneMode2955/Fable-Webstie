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
- **How long a puzzle runs:** 2 to 4 moves. `solve` in `engine.mjs` keeps going while there is
  one clear move to find. When the opponent has several equally good replies, it picks the one
  that keeps the puzzle going. Positions with only one clear move are skipped.
- **Published puzzles never move.** New ones are appended, so past days stay the same until
  the list wraps around. `LAUNCH` in `src/lib/blunder/game.ts` is day 0.

## Brilliant Moves

`brilliant.mjs` uses the same downloaded games to build `src/lib/brilliant/puzzles.json`, behind
`/play/brilliant-moves`.

```bash
node fetch.mjs && node brilliant.mjs    # prints any new find that "needs an idea"
```

- **What counts as brilliant:** Chess.com doesn't share its "!!" labels, so this matches them by
  feel, checked against ones I remember (45. Qf8 on 2026-12-23, 19. Nxf6+ against Goobmeister02).
  A piece can simply be taken on its square (`sacrifice.mjs`), even if I win it back elsewhere;
  my move is within 5 points of Stockfish's best; and taking the bait backfires. Already winning is fine.
- Moves about as good as mine go in `also`, so a visitor never loses a try for a good move.
- Only finished games. Never run the engine on a daily game in progress (Chess.com fair play).
- **Ideas are written by hand.** For each find, add an entry to `ideas.json`: the `line` to play
  out, three `options` for "why does it work?" (exactly one true), the `answer` (0 to 2) and
  `because`. Use `null` to reject one. Then run `brilliant.mjs` again.
- If the line can end in checkmate, end it there. The builder also plays out any mate in three or less.
- Check every claim against the board. A wrong option that is half true is a broken puzzle.
