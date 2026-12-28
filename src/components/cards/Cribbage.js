"use client";

import { useEffect, useRef, useState } from "react";
import * as C from "../../lib/cards/cribbage";
import { load, save, record, useStats } from "./gamestore";
import { Card, Face, Mini, cardLabel } from "./Card";
import CribBoard from "./CribBoard";
import { pct } from "./format";

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const WHO = ["You", "Computer"];
const points = (n) => `${n} point${n === 1 ? "" : "s"}`;
const lossText = (n) => points(Math.round(n * 10) / 10);
const MODES = { teaching: "See a grade after every move and every hand.", testing: "No grades until the game is over." };
const LEVEL_NOTE = { easy: "Plays loose and makes mistakes.", medium: "Solid, with the odd slip.", hard: "Plays the odds on every card." };

function Grade({ g }) { return <span className={"grade g-" + (g ? g[0] : "none")}>{g || "–"}</span>; }

// One graded choice, in words.
function Move({ m, short }) {
  const top = C.isTop(m);
  const verb = m.kind === "discard" ? "threw" : "played";
  return (
    <div className="gmove">
      <Grade g={C.moveGrade(m.loss)} />
      <span>
        {top ? <>Top move{!short && <>: {verb} {m.chose.map((c) => <Mini key={c} c={c} />)}</>}</>
          : <>You {verb} {m.chose.map((c) => <Mini key={c} c={c} />)}. Best was {m.best.map((c) => <Mini key={c} c={c} />)}, worth {lossText(m.loss)} more.</>}
      </span>
    </div>
  );
}

function Start({ onStart }) {
  const stats = useStats();
  const [level, setLevel] = useState("medium");
  const [mode, setMode] = useState("teaching");
  const [help, setHelp] = useState(false);
  useEffect(() => { setLevel(load("cribbage:level", "medium")); setMode(load("cribbage:mode", "teaching")); }, []);
  const r = stats.cribbage[level];
  return (
    <div className="stack cstart">
      <div className="gpick" role="group" aria-label="Difficulty">
        {C.LEVELS.map((l) => <button key={l} className={"chip big-chip" + (level === l ? " on" : "")} aria-pressed={level === l} onClick={() => setLevel(l)}>{cap(l)}</button>)}
      </div>
      <p className="center">{LEVEL_NOTE[level]}</p>
      <div className="grecord">
        <b>{r ? `${r.won}–${r.played - r.won}` : "0–0"}</b>
        <span>Your record on {level}</span>
      </div>
      {r && <p className="center gsub">Best streak {r.best} · Skunks {r.skunks || 0} · Top moves {pct(r.top, r.decisions)}</p>}
      <div className="gpick" role="group" aria-label="Mode">
        {Object.keys(MODES).map((m) => <button key={m} className={"chip big-chip" + (mode === m ? " on" : "")} aria-pressed={mode === m} onClick={() => setMode(m)}>{cap(m)}</button>)}
      </div>
      <p className="center">{MODES[mode]}</p>
      <button className="btn primary full" onClick={() => { save("cribbage:level", level); save("cribbage:mode", mode); onStart(level, mode); }}>Deal</button>
      <button className="link center" aria-expanded={help} onClick={() => setHelp(!help)}>How grades work</button>
      {help && <p className="gnote">Each throw is compared with all 15 options over every possible cut, plus the average crib. Each pegging card is compared with your other legal cards against hands the computer could hold. It never peeks at the real ones. The grade is how many points you gave up on average: A+ is a top move, F costs more than 2.5. Forced plays aren&apos;t graded.</p>}
    </div>
  );
}

function Over({ g, again }) {
  const stats = useStats();
  const r = C.report(g.moves);
  const won = g.winner === 0;
  const low = g.scores[1 - g.winner];
  const rec = stats.cribbage[g.level];
  return (
    <div className="stack cover">
      <div className="center">
        <div className="big">{won ? "You won" : "Computer won"}</div>
        <p>{g.scores[0]}–{g.scores[1]}{low < 61 ? " · Double skunk" : low < 91 ? " · Skunk" : ""}</p>
      </div>
      <div className="cresult">
        <div><Grade g={r.grade} /><span>Game grade</span></div>
        <div><b>{r.topPct ?? "–"}{r.topPct != null && "%"}</b><span>Top moves</span></div>
      </div>
      <p className="center gsub">Throws {r.discardPct ?? "–"}% · Pegging {r.pegPct ?? "–"}%</p>
      {r.misses.length > 0 && (
        <section className="card">
          <div className="card-h"><span>Costliest moves</span></div>
          {r.misses.map((m, i) => <div key={i} className="gmiss"><span className="gsub">Hand {m.hand}</span><Move m={m} /></div>)}
        </section>
      )}
      <p className="center gsub">Record on {g.level}: {rec ? `${rec.won}–${rec.played - rec.won}` : "–"}</p>
      <button className="btn primary full" onClick={again}>Play again</button>
    </div>
  );
}

function HandReport({ g }) {
  const mine = g.moves.filter((m) => m.hand === g.hand);
  const lost = mine.reduce((n, m) => n + m.loss, 0);
  const part = (k) => mine.filter((m) => m.kind === k);
  const pegs = part("peg");
  return (
    <div className="chand">
      <div className="chand-h"><Grade g={C.handGrade(lost)} /><div><b>Hand {g.hand}</b><span>{lost <= 0.1 ? "Nothing given away" : `Gave up ${lossText(lost)}`}</span></div></div>
      <div className="gsub">Throw</div>
      {part("discard").map((m, i) => <Move key={i} m={m} />)}
      <div className="gsub">Pegging{pegs.length ? `, ${pegs.filter(C.isTop).length} of ${pegs.length} top moves` : ""}</div>
      {pegs.length === 0 && <p>No real choices this hand.</p>}
      {pegs.filter((m) => !C.isTop(m)).map((m, i) => <Move key={i} m={m} />)}
      {pegs.length > 0 && pegs.every(C.isTop) && <Move m={pegs[0]} short />}
    </div>
  );
}

function noteText(g) {
  const n = g.note;
  if (!n) return "";
  const out = [];
  if (n.pts) out.push(`${WHO[n.who]}: ${n.text} for ${n.pts}.`);
  if (n.goBy != null) out.push(n.goBy === 0 ? "You can't play. Go." : "Computer says go.");
  return out.join(" ");
}

export default function Cribbage() {
  const [g, setG] = useState(null);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState([]);
  const [asking, setAsking] = useState(false);
  const [mark, setMark] = useState(null); // grade of the choice just made

  useEffect(() => { setG(load("cribbage")); setReady(true); }, []);
  useEffect(() => { if (ready) save("cribbage", g); }, [g, ready]);

  // Each new hand or count starts at the top, wherever the last one left you.
  const view = g ? `${g.id}/${g.hand}/${{ show: g.step, graded: "g", over: "o" }[g.phase] ?? "play"}${g.seen ? "/seen" : ""}` : "";
  const seen = useRef("");
  useEffect(() => {
    if (seen.current && view && seen.current !== view) window.scrollTo({ top: 0, behavior: "instant" });
    seen.current = view;
  }, [view]);

  // The computer takes its turn after a beat, so you can follow the play.
  useEffect(() => {
    if (g?.phase !== "peg" || g.turn !== 1) return;
    const t = setTimeout(() => setG((s) => (s === g ? C.play(g, 1, C.choosePlay(g, 1, g.level)) : s)), g.note?.pts || g.note?.goBy != null ? 1300 : 850);
    return () => clearTimeout(t);
  }, [g]);

  useEffect(() => {
    if (g?.phase !== "over") return;
    const r = C.report(g.moves);
    record({ id: g.id, game: "cribbage", level: g.level, won: g.winner === 0, me: g.scores[0], them: g.scores[1], decisions: r.decisions, top: r.top, grade: r.grade });
  }, [g]);

  if (!ready) return null;
  if (!g) return <Start onStart={(l, mode) => { setMark(null); setPicked([]); setG({ ...C.newGame(l), mode }); }} />;
  if (g.phase === "over" && g.seen) return <Over g={g} again={() => setG(null)} />;

  const act = (n) => { setMark(n.moves.length > g.moves.length ? n.moves.at(-1) : null); setPicked([]); setG(n); };
  const quit = () => {
    const r = C.report(g.moves);
    record({ id: g.id, game: "cribbage", level: g.level, won: false, quit: true, me: g.scores[0], them: g.scores[1], decisions: r.decisions, top: r.top, grade: r.grade });
    setAsking(false); setG(null);
  };
  const tapCard = (c) => {
    if (g.phase === "discard") setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : p.length < 2 ? [...p, c] : [p[1], c]));
    else if (C.canPlay(g, 0, c)) act(C.play(g, 0, c));
  };

  const testing = g.mode === "testing";
  const counting = g.phase === "show";
  const s = counting ? C.showing(g) : null;
  const pegging = g.phase === "peg" || g.phase === "pegged";
  // Cards since the count last reset, still shown in full once a count finishes.
  const ends = g.played.map((p, i) => (p.end ? i : -1)).filter((i) => i >= 0);
  const from = g.pile.length ? g.played.length - g.pile.length : ends.length > 1 ? ends[ends.length - 2] + 1 : 0;
  const count = g.pile.length ? g.count : g.note?.count ?? 0;
  const note = noteText(g);
  const last = g.phase === "over";

  const dealing = g.phase === "discard" ? " dealing" : "";
  let prompt = "", button = null;
  if (g.phase === "discard") {
    const first = g.hand === 1 ? `You cut ${C.rankName(g.cutForDeal[0])}, computer cut ${C.rankName(g.cutForDeal[1])}. ` : "";
    prompt = `${first}Throw two to ${g.dealer === 0 ? "your" : "the computer's"} crib.`;
    button = <button className="btn primary full" disabled={picked.length !== 2} onClick={() => act(C.discard(g, picked))}>Send to crib</button>;
  } else if (g.phase === "peg") prompt = g.turn === 0 ? "Your turn" : "Computer's turn";
  else if (g.phase === "pegged") button = <button className="btn primary full" onClick={() => act(C.advance(g))}>Count hands</button>;
  else if (counting) button = <button className="btn primary full" onClick={() => {
    const n = C.advance(g);
    act(testing && n.phase === "graded" ? C.advance(n) : n); // no hand report while testing
  }}>{g.step < 2 ? "Next" : testing ? "Next hand" : "See my grade"}</button>;
  else if (g.phase === "graded") button = <button className="btn primary full" onClick={() => act(C.advance(g))}>Next hand</button>;
  else button = <button className="btn primary full" onClick={() => setG({ ...g, seen: true })}>See results</button>;

  const finalCount = last && g.played.length === 8 && !g.note ? C.showing(g) : null;
  const tally = s || finalCount;

  return (
    <div className="crib">
      <div className="cscore">
        <span className="s0">You <b>{g.scores[0]}</b></span>
        <button className="btn small" disabled={last} onClick={() => setAsking(!asking)} aria-expanded={asking}>Quit</button>
        <span className="s1"><b>{g.scores[1]}</b> Computer</span>
      </div>
      <CribBoard scores={g.scores} back={g.back} />

      {asking && (
        <section className="card gmenu">
          <p>Quit this game? It counts as a loss on {g.level}.</p>
          <div className="gbtns"><button className="btn" onClick={() => setAsking(false)}>Keep playing</button><button className="btn danger" onClick={quit}>Quit game</button></div>
        </section>
      )}

      {g.phase === "graded" ? <HandReport g={g} /> : tally ? (
        <div className="ccount">
          <div className="ccount-h"><span>{tally.crib ? (tally.who ? "Computer's crib" : "Your crib") : tally.who ? "Computer's hand" : "Your hand"}</span><b>{tally.total}</b></div>
          <div className="crow">{tally.cards.map((c) => <Card key={c} c={c} />)}<span className="cgap" /><span className="ccut"><Card c={g.cut} className="starter" /><span>Cut card</span></span></div>
          <ul className="cparts">
            {tally.parts.map((p, i) => <li key={i}><span>{p.label}</span><span className="cp-cards">{p.cards.map((c) => <Mini key={c} c={c} cut={c === g.cut} />)}</span><b>{p.pts}</b></li>)}
            {!tally.parts.length && <li><span>No points</span></li>}
          </ul>
        </div>
      ) : (
        <>
          <div className="ctable">
            <div className={"copp" + dealing} key={"o" + g.id + g.hand} aria-label={`Computer holds ${g.hands[1].length} cards`}>
              {g.hands[1].map((c, i) => <Card key={c} back style={{ "--i": i }} />)}
            </div>
            {g.cut != null && <div className="cstarter"><span><b>Cut card</b>Counts in every hand</span><Card c={g.cut} className="starter" /></div>}
            {g.phase === "discard" && <div className="cdeck" aria-hidden="true"><Card back /><Card back /><Card back /></div>}
            <div className={"cpile" + (g.played.length - from > 5 ? " tight" : "")}>
              {g.played.slice(from).map(({ who, card }) => <Card key={card} c={card} className={"by" + who} />)}
            </div>
            {(pegging || last) && <div className="ccountnow"><span>Count</span><b>{count}</b></div>}
          </div>
          <div className="cnote" role="status">{note && <b key={g.played.length}>{note}</b>}<span>{prompt}</span></div>
          <div className={"cmine" + dealing} key={"m" + g.id + g.hand}>
            {g.hands[0].map((c, i) => {
              const ok = g.phase === "discard" || C.canPlay(g, 0, c);
              return (
                <button key={c} style={{ "--i": i }} className={"pc" + (picked.includes(c) ? " up" : "") + (g.phase === "peg" && g.turn === 0 && !ok ? " dim" : "")} disabled={!ok}
                  aria-label={cardLabel(c)} aria-pressed={g.phase === "discard" ? picked.includes(c) : undefined} onClick={() => tapCard(c)}><Face c={c} /></button>
              );
            })}
          </div>
        </>
      )}

      {pegging && mark && !testing && <div className="cmark"><Move m={mark} short /></div>}
      {button && <div className="caction">{button}</div>}
    </div>
  );
}
