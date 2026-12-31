import { MATES, MIX } from './mates';
import type { Theme } from './trainer';

export type Lesson = {
  key: Theme;
  title: string;
  /** Why this one, from my own numbers (55 rapid middlegame blunders, Sept to Dec 2026). */
  why: string;
  how: string;
  /** The one thing to say at the board. */
  rule: string;
};

/** In the order they come up. After the last one it starts over with new puzzles. */
export const LESSONS: Lesson[] = [
  {
    key: 'reply',
    title: 'What can they take?',
    why: 'In 23 of your last 55 rapid middlegame blunders, their best reply simply captured something.',
    how: "Before you let go of a piece, picture it on its new square and switch sides. Look at every capture and check they'd have. If one hurts, pick another move.",
    rule: 'After this move, what can they take or check?',
  },
  {
    key: 'trade',
    title: 'Count before you capture',
    why: '17 of those 55 blunders were captures you made. Taking feels safe, so you check it less.',
    how: "Count attackers and defenders on the square, then play the trade out to the last capture. Ask what the capturing piece was guarding, too. Once it moves, that's loose.",
    rule: 'Who takes last, and what did I leave behind?',
  },
  {
    key: 'forcing',
    title: 'Checks, captures, threats',
    why: 'Only 10 of your 539 rapid middlegame moves got 40 seconds or more, and you finish with almost 5 minutes unused.',
    how: 'When the position gets sharp, spend that time. List every check, then every capture, then every threat, for both sides. Most tactics are on that list.',
    rule: 'Sharp position? Stop for 45 seconds.',
  },
  {
    key: 'ahead',
    title: "Stay sharp when you're winning",
    why: '22 of those 55 blunders came when you were already clearly better.',
    how: "When you're ahead, they need a trick to survive. Find their best trick first and stop it. Then trade pieces, or finish the king off if you can see the mate.",
    rule: "I'm winning. What's their only hope?",
  },
  {
    key: 'pawn',
    title: "Pawns can't go back",
    why: '17 of those 55 blunders were pawn moves.',
    how: 'Every pawn push leaves squares behind it that it can never guard again. Near your king, those squares are how attacks get in. Look at what opens up, not just what the pawn attacks.',
    rule: 'What am I no longer guarding?',
  },
  {
    key: 'opening',
    title: 'Beat the Englund, and early traps',
    why: "You're 1 for 4 against the Englund Gambit (1.d4 e5) since September.",
    how: 'Take the pawn, develop, and expect the queen to come to b4 and grab b2. When she takes on b2, block with the knight on c3, never the bishop.',
    rule: 'Queen on b2? Knight to c3.',
  },
];

export const lessonFor = (key: Theme): Lesson => [...LESSONS, ...MATES, MIX].find((l) => l.key === key)!;
export const nextLesson = (done: number) => LESSONS[done % LESSONS.length];
