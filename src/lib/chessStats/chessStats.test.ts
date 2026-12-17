import { describe, expect, it } from 'vitest';
import {
  moveCount,
  openingFamily,
  openingName,
  outcomeOf,
  slimGame,
  slimGames,
  type Game,
  type RawGame,
} from './parse';
import {
  byColor,
  byRatingGap,
  byTimeOfDay,
  byWeekday,
  endings,
  filterGames,
  monthly,
  openings,
  ratingSeries,
  record,
  rivals,
  scorePct,
  streaks,
  bestWin,
  dailyCounts,
  monthlyActivity,
  weekHourGrid,
} from './stats';

const raw = (over: Partial<RawGame> = {}): RawGame => ({
  url: 'https://www.chess.com/game/live/1',
  end_time: 1_700_000_000,
  time_class: 'rapid',
  rated: true,
  rules: 'chess',
  eco: 'https://www.chess.com/openings/Sicilian-Defense-Alapin-Variation-2...d5',
  pgn: '[Event "Live"]\n[Result "1-0"]\n\n1. e4 {[%clk 0:09:58]} 1... c5 2. c3 d5 3. exd5 Qxd5 1-0',
  white: { username: 'EldrickLover', rating: 900, result: 'win' },
  black: { username: 'someone', rating: 950, result: 'resigned' },
  accuracies: { white: 81.2, black: 60.1 },
  ...over,
});

let seq = 0;
const game = (over: Partial<Game> = {}): Game => ({
  url: `u${seq++}`,
  end: 1_700_000_000,
  tc: 'rapid',
  rated: true,
  color: 'white',
  result: 'win',
  how: 'resigned',
  myRating: 900,
  oppRating: 900,
  opp: 'someone',
  opening: 'Italian Game',
  family: 'Italian Game',
  moves: 30,
  ...over,
});

describe('parse', () => {
  it('maps result codes to outcomes', () => {
    expect(outcomeOf('win')).toBe('win');
    expect(outcomeOf('repetition')).toBe('draw');
    expect(outcomeOf('timevsinsufficient')).toBe('draw');
    expect(outcomeOf('checkmated')).toBe('loss');
    expect(outcomeOf('timeout')).toBe('loss');
  });

  it('reads opening names and families from the eco URL', () => {
    expect(openingName(raw().eco)).toBe('Sicilian Defense Alapin Variation');
    expect(openingName('https://www.chess.com/openings/Queens-Pawn-Opening-Accelerated-London-System-2...e6')).toBe(
      "Queen's Pawn Opening Accelerated London System",
    );
    expect(openingName(undefined)).toBe('');
    expect(openingFamily('Ruy Lopez Opening Morphy Defense')).toBe('Ruy Lopez Opening');
    expect(openingFamily("Queen's Pawn Opening Accelerated London System")).toBe("Queen's Pawn Opening");
    expect(openingFamily('Caro Kann Defense Advance Variation')).toBe('Caro Kann Defense');
    expect(openingFamily('')).toBe('Unknown');
  });

  it('counts full moves without mistaking clock times for move numbers', () => {
    expect(moveCount(raw().pgn)).toBe(3);
    expect(moveCount(undefined)).toBe(0);
    const real =
      '[Event "Live Chess"]\n[Site "Chess.com"]\n[TimeControl "600"]\n\n' +
      '1. d4 {[%clk 0:09:58.4]} 1... d5 {[%clk 0:09:57.1]} 2. c4 {[%clk 0:09:51]} 2... e6 {[%clk 0:09:50.2]} ' +
      '3. Nc3 {[%clk 0:09:40.9]} 3... Nf6 {[%clk 0:09:30]} 4. Bg5 {[%clk 0:09:20.3]} 0-1\n';
    expect(moveCount(real)).toBe(4);
  });

  it('slims a game from my side of the board', () => {
    const g = slimGame(raw())!;
    expect(g).toMatchObject({
      color: 'white',
      result: 'win',
      how: 'resigned',
      myRating: 900,
      oppRating: 950,
      opp: 'someone',
      family: 'Sicilian Defense',
      moves: 3,
      accuracy: 81.2,
    });
  });

  it('handles the black side, case-insensitive usernames, and losses', () => {
    const g = slimGame(
      raw({
        white: { username: 'someone', rating: 1000, result: 'win' },
        black: { username: 'eldricklover', rating: 880, result: 'timeout' },
      }),
    )!;
    expect(g.color).toBe('black');
    expect(g.result).toBe('loss');
    expect(g.how).toBe('timeout');
    expect(g.accuracy).toBe(60.1);
  });

  it('drops variants and games I was not in, and sorts by end time', () => {
    expect(slimGame(raw({ rules: 'chess960' }))).toBeNull();
    expect(slimGame(raw({ white: { username: 'a' }, black: { username: 'b' } }))).toBeNull();
    const list = slimGames([raw({ end_time: 3, url: 'b' }), raw({ end_time: 1, url: 'a' }), raw({ rules: 'kingofthehill' })]);
    expect(list.map((g) => g.url)).toEqual(['a', 'b']);
  });
});

describe('stats', () => {
  const games = [
    game({ result: 'win', color: 'white' }),
    game({ result: 'loss', color: 'black', how: 'checkmated' }),
    game({ result: 'draw', color: 'white', how: 'repetition' }),
    game({ result: 'win', color: 'black', how: 'timeout' }),
  ];

  it('totals records and score', () => {
    const r = record(games);
    expect(r).toEqual({ w: 2, d: 1, l: 1, n: 4 });
    expect(scorePct(r)).toBe(62.5);
    expect(byColor(games).white).toEqual({ w: 1, d: 1, l: 0, n: 2 });
  });

  it('groups endings by outcome', () => {
    const e = endings(games);
    expect(e.win.map((c) => c.key).sort()).toEqual(['resigned', 'timeout']);
    expect(e.loss).toEqual([{ key: 'checkmated', n: 1 }]);
    expect(e.draw).toEqual([{ key: 'repetition', n: 1 }]);
  });

  it('filters by time class and range', () => {
    const now = 1_700_000_000;
    const list = [game({ end: now - 10 * 86400 }), game({ end: now - 100 * 86400, tc: 'blitz' })];
    expect(filterGames(list, { tc: 'all', range: '30', now })).toHaveLength(1);
    expect(filterGames(list, { tc: 'blitz', range: 'all', now })).toHaveLength(1);
    expect(filterGames(list, { tc: 'all', range: 'all', now })).toHaveLength(2);
  });

  it('keeps openings above the minimum, by color', () => {
    const list = [
      ...Array.from({ length: 3 }, () => game({ family: 'Italian Game' })),
      game({ family: 'Italian Game', color: 'black' }),
      game({ family: 'Unknown' }),
    ];
    const rows = openings(list, 3);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ family: 'Italian Game', color: 'white', rec: { n: 3 } });
  });

  it('keeps one rating point per day per time class', () => {
    const day = 1_700_000_000;
    const s = ratingSeries(
      [
        game({ end: day, myRating: 900 }),
        game({ end: day + 60, myRating: 910 }),
        game({ end: day + 86400 * 2, myRating: 920 }),
        game({ end: day, tc: 'blitz', myRating: 700 }),
        game({ end: day, rated: false, myRating: 1 }),
      ],
      'UTC',
    );
    expect(s.rapid).toEqual([
      { t: day + 60, rating: 910 },
      { t: day + 86400 * 2, rating: 920 },
    ]);
    expect(s.blitz).toHaveLength(1);
  });

  it('fills empty months', () => {
    const jan = Date.UTC(2026, 0, 15) / 1000;
    const apr = Date.UTC(2026, 3, 15) / 1000;
    const rows = monthly([game({ end: jan }), game({ end: apr, result: 'loss' })], 'UTC');
    expect(rows.map((r) => r.month)).toEqual(['2026-01', '2026-02', '2026-03', '2026-04']);
    expect(rows[3].rec.l).toBe(1);
  });

  it('buckets by time of day, weekday and rating gap', () => {
    const mondayMorning = Date.UTC(2026, 11, 14, 9) / 1000; // Mon 09:00 UTC
    const tod = byTimeOfDay([game({ end: mondayMorning })], 'UTC');
    expect(tod.find((b) => b.label === 'Morning')!.rec.n).toBe(1);
    const wd = byWeekday([game({ end: mondayMorning })], 'UTC');
    expect(wd[0]).toMatchObject({ label: 'Mon', rec: { n: 1 } });
    const gap = byRatingGap([game({ oppRating: 1150 }), game({ oppRating: 910 }), game({ oppRating: 600 })]);
    expect(gap.find((b) => b.label === '200+ higher')!.rec.n).toBe(1);
    expect(gap.find((b) => b.label === 'Even (±25)')!.rec.n).toBe(1);
    expect(gap.find((b) => b.label === '200+ lower')!.rec.n).toBe(1);
  });

  it('tracks streaks', () => {
    const s = streaks([
      game({ result: 'win' }),
      game({ result: 'win' }),
      game({ result: 'win' }),
      game({ result: 'loss' }),
      game({ result: 'loss' }),
    ]);
    expect(s).toEqual({ current: { result: 'loss', n: 2 }, longestWin: 3, longestLoss: 2 });
    expect(streaks([]).current).toBeNull();
  });

  it('finds rivals and the best win', () => {
    const list = [
      ...Array.from({ length: 3 }, () => game({ opp: 'Rival', result: 'loss' })),
      game({ opp: 'rival', result: 'win', oppRating: 1400 }),
      game({ opp: 'other', result: 'win', oppRating: 1300 }),
    ];
    const r = rivals(list, 3);
    expect(r).toHaveLength(1);
    expect(r[0].rec).toEqual({ w: 1, d: 0, l: 3, n: 4 });
    expect(bestWin(list)!.oppRating).toBe(1400);
  });

  it('builds activity views: days, months by time control, week × hour', () => {
    const mon9 = Date.UTC(2026, 11, 14, 9) / 1000;
    const list = [
      game({ end: mon9 }),
      game({ end: mon9 + 600, tc: 'blitz' }),
      game({ end: Date.UTC(2026, 9, 1, 20) / 1000 }),
    ];
    expect(dailyCounts(list, 'UTC').get('2026-12-14')).toBe(2);
    const m = monthlyActivity(list, 'UTC');
    expect(m.map((r) => r.month)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(m[2]).toMatchObject({ games: 2, days: 1, byTc: { rapid: 1, blitz: 1 } });
    expect(m[1].games).toBe(0);
    const grid = weekHourGrid(list, 'UTC');
    expect(grid[0][9]).toBe(2); // Monday, 9am
    expect(grid[3][20]).toBe(1); // Thu Oct 1 2026, 8pm
  });
});
