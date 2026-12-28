"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import * as K from "../../lib/cards/klondike";
import { suit } from "../../lib/cards/cribbage";
import { load, save, record, useStats } from "./gamestore";
import { Face, Pip, cardLabel } from "./Card";
import { clock, pct } from "./format";

const GAP = 5;
const recordLine = (r) => (r ? `Your record: won ${r.won} of ${r.played}${r.time ? `, best time ${clock(r.time)}` : ""}.` : "No games finished yet.");

// Pixel position of every card for a board this wide and tall.
function place(g, W, H) {
  const cw = Math.min(92, (W - GAP * 6) / 7);
  const ch = cw * 1.42;
  const x = (k) => k * ((W - cw) / 6);
  const top = ch + 16;
  const pos = {};
  const put = (c, left, y, z, up, live, k) => { pos[c] = { x: left, y, z, up, live, k }; };
  g.stock.forEach((c, i) => put(c, x(6), 0, i, false));
  const fan = g.draw === 3 ? 3 : 1;
  const from = Math.max(0, g.waste.length - fan);
  const step = Math.min(cw * 0.42, 24);
  // The waste fans leftward from the stock, newest nearest to it.
  g.waste.forEach((c, i) => put(c, x(5) - (i >= from ? (g.waste.length - 1 - i) * step : (g.waste.length - 1 - from) * step), 0, i, true, i === g.waste.length - 1));
  g.found.forEach((n, s) => { for (let r = 0; r < n; r++) put(s * 13 + r, x(s), 0, r, true, r === n - 1); });
  g.tab.forEach(({ down, up }, k) => {
    // Squeeze a long column so it always fits on the screen.
    let d = ch * 0.16, u = Math.max(ch * 0.46, 28);
    const need = down.length * d + (up.length - 1) * u + ch;
    const room = H - top;
    if (need > room) { const f = Math.max(0.35, (room - ch) / (need - ch)); d *= f; u *= f; }
    down.forEach((c, i) => put(c, x(k), top + i * d, i, false, false, k));
    up.forEach((c, i) => put(c, x(k), top + down.length * d + i * u, down.length + i, true, true, k));
  });
  return { pos, cw, ch, x, top };
}

export default function Klondike() {
  const stats = useStats();
  const [prefs, setPrefs] = useState({ draw: 1, solvable: true });
  const [g, setG] = useState(null);
  const [over, setOver] = useState(false);
  const [size, setSize] = useState(null);
  const [tip, setTip] = useState(null);
  const [msg, setMsg] = useState("");
  const [menu, setMenu] = useState(false);
  const [auto, setAuto] = useState(false);
  const [fresh, setFresh] = useState(false); // just dealt, so animate it
  const [secs, setSecs] = useState(0);
  const past = useRef([]);
  const plan = useRef(null); // the win the last hint was heading for
  const board = useRef(null);
  const els = useRef({});
  const drag = useRef(null);
  const secsRef = useRef(0);
  secsRef.current = secs;

  const start = useCallback((p) => {
    past.current = []; plan.current = null;
    setG(K.newDeal(p.draw, p.solvable));
    setSecs(0); setOver(false); setTip(null); setMsg(""); setMenu(false); setAuto(false); setFresh(true);
  }, []);

  useEffect(() => {
    const p = load("solitaire:prefs", { draw: 1, solvable: true });
    setPrefs(p);
    const s = load("solitaire");
    if (s?.g) { past.current = s.past || []; setG(s.g); setSecs(s.secs || 0); setOver(!!s.over); }
    else { start(p); setFresh("late"); } // wait for the page curtain to lift
  }, [start]);

  const store = useCallback(() => { if (g) save("solitaire", { g, past: past.current, secs: secsRef.current, over }); }, [g, over]);
  useEffect(() => { store(); }, [store]);
  useEffect(() => {
    // Leaving the app mid-game keeps the clock where it was.
    window.addEventListener("pagehide", store);
    document.addEventListener("visibilitychange", store);
    return () => { store(); window.removeEventListener("pagehide", store); document.removeEventListener("visibilitychange", store); };
  }, [store]);

  const running = !!g && g.moves > 0 && !over && !menu;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => { if (!document.hidden) setSecs((s) => s + 1); }, 1000);
    return () => clearInterval(t);
  }, [running]);

  const ready = !!g;
  useLayoutEffect(() => {
    if (!ready) return;
    const fit = () => {
      // Offsets, not getBoundingClientRect: the page slides in as it opens.
      let top = 0;
      for (let el = board.current; el; el = el.offsetParent) top += el.offsetTop;
      const w = board.current.clientWidth, h = Math.max(360, window.innerHeight - top - 84);
      setSize((s) => (s?.w === w && s.h === h ? s : { w, h }));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(board.current);
    window.addEventListener("resize", fit);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); };
  }, [ready]);

  useEffect(() => {
    if (!g || over || !K.isWon(g)) return;
    setOver(true); setAuto(false);
    record({ id: g.id, game: "solitaire", draw: g.draw, won: true, secs: secsRef.current, moves: g.moves });
  }, [g, over]);

  const step = (n) => { past.current.push(g); setG(n); setTip(null); setMsg(""); };

  // Auto-finish plays one card at a time so you can watch them fly home.
  useEffect(() => {
    if (!auto || !g) return;
    const s = K.finish(g)?.[0];
    if (!s) { setAuto(false); return; }
    const t = setTimeout(() => { past.current.push(g); setG(s.draw ? K.drawStock(g) : K.move(g, s.c, s.to)); }, 90);
    return () => clearTimeout(t);
  }, [auto, g]);

  if (!g) return <div className="sol" />;

  const L = size && place(g, size.w, size.h);
  const canFinish = !auto && !over && !!K.finish(g);
  const busy = auto || over;

  const newGame = () => {
    // Walking away from a game you've started counts as a loss.
    if (!over && g.moves > 0) record({ id: g.id, game: "solitaire", draw: g.draw, won: false, secs, moves: g.moves });
    save("solitaire:prefs", prefs);
    start(prefs);
  };
  const undo = () => { if (past.current.length && !busy) { const moves = g.moves + 1; setG({ ...past.current.pop(), moves }); setTip(null); setMsg(""); } };
  const showHint = () => {
    const found = K.guide(g, plan.current);
    plan.current = found;
    const h = found.step;
    setTip(h);
    setMsg(found.sure ? "" : h ? "I can't find a win from here. This move is open, or undo a few." : "I can't find a win from here. Undo a few moves, or start a new deal.");
    setTimeout(() => setTip((t) => (t === h ? null : t)), 2500);
  };
  const tap = (c) => {
    if (busy) return;
    // Tapping the hinted card goes where the hint pointed.
    const to = tip?.c === c && K.canMove(g, c, tip.to) ? tip.to : K.bestSpot(g, c);
    if (to != null) return step(K.move(g, c, to));
    els.current[c]?.animate?.([{ translate: "0" }, { translate: "-5px" }, { translate: "5px" }, { translate: "0" }], { duration: 180 });
  };
  const turn = () => { if (!busy) { const n = K.drawStock(g); if (n !== g) step(n); } };

  /* Dragging moves the elements directly; React only hears about the drop. */
  const down = (e, c) => {
    if (busy || (e.pointerType === "mouse" && e.button) || drag.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { c, id: e.pointerId, x: e.clientX, y: e.clientY, cards: K.lifted(g, c), on: false };
  };
  const moveTo = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    d.dx = e.clientX - d.x; d.dy = e.clientY - d.y;
    if (!d.on && Math.hypot(d.dx, d.dy) < 7) return;
    d.on = true;
    d.cards.forEach((k, i) => {
      const el = els.current[k], p = L.pos[k];
      el.style.transition = "none"; el.style.zIndex = 500 + i;
      el.style.transform = `translate(${p.x + d.dx}px,${p.y + d.dy}px)`;
    });
  };
  const release = (e, dropped) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.on) { if (dropped) tap(d.c); return; }
    let to = null;
    if (dropped) {
      const mid = L.pos[d.c].x + d.dx + L.cw / 2, y = L.pos[d.c].y + d.dy;
      if (y < L.top - L.ch * 0.45 && K.canMove(g, d.c, "f")) to = "f";
      else to = [0, 1, 2, 3, 4, 5, 6].map((k) => [Math.abs(L.x(k) + L.cw / 2 - mid), k]).filter(([gap, k]) => gap < L.cw * 0.9 && K.canMove(g, d.c, k)).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
    }
    for (const k of d.cards) {
      const el = els.current[k], p = L.pos[k];
      el.style.transition = ""; el.style.zIndex = p.z + 1;
      el.style.transform = `translate(${p.x}px,${p.y}px)`;
    }
    if (to != null) step(K.move(g, d.c, to));
  };

  const rec = stats.solitaire[`draw${g.draw}`];
  return (
    <div className="sol">
      <div className="gbar">
        <span className="gbar-n">{clock(secs)}</span>
        <span className="gbar-s">{g.moves} move{g.moves === 1 ? "" : "s"}</span>
        <button className="btn small" onClick={() => setMenu(!menu)} aria-expanded={menu}>New</button>
      </div>

      {menu && (
        <section className="card gmenu">
          <div className="gpick" role="group" aria-label="Cards to draw">
            {[1, 3].map((d) => <button key={d} className={"chip big-chip" + (prefs.draw === d ? " on" : "")} aria-pressed={prefs.draw === d} onClick={() => setPrefs({ ...prefs, draw: d })}>Draw {d}</button>)}
          </div>
          <label className="row-between"><span>Only deals that can be won</span>
            <input type="checkbox" checked={prefs.solvable} onChange={(e) => setPrefs({ ...prefs, solvable: e.target.checked })} />
          </label>
          <p className="gnote">{recordLine(stats.solitaire[`draw${prefs.draw}`])}</p>
          {!over && g.moves > 0 && <p className="gnote">This game will count as a loss.</p>}
          <div className="gbtns"><button className="btn" onClick={() => setMenu(false)}>Keep playing</button><button className="btn primary" onClick={newGame}>Deal</button></div>
        </section>
      )}

      <div className="sol-board" ref={board} style={{ height: size?.h, "--cw": L ? `${L.cw}px` : 0 }}>
        {L && <Fragment key={g.id}>
          {[0, 1, 2, 3].map((s) => <span key={s} className={"slot" + (tip?.to === "f" && suit(tip.c) === s ? " tip" : "")} style={{ transform: `translate(${L.x(s)}px,0)` }}><Pip s={s} /></span>)}
          {[0, 1, 2, 3, 4, 5, 6].map((k) => <span key={k} className={"slot" + (tip?.to === k ? " tip" : "")} style={{ transform: `translate(${L.x(k)}px,${L.top}px)` }} />)}
          <button className={"slot stock" + (tip?.draw ? " tip" : "")} style={{ transform: `translate(${L.x(6)}px,0)` }} onClick={turn}
            aria-label={g.stock.length ? `Draw, ${g.stock.length} left` : g.waste.length ? "Turn the pile back over" : "Stock is empty"}>
            {!g.stock.length && g.waste.length > 0 && <span aria-hidden="true">↻</span>}
          </button>
          {Object.keys(L.pos).map(Number).map((c) => {
            const p = L.pos[c];
            const hot = tip && (tip.c === c || (typeof tip.to === "number" && g.tab[tip.to].up.at(-1) === c));
            const style = { transform: `translate(${p.x}px,${p.y}px)`, zIndex: p.z + 1 };
            // Deal along the rows, the way you would by hand.
            const dealt = fresh && g.moves === 0 && p.k != null;
            if (dealt) Object.assign(style, { "--dx": `${L.x(6) - p.x}px`, "--dy": `${-p.y}px`, "--lag": fresh === "late" ? "800ms" : "0ms", "--i": p.z * 7 - (p.z * (p.z + 1)) / 2 + p.k });
            const ref = (el) => { els.current[c] = el; };
            return p.up && p.live ? (
              <button key={c} ref={ref} className={"pc sol-card" + (hot ? " tip" : "") + (dealt ? " dealt" : "")} style={style} aria-label={cardLabel(c)}
                onPointerDown={(e) => down(e, c)} onPointerMove={moveTo} onPointerUp={(e) => release(e, true)} onPointerCancel={(e) => release(e, false)}
                onClick={(e) => { if (e.detail === 0) tap(c); }}><Face c={c} /></button>
            ) : (
              <span key={c} ref={ref} className={"pc sol-card still" + (p.up ? "" : " back") + (dealt ? " dealt" : "") + (tip?.draw && g.stock.at(-1) === c ? " tip" : "")} style={style} aria-hidden="true">{p.up && <Face c={c} />}</span>
            );
          })}
        </Fragment>}
        {over && (
          <div className="gwin" role="status">
            <div className="big">You won</div>
            <p>{clock(secs)} · {g.moves} moves</p>
            <p>{rec ? `${rec.streak} in a row · ${pct(rec.won, rec.played)} won` : ""}</p>
            <button className="btn primary" onClick={newGame}>Deal again</button>
          </div>
        )}
      </div>

      <div className="gdock">
        {msg && <p className="gmsg" role="status">{msg}</p>}
        <button className="btn" onClick={undo} disabled={busy || !past.current.length}>Undo</button>
        {canFinish ? <button className="btn primary saber" onClick={() => setAuto(true)}>Finish</button> : <button className="btn" onClick={showHint} disabled={busy}>Hint</button>}
      </div>
    </div>
  );
}
