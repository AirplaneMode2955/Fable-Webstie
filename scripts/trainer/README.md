# trainer

Builds the puzzles behind `/chess/train` (unlisted). A session is one lesson, then 8 puzzles.

```bash
cd scripts/blunders && npm install && cd ../..   # Stockfish and chess.js live there
node scripts/blunders/fetch.mjs                  # my games
node scripts/trainer/games.mjs                   # my mistakes -> src/lib/trainer/mine.json
node scripts/trainer/lichess.mjs                 # Lichess puzzles -> src/lib/trainer/lichess.json
node scripts/trainer/mates.mjs mine              # mates in one I missed -> mates-mine.json
node scripts/trainer/mates.mjs lichess           # Lichess mates by pattern -> mates-lichess.json
npm test
```

- `games.mjs` caches its first pass per game, so later runs only look at new ones. Finished games since 2024 only.
- `clear` means one reply punishes my move better than the rest. Those become "how do they punish it?" puzzles.
- Lichess puzzles are CC0. 14 per lesson for every 100 rating points from 900 to 1900.
- Lesson examples are picked by hand in `src/lib/trainer/examples.ts`. Check a new one on the board.
- Progress is saved in the browser under `chess-train:v1` (daily) and `chess-mates:v1` (mating patterns), so each device keeps its own.
- Mating patterns: `src/lib/trainer/patterns.ts` names the pattern on the final board, and both sources are sorted
  by it, not by Lichess's own tags. Lessons and their two boards are in `src/lib/trainer/mates.ts`.
- Every mate puzzle ends with exactly one checkmate on the board, so the pattern named afterward is always the one played.
