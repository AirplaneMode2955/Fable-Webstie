export type ArcadeGame = {
  slug: string;
  title: string;
  /** One line: why I built it. */
  blurb: string;
  tags: string[];
  year: string;
  /**
   * 'hosted' games are served from /public/arcade/<slug>/ and open in the generic
   * /play/<slug> iframe wrapper. 'route' games have their own custom Next.js page
   * at /play/<slug> (e.g. a daily game with real state). Both render as the same
   * card here and link to /play/<slug> — only the destination differs.
   */
  mode: 'hosted' | 'route' | 'link';
  /** hosted/route: ignored (route is derived from the slug). link: the external URL. */
  href?: string;
  /** Kept playable by direct link + listed on /play/archived, but off the main shelf. */
  archived?: boolean;
  /** 'cards' games sit behind the one Card Games box, on /play/card-games. */
  section?: 'cards';
};

export const arcadeGames: ArcadeGame[] = [
  {
    slug: 'play-me-chess',
    title: 'Play Me in Chess',
    blurb:
      "A chess bot trained on 311 of my real games — it plays my openings, at my strength, with my habits. Beat 'The Eldrick' if you can.",
    tags: ['Game', 'Chess', 'AI'],
    year: '2026',
    mode: 'hosted',
  },
  {
    slug: 'retro-open',
    title: 'Retro Open',
    blurb:
      'Pixel golf from behind a stick golfer. Read the wind, pull back, nail the timing, then bend the ball in the air. Play nine holes against pros like Lion Forest and Bison DeShampoo, walk six holes along the ocean cliffs, tour the seven wonders of the world, or take on three brutal daily holes and send your scorecard to a friend. Beat twenty-one heads, YouTubers included, in match play, and earn costumes for the locker room, where the hot dog suit lives.',
    tags: ['Game', 'Golf', 'Canvas'],
    year: '2026',
    mode: 'hosted',
  },
  {
    slug: 'blunder-of-the-day',
    title: 'Blunder of the Day',
    blurb:
      'A daily puzzle made from my own mistakes: a real position from one of my games, right before I blew it. Watch the move before it, then find the move I missed and the ones that follow it.',
    tags: ['Game', 'Chess', 'Daily'],
    year: '2026',
    mode: 'route',
  },
  {
    slug: 'card-games',
    title: 'Card Games',
    blurb:
      'Cribbage and solitaire. I got tired of the ads in my card game apps, so I built my own. Pick a table and play as many hands as you like.',
    tags: ['Game', 'Cards', 'Cribbage', 'Solitaire'],
    year: '2026',
    mode: 'route',
  },
  {
    slug: 'roxie-run',
    title: 'Roxie Run',
    blurb:
      'My dog stole the laundry. Jump the golf carts, crawl under the clotheslines, grab socks to unlock outfits, and stay ahead of Izzy from red rock to snow.',
    tags: ['Game', 'Runner', 'Canvas'],
    year: '2026',
    mode: 'hosted',
  },
  {
    slug: 'brilliant-moves',
    title: 'Brilliant Moves',
    blurb:
      'The flip side of Blunder of the Day: a daily puzzle from my best sacrifices. Find the move, pick why it works, then finish the job. Play as many extras as you like.',
    tags: ['Game', 'Chess', 'Daily'],
    year: '2026',
    mode: 'route',
  },
  {
    slug: 'birthdle',
    title: 'Birthdle',
    blurb:
      "A Wordle riff where the hidden answer is a famous person's birthday. Built to test whether date-guessing carries the same daily-habit loop.",
    tags: ['Game', 'Daily', 'Vanilla JS'],
    year: '2025',
    mode: 'hosted',
  },
  {
    slug: 'gut-check',
    title: 'Gut Check',
    blurb:
      'Five rounds a day on marketing instinct. Which headline really won the test? Which line did a machine write? The real result comes with every answer.',
    tags: ['Game', 'Marketing', 'Daily'],
    year: '2026',
    mode: 'route',
  },
  {
    slug: 'mini-chess',
    title: 'Mini Chess',
    blurb:
      'Chess cut down to a 5×5 board: one of every piece, one row of pawns, no room to hide. Play a bot at 400, 1000 or 2000 Elo, or the full-strength engine.',
    tags: ['Game', 'Chess', 'AI'],
    year: '2026',
    mode: 'hosted',
  },
  {
    slug: 'gauntlet',
    title: 'Gauntlet',
    blurb:
      '5×5 chess where you start with a king and a pawn. Every win earns a real piece, but the bot grows too and plays stronger each round. One loss ends it.',
    tags: ['Game', 'Chess', 'Roguelike', 'AI'],
    year: '2026',
    mode: 'hosted',
  },
  {
    slug: 'utah-golf-tinder',
    title: 'Utah Golf Tinder',
    blurb:
      "Log every Utah course you've played and watch your percentage of the whole state tick up.",
    tags: ['React', 'Maps', 'Golf'],
    year: '2025',
    mode: 'link',
    href: 'https://utah-golf-tinder.vercel.app/',
  },
  {
    slug: 'table-talk',
    title: 'Table Talk',
    blurb:
      'Order five Premier League clubs by a hidden stat — founding year, ground size, titles won. One shot a day, drag to rank, streak included.',
    tags: ['Game', 'Soccer', 'Daily'],
    year: '2026',
    mode: 'route',
  },
  {
    slug: 'career-signature',
    title: 'Career Signature',
    blurb:
      "An interactive quiz that turns how you answer into a one-line 'signature' of your working style.",
    tags: ['Quiz', 'Interactive', 'Vanilla JS'],
    year: '2025',
    mode: 'hosted',
  },
  {
    slug: 'pixel-terrarium',
    title: 'Pixel Terrarium',
    blurb:
      "A living pixel city of tiny autonomous 'minds' going about their day. No goal — just watch it run.",
    tags: ['Generative', 'Simulation', 'Canvas'],
    year: '2025',
    mode: 'hosted',
  },

  // ── card table ────────────────────────────────────────────
  {
    slug: 'cribbage',
    title: 'Cribbage',
    blurb:
      'Play the computer on a walnut board. It does the counting, then grades every throw and every card you peg. Testing mode hides the grades until the end.',
    tags: ['3 levels', 'Graded'],
    year: '2026',
    mode: 'route',
    section: 'cards',
  },
  {
    slug: 'solitaire',
    title: 'Solitaire',
    blurb:
      'Klondike, draw one or draw three. Every deal can be won, with unlimited undo and a hint when you are stuck.',
    tags: ['Klondike', 'Unlimited undo'],
    year: '2026',
    mode: 'route',
    section: 'cards',
  },

  // ── archived ──────────────────────────────────────────────
  {
    slug: 'read-the-green',
    title: 'Read the Green',
    blurb:
      'A daily putting puzzle. Slingshot the ball, read the slope, sink it in as few strokes as you can. An early prototype.',
    tags: ['Game', 'Canvas', 'Golf', 'Daily'],
    year: '2026',
    mode: 'hosted',
    archived: true,
  },
  {
    slug: 'retro-world-cup',
    title: 'Retro Cup',
    blurb:
      'A pixel-art World Cup bracket simulator — made in the run-up to 2026 to play with tournament probability somewhere more fun than a spreadsheet.',
    tags: ['Game', 'Simulation', 'Soccer'],
    year: '2025',
    mode: 'hosted',
    archived: true,
  },
  {
    slug: 'fairway-chess',
    title: 'Fairway Chess',
    blurb:
      'My own 5×5 chess variant. Before the first move you and the bot draft water hazards and bunkers onto the board, even right under each other’s pieces.',
    tags: ['Game', 'Chess', 'Golf', 'AI'],
    year: '2026',
    mode: 'hosted',
    archived: true,
  },
];

export const featuredGames = arcadeGames.filter((g) => !g.archived && !g.section);
export const cardGames = arcadeGames.filter((g) => g.section === 'cards');
export const archivedGames = arcadeGames.filter((g) => g.archived);

/** Every game with an in-site wrapper route — featured and archived alike. */
export const hostedGames = arcadeGames.filter((g) => g.mode === 'hosted');

export function getHostedGame(slug: string): ArcadeGame | undefined {
  return hostedGames.find((g) => g.slug === slug);
}
