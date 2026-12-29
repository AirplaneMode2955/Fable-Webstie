/* What the shared Retro Open board will accept. The game sends hole ids and scores;
   the score against par is worked out here, never trusted from the browser. */
export const COURSES: Record<number, string> = { 9: 'Utah Open', 6: 'Beach Open', 7: 'The Wonders', 10: 'Random 9', 20: 'The Major' };
export const BOARD_SIZE = 5;

const UTAH = [4, 3, 5, 4, 3, 4, 5, 3, 4, 3, 5, 4, 4, 3, 4, 4, 3, 5, 4, 3];
const FANTASY = [5, 4, 4, 4, 4, 3, 3, 3, 4, 4, 5, 3, 4, 4, 4, 3, 4, 3, 5, 5, 4];
const BEACH = [7, 8, 9, 10, 11, 12];
const WONDERS = [13, 14, 15, 16, 17, 18, 19];
export const MAJOR = [1112, 1040, 1021, 1153, 1190, 1062, 1161, 1183, 1082];
const MAJOR_PAR = [4, 3, 4, 4, 3, 4, 3, 4, 4];

export type Row = { n: string; r: number; h: number[]; s: number[] };

const base = (id: number) => (id < 100 ? id : id - (id % 10));

/** Par for a hole id on a course, or null when that hole is not played there. */
export function parFor(course: number, id: number, i: number): number | null {
  if (!Number.isInteger(id) || id < 0) return null;
  if (course === 20) return MAJOR[i] === id ? MAJOR_PAR[i] : null;
  if (id < 100) return course === 6 || course === 7 ? null : UTAH[id] ?? null;
  const f = Math.floor((id - 100) / 10);
  if (id % 10 > 3 || f >= FANTASY.length || course === 9) return null;
  if (course === 6 && BEACH[i] !== f) return null;
  if (course === 7 && WONDERS[i] !== f) return null;
  return FANTASY[f];
}

/** Score against par, or null if the card could not have come from a real round. */
export function toPar(course: number, holes: unknown, scores: unknown): number | null {
  if (!COURSES[course] || !Array.isArray(holes) || !Array.isArray(scores)) return null;
  const want = course === 6 ? 6 : course === 7 ? 7 : 9;
  if (holes.length !== want || scores.length !== want || new Set(holes.map(Number).map(base)).size !== want) return null;
  let sum = 0;
  for (let i = 0; i < want; i++) {
    const par = parFor(course, holes[i], i), s = scores[i];
    if (par === null || !Number.isInteger(s) || s < Math.max(1, par - 3) || s > par * 2) return null;
    sum += s - par;
  }
  return sum;
}

const RUDE = ['FUCK', 'SHIT', 'CUNT', 'BITCH', 'NIGG', 'FAGG', 'FAGOT', 'RAPE', 'NAZI', 'HITLER', 'PENIS', 'VAGINA', 'PUSSY', 'WHORE', 'SLUT', 'COCK', 'DICK', 'RETARD', 'KKK'];

/** Ten letters or numbers, or null if it is empty or not fit for the board. */
export function boardName(v: unknown): string | null {
  const n = String(typeof v === 'string' ? v : '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/ +/g, ' ').trim().slice(0, 10).trim();
  const flat = n.replace(/ /g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/3/g, 'E').replace(/4/g, 'A').replace(/5/g, 'S');
  return !n || RUDE.some(w => flat.includes(w)) ? null : n;
}

export const packCard = (h: number[], s: number[]) => h.join('.') + '|' + s.join('.');
export function unpackCard(v: unknown): { h: number[]; s: number[] } {
  const [h, s] = String(v ?? '').split('|').map(p => p.split('.').map(Number));
  return h && s && h.length === s.length && [...h, ...s].every(Number.isInteger) ? { h, s } : { h: [], s: [] };
}
