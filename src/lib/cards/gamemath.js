// Win/loss records for the card games. Pure functions, no storage.
export const emptyStats = () => ({ solitaire: {}, cribbage: {}, recent: [], ids: [] });
const LEVELS = ["easy", "medium", "hard"];
const int = (x, max) => Math.max(0, Math.min(max, Math.round(Number(x) || 0)));

const DETAIL = ["hands", "handPts", "cribs", "cribPts", "deals", "peg", "high"];
const detail = (d) => (Array.isArray(d) && d.length === 2 ? d.map((x) => Object.fromEntries(DETAIL.map((k) => [k, int(x?.[k], 999)]))) : null);

// Keeps only what we understand; throws on anything that isn't a finished game.
export function cleanResult(r) {
  const id = String(r?.id || "");
  if (!/^[a-z0-9]{6,40}$/.test(id)) throw new Error("bad game id");
  const base = { id, game: r.game, won: r.won === true, at: /^\d{4}-\d\d-\d\d$/.test(r.at) ? r.at : null };
  if (r.game === "solitaire") {
    if (r.draw !== 1 && r.draw !== 3) throw new Error("bad draw");
    return { ...base, draw: r.draw, secs: int(r.secs, 86400), moves: int(r.moves, 99999) };
  }
  if (r.game === "cribbage") {
    if (!LEVELS.includes(r.level)) throw new Error("bad level");
    const decisions = int(r.decisions, 999);
    const both = detail(r.detail);
    return { ...base, ...(both && { detail: both }), level: r.level, me: int(r.me, 121), them: int(r.them, 121), quit: r.quit === true, decisions, top: Math.min(int(r.top, 999), decisions), grade: /^[A-F]\+?$/.test(r.grade) ? r.grade : null };
  }
  throw new Error("unknown game");
}

const least = (a, b) => (a ? Math.min(a, b) : b);

export function applyResult(stats, r) {
  if (stats.ids.includes(r.id)) return stats;
  const key = r.game === "solitaire" ? `draw${r.draw}` : r.level;
  const o = stats[r.game][key] || { played: 0, won: 0, streak: 0, best: 0 };
  const n = { ...o, played: o.played + 1, won: o.won + (r.won ? 1 : 0), streak: r.won ? o.streak + 1 : 0 };
  n.best = Math.max(o.best, n.streak);
  if (r.game === "solitaire") {
    if (r.won) { n.time = least(o.time, r.secs); n.moves = least(o.moves, r.moves); }
  } else {
    n.top = (o.top || 0) + r.top;
    n.decisions = (o.decisions || 0) + r.decisions;
    if (!r.quit && r.decisions) n.bestTop = Math.max(o.bestTop || 0, Math.round((100 * r.top) / r.decisions));
    // Fuller numbers, for games finished since they were kept.
    if (r.detail && !r.quit) {
      const f = o.full || { games: 0, me: 0, them: 0, sides: [{}, {}] };
      n.full = {
        games: f.games + 1, me: f.me + r.me, them: f.them + r.them,
        sides: f.sides.map((x, i) => Object.fromEntries(DETAIL.map((k) => [k, k === "high" ? Math.max(x[k] || 0, r.detail[i][k]) : (x[k] || 0) + r.detail[i][k]]))),
      };
    }
    // A skunk is losing with 90 or fewer.
    if (!r.quit && r.won && r.them < 91) n.skunks = (o.skunks || 0) + 1;
    if (!r.quit && !r.won && r.me < 91) n.skunked = (o.skunked || 0) + 1;
  }
  return { ...stats, [r.game]: { ...stats[r.game], [key]: n }, recent: [r, ...stats.recent].slice(0, 30), ids: [r.id, ...stats.ids].slice(0, 300) };
}
