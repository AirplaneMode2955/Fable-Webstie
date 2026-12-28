"use client";

import { useMemo } from "react";
import * as C from "../../lib/cards/cribbage";
import { summary, KINDS } from "../../lib/cards/cribstats";
import { useStats } from "./gamestore";
import { Mini } from "./Card";
import { Grade, Move } from "./CribGrade";
import CribRace from "./CribRace";
import { pct } from "./format";

const one = (n) => (n == null ? "–" : n.toFixed(1));
const signed = (n) => (Math.abs(n) < 0.05 ? "0.0" : (n > 0 ? "+" : "−") + Math.abs(n).toFixed(1));
const share = (n) => (n == null ? "–" : `${n}%`);

// You on the left, the computer on the right. The better number is bold;
// pass low when smaller is better, or even when neither side is "ahead".
function Versus({ title, note, rows }) {
  return (
    <section className="card cstat">
      <table>
        <caption>{title}</caption>
        <thead><tr><th scope="col" className="k0">You</th><td /><th scope="col" className="k1">Computer</th></tr></thead>
        <tbody>
          {rows.map(([label, a, b, how = "high", show = String]) => {
            const lead = how === "even" || a == null || b == null || a === b ? -1 : (a > b) === (how === "high") ? 0 : 1;
            return <tr key={label}><td className={lead === 0 ? "up" : ""}>{show(a)}</td><th scope="row">{label}</th><td className={lead === 1 ? "up" : ""}>{show(b)}</td></tr>;
          })}
        </tbody>
      </table>
      {note && <p className="gsub">{note}</p>}
    </section>
  );
}

function Best({ who, what, h }) {
  if (!h) return null;
  return (
    <div className="cbest">
      <div><b>{who} best {what}</b><span className="gsub">Hand {h.hand}</span></div>
      <div className="cbest-cards">{h.cards.map((c) => <Mini key={c} c={c} />)}<span className="gsub">+</span><Mini c={h.cut} cut /></div>
      <strong>{h.pts}</strong>
    </div>
  );
}

function Misses({ title, who, moves }) {
  if (!moves.length) return null;
  return (
    <section className="card">
      <div className="card-h"><span>{title}</span></div>
      {moves.map((m, i) => <div key={i} className="gmiss"><span className="gsub">Hand {m.hand}</span><Move m={m} who={who} /></div>)}
    </section>
  );
}

function Career({ g }) {
  const stats = useStats();
  const rec = stats.cribbage[g.level];
  if (!rec) return null;
  const f = rec.full;
  const last = stats.recent.filter((r) => r.game === "cribbage" && r.level === g.level).slice(0, 10);
  const won = last.filter((r) => r.won).length;
  const tiles = [
    [`${rec.won}–${rec.played - rec.won}`, "Record"], [pct(rec.won, rec.played), "Games won"], [`${won}–${last.length - won}`, `Last ${last.length}`],
    [rec.streak, "Win streak"], [rec.best, "Best streak"], [pct(rec.top, rec.decisions), "Top moves"],
    [rec.bestTop ? `${rec.bestTop}%` : "–", "Best game"], [rec.skunks || 0, "Skunks given"], [rec.skunked || 0, "Times skunked"],
  ];
  return (
    <>
      <section className="card">
        <div className="card-h"><span>Your record on {g.level}</span></div>
        <dl className="ctiles">{tiles.map(([v, l]) => <div key={l}><dd>{v}</dd><dt>{l}</dt></div>)}</dl>
      </section>
      {f && <Versus title={`All games on ${g.level}`} note={`From ${f.games} finished game${f.games === 1 ? "" : "s"} since full stats were added.`} rows={[
        ["Average score", f.me / f.games, f.them / f.games, "high", one],
        ...[["Average hand", "handPts", "hands"], ["Average crib", "cribPts", "cribs"], ["Pegging per hand", "peg", "deals"]].map(([l, a, b]) => [l, ...f.sides.map((x) => (x[b] ? x[a] / x[b] : null)), "high", one]),
        ["Highest hand or crib", f.sides[0].high, f.sides[1].high],
      ]} />}
    </>
  );
}

export default function CribOver({ g, again }) {
  const s = useMemo(() => summary(g), [g]);
  const r = C.report(g.moves);
  const won = g.winner === 0;
  const low = g.scores[1 - g.winner];
  const [me, it] = s?.sides || [];
  const row = (label, key, how, show) => [label, me[key], it[key], how, show];
  const grade = (label, key, how, show) => [label, me.moves[key], it.moves[key], how, show];
  return (
    <div className="stack cover">
      <div className="center">
        <div className="big">{won ? "You won" : "Computer won"}</div>
        <p>{g.scores[0]}–{g.scores[1]}{low < 61 ? " · Double skunk" : low < 91 ? " · Skunk" : ""}{s && ` · ${s.rows.length} hands`}</p>
      </div>
      <div className="cresult">
        <div><Grade g={r.grade} /><span>Game grade</span></div>
        <div><b>{share(r.topPct)}</b><span>Top moves</span></div>
      </div>

      {!s && <p className="center gsub">Throws {share(r.discardPct)} · Pegging {share(r.pegPct)}. Full stats start with your next game.</p>}
      {s && (
        <>
          <section className="card">
            <div className="card-h"><span>Score race</span></div>
            <CribRace rows={s.rows} />
          </section>

          <Versus title="Where the points came from" rows={[
            row("Hands", "hands"), row("Cribs", "cribs"), row("Pegging", "pegging"), row("Jack turned up", "jacks"), row("Total", "total"),
          ]} />

          <Versus title="Averages" rows={[
            row("Hand", "avgHand", "high", one), row("Crib", "avgCrib", "high", one), row("Pegging per hand", "avgPeg", "high", one),
            row("Hands of 12 or more", "big"), row("Hands worth nothing", "blank", "low"),
            row("Points while dealing", "dealing"), row("Points while not dealing", "away"),
          ]} />

          <section className="card">
            <div className="card-h"><span>Best hands</span></div>
            <Best who="Your" what="hand" h={me.bestHand} />
            <Best who="Computer's" what="hand" h={it.bestHand} />
            <Best who="Your" what="crib" h={me.bestCrib} />
            <Best who="Computer's" what="crib" h={it.bestCrib} />
            {[["Your", me], ["Computer's", it]].map(([who, x]) => x.bestPlay && (
              <div key={who} className="cbest"><div><b>{who} best peg</b><span className="gsub">Hand {x.bestPlay.hand}</span></div><div className="cbest-cards gsub">{x.bestPlay.text}</div><strong>{x.bestPlay.pts}</strong></div>
            ))}
          </section>

          <Versus title="Points by type" rows={KINDS.map((k, i) => [k, me.kinds[i], it.kinds[i]]).filter(([, a, b]) => a || b)} />

          <Versus title="The race" rows={[
            ["Biggest lead", s.lead[0].n, s.lead[1].n], ["Hands won", ...s.wonHands], ["Ahead after a hand", ...s.ledHands],
          ]} note={`The lead changed ${s.changes === 1 ? "once" : `${s.changes} times`}. ${s.comeback ? `${won ? "You" : "The computer"} came back from ${s.comeback} down.` : `${won ? "You" : "The computer"} never trailed.`}`} />

          <Versus title="Luck" rows={[
            row("Cards dealt", "deal", "high", one), row("Help from the cut", "cutLuck", "high", signed),
          ]} note="Cards dealt is the average hand your six cards could make with the best throw. Help from the cut is how many points the cut cards added or cost compared with an average cut." />

          <Versus title="Move quality" rows={[
            grade("Grade", "grade", "even", (v) => <Grade g={v} />), grade("Top moves", "topPct", "high", share), grade("Throws", "discardPct", "high", share), grade("Pegging", "pegPct", "high", share),
            grade("Points given up", "lost", "low", one), grade("Real choices", "decisions", "even"),
          ]} note={g.level === "hard" ? "On hard the computer picks its moves with the same math that grades them, so expect it to be close to perfect." : null} />
        </>
      )}

      <Misses title="Your costliest moves" who="You" moves={r.misses} />
      {s && <Misses title="Computer's costliest moves" who="Computer" moves={it.moves.misses} />}

      {s && (
        <section className="card cstat chands">
          <table>
            <caption>Hand by hand</caption>
            <thead><tr><th scope="col">Hand</th><th scope="col">Deal</th><th scope="col" className="k0">You</th><th scope="col" className="k1">Comp.</th><th scope="col">Score</th></tr></thead>
            <tbody>{s.rows.map((h) => (
              <tr key={h.hand}><th scope="row">{h.hand}</th><td>{h.dealer ? "Comp." : "You"}</td>
                {[0, 1].map((w) => <td key={w} className={h.got[w] > h.got[1 - w] ? "up" : ""}>{h.got[w]}<small>{h.peg[w]} + {h.show[w]}{h.dealer === w ? ` + ${h.crib[w]}` : ""}</small></td>)}
                <td>{h.scores[0]}–{h.scores[1]}</td></tr>
            ))}</tbody>
          </table>
          <p className="gsub">The small numbers are pegging + hand, then the crib for the dealer.</p>
        </section>
      )}

      <Career g={g} />
      <div className="caction"><button className="btn primary full" onClick={again}>Play again</button></div>
    </div>
  );
}
