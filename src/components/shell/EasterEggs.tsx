'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Hidden extras, site-wide:
 *  - Konami code (↑↑↓↓←→←→BA) or typing "roxie": Roxie sprints across the bottom of the screen.
 *  - Typing "airplane": a paper airplane loops across the page.
 *  - Typing "fore": a golf ball gets shanked across the screen.
 *  - Tapping the footer's "Built in Utah" line five times fast (phones have no keyboard): cycles the three.
 *  - A note in the dev console for anyone who opens it.
 * With prefers-reduced-motion, each egg shows as a still toast instead.
 */

const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
const WORDS = { roxie: 'roxie', airplane: 'airplane', fore: 'fore' } as const;
type Egg = 'roxie' | 'airplane' | 'fore';

const TOAST: Record<Egg, string> = {
  roxie: 'Roxie says hi. She is a husky rottweiler mix and she runs the house.',
  airplane: 'Cleared for takeoff. Friends call me Airplane.',
  fore: 'FORE! That one is headed for the parking lot.',
};

function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}

/** Roxie, same drawing as the About-page trail, facing right. */
function Roxie() {
  return (
    <svg viewBox="-16 -32 40 34" width={120} height={102} className="overflow-visible" aria-hidden>
      <ellipse cx={1} cy={0.5} rx={13} ry={3} fill="#000" opacity={0.3} />
      <g className="egg-leg egg-leg-b">
        <line x1={-8} y1={-10} x2={-9} y2={-0.8} stroke="#0d0f10" strokeWidth={2.8} strokeLinecap="round" />
        <circle cx={-8.6} cy={-0.9} r={1.7} fill="#9a6a3c" />
      </g>
      <g className="egg-leg egg-leg-a" style={{ transformOrigin: '7px -10px' }}>
        <line x1={7} y1={-10} x2={7.5} y2={-0.8} stroke="#0d0f10" strokeWidth={2.6} strokeLinecap="round" />
        <circle cx={7.9} cy={-0.9} r={1.6} fill="#9a6a3c" />
      </g>
      <g className="egg-tail">
        <path d="M -10.5 -14 Q -16 -17 -15.5 -23" fill="none" stroke="#17191b" strokeWidth={2.6} strokeLinecap="round" />
      </g>
      <path d="M -11.5 -13.5 Q -11 -19 -3 -18.6 L 8 -18.4 Q 12.5 -17.5 12 -12.5 Q 11 -8.2 5 -8.4 L -6 -8 Q -11.8 -8 -11.5 -13.5 Z" fill="#17191b" />
      <path d="M 8.5 -12 Q 12.4 -12.5 11.6 -9.6 Q 9.5 -8 6 -8.4 Z" fill="#a8743f" />
      <path d="M 8 -16 L 11 -21 L 14.5 -17.5 Z" fill="#17191b" />
      <ellipse cx={13.4} cy={-20.2} rx={4.9} ry={4.4} fill="#17191b" />
      <path d="M 9.6 -23.4 L 9.2 -29.6 L 13.4 -24.6 Z" fill="#17191b" />
      <path d="M 12.6 -24.2 L 13.6 -29.8 L 16.6 -23.6 Z" fill="#0d0f10" />
      <path d="M 15.2 -21.2 L 21.6 -20.4 Q 22.6 -18.6 21.2 -17.4 L 15 -16.6 Z" fill="#a8743f" />
      <circle cx={21.7} cy={-19.6} r={1.15} fill="#0d0f10" />
      <circle cx={15} cy={-21.8} r={0.75} fill="#a8743f" />
      <circle cx={15.6} cy={-20.9} r={0.6} fill="#f4f1e6" />
      <path d="M 9.5 -17.2 Q 12 -15.4 14.6 -16.4" fill="none" stroke="#ff5fa2" strokeWidth={1.5} strokeLinecap="round" />
      <circle cx={12.2} cy={-14.9} r={0.95} fill="#ffd23f" />
      <g className="egg-leg egg-leg-b" style={{ transformOrigin: '7px -10px' }}>
        <line x1={7} y1={-10} x2={7.5} y2={-0.8} stroke="#17191b" strokeWidth={2.8} strokeLinecap="round" />
        <circle cx={8} cy={-0.9} r={1.7} fill="#a8743f" />
      </g>
      <g className="egg-leg egg-leg-a">
        <line x1={-8} y1={-10} x2={-9} y2={-0.8} stroke="#17191b" strokeWidth={3.2} strokeLinecap="round" />
        <circle cx={-8.6} cy={-0.9} r={1.8} fill="#a8743f" />
      </g>
    </svg>
  );
}

const CSS = `
.egg-leg{transform-box:view-box;transform-origin:-8px -10px;animation:egg-gallop .32s ease-in-out infinite alternate}
.egg-leg-b{animation-delay:-.16s}
.egg-tail{transform-box:view-box;transform-origin:-10.5px -14px;animation:egg-wag .2s ease-in-out infinite alternate}
.egg-bob{animation:egg-bob .16s ease-in-out infinite alternate}
@keyframes egg-gallop{from{transform:rotate(-32deg)}to{transform:rotate(32deg)}}
@keyframes egg-wag{from{transform:rotate(-14deg)}to{transform:rotate(18deg)}}
@keyframes egg-bob{from{transform:translateY(0)}to{transform:translateY(-6px)}}
@media (prefers-reduced-motion: reduce){.egg-leg,.egg-tail,.egg-bob{animation:none}}
`;

function RoxieRun({ onDone }: { onDone: () => void }) {
  return (
    <motion.div
      className="fixed bottom-4 left-0 z-[70]"
      initial={{ x: '-140px' }}
      animate={{ x: 'calc(100vw + 40px)' }}
      transition={{ duration: 3.2, ease: 'linear' }}
      onAnimationComplete={onDone}
      style={{ filter: 'drop-shadow(0 0 1px rgba(219,234,214,.9)) drop-shadow(0 0 10px rgba(201,219,195,.35))' }}
    >
      <div className="egg-bob">
        <Roxie />
      </div>
    </motion.div>
  );
}

function PlaneFlight({ onDone }: { onDone: () => void }) {
  // A loop-the-loop drawn in a 1000×600 box stretched over the viewport.
  const d = 'M -60 470 C 220 420 360 300 470 230 C 600 150 720 170 700 280 C 680 380 520 360 540 260 C 560 160 800 110 1080 60';
  return (
    <motion.svg
      className="pointer-events-none fixed inset-0 z-[70] h-full w-full"
      viewBox="0 0 1000 600"
      preserveAspectRatio="none"
      aria-hidden
      initial={{ opacity: 1 }}
      animate={{ opacity: [1, 1, 0] }}
      transition={{ duration: 3.6, times: [0, 0.85, 1] }}
      onAnimationComplete={onDone}
    >
      <motion.path
        d={d}
        fill="none"
        stroke="#d5cbb5"
        strokeWidth={1.6}
        strokeDasharray="5 7"
        vectorEffect="non-scaling-stroke"
        opacity={0.6}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 2.6, ease: [0.45, 0, 0.55, 1] }}
      />
      <path id="egg-plane-path" d={d} fill="none" />
      <g>
        <path d="M0 0 L26 9 L0 18 L6 9 Z M6 9 L26 9 L9 14 Z" transform="translate(-13 -9) scale(1.4)" fill="#dbead6" />
        <animateMotion dur="2.6s" fill="freeze" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.45 0 0.55 1">
          <mpath href="#egg-plane-path" />
        </animateMotion>
      </g>
    </motion.svg>
  );
}

function GolfShot({ onDone }: { onDone: () => void }) {
  return (
    <>
      <motion.div
        className="pointer-events-none fixed left-0 top-0 z-[70] h-5 w-5 rounded-full bg-[#f4f1e6]"
        style={{ boxShadow: 'inset -3px -3px 0 rgba(0,0,0,.18), 0 0 12px rgba(244,241,230,.5)' }}
        initial={{ x: '8vw', y: '92vh', scale: 1 }}
        animate={{ x: ['8vw', '45vw', '92vw', '104vw'], y: ['92vh', '8vh', '55vh', '40vh'], scale: [1, 0.55, 0.8, 0.7], rotate: 720 }}
        transition={{ duration: 1.9, ease: 'easeOut', times: [0, 0.45, 0.85, 1] }}
        onAnimationComplete={onDone}
      />
      <motion.div
        className="pointer-events-none fixed left-1/2 top-1/3 z-[70] -translate-x-1/2 font-headline text-7xl italic text-primary md:text-9xl"
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.6, 1.1, 1, 1] }}
        transition={{ duration: 1.6, times: [0, 0.2, 0.75, 1] }}
        aria-hidden
      >
        FORE!
      </motion.div>
    </>
  );
}

export default function EasterEggs() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState<{ id: number; egg: Egg }[]>([]);
  const [toast, setToast] = useState<{ id: number; egg: Egg } | null>(null);
  const keys = useRef<string[]>([]);
  const typed = useRef('');
  const nextId = useRef(0);

  const fire = useCallback((egg: Egg) => {
    const id = ++nextId.current;
    setToast({ id, egg });
    if (!reduce) setActive((a) => (a.some((x) => x.egg === egg) ? a : [...a, { id, egg }]));
  }, [reduce]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast((cur) => (cur?.id === toast.id ? null : cur)), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const k = e.key.toLowerCase();

      keys.current = [...keys.current, k].slice(-KONAMI.length);
      if (keys.current.join() === KONAMI.join()) {
        keys.current = [];
        fire('roxie');
        return;
      }

      if (k.length !== 1 || k < 'a' || k > 'z') return;
      typed.current = (typed.current + k).slice(-12);
      for (const egg of Object.keys(WORDS) as Egg[]) {
        if (typed.current.endsWith(WORDS[egg])) {
          typed.current = '';
          fire(egg);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fire]);

  // Touch devices: five quick taps on the footer tagline, cycling through the eggs.
  useEffect(() => {
    const order: Egg[] = ['roxie', 'airplane', 'fore'];
    let taps: number[] = [];
    let turn = 0;
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement | null)?.closest?.('[data-egg="tap"]')) return;
      const now = Date.now();
      taps = [...taps.filter((t) => now - t < 2000), now];
      if (taps.length >= 5) {
        taps = [];
        fire(order[turn++ % order.length]);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [fire]);

  // One note for the people who open devtools.
  useEffect(() => {
    const w = window as Window & { __jettConsole?: boolean };
    if (w.__jettConsole) return;
    w.__jettConsole = true;
    console.log(
      '%c✈ Hey, you opened the console.',
      'font: 600 16px/1.4 Georgia, serif; color: #c9dbc3; background: #141c14; padding: 8px 12px; border-radius: 6px;',
    );
    console.log(
      "%cI'm Jett. I build marketing systems and the AI that runs them. If you're poking around in here, we should probably talk: jettiverson.com/contact\n\nA few things are hidden on this site. Try the Konami code, or just type \"airplane\" or \"fore\" anywhere.",
      'font: 13px/1.5 system-ui, sans-serif; color: #c7ccc3;',
    );
  }, []);

  const remove = (id: number) => setActive((a) => a.filter((x) => x.id !== id));

  return (
    <>
      <style>{CSS}</style>
      <AnimatePresence>
        {active.map(({ id, egg }) =>
          egg === 'roxie' ? (
            <RoxieRun key={id} onDone={() => remove(id)} />
          ) : egg === 'airplane' ? (
            <PlaneFlight key={id} onDone={() => remove(id)} />
          ) : (
            <GolfShot key={id} onDone={() => remove(id)} />
          ),
        )}
      </AnimatePresence>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-24 z-[71] flex justify-center px-4">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0.15 : 0.35 }}
              className="flex items-center gap-3 rounded-full border border-white/10 bg-surface-container-lowest/90 py-2 pl-2 pr-5 text-sm text-on-surface shadow-soft backdrop-blur"
            >
              {toast.egg === 'roxie' && reduce ? (
                <span className="-my-4 -ml-2 scale-[.55]">
                  <Roxie />
                </span>
              ) : (
                <span className="material-symbols-outlined rounded-full bg-primary-container p-1.5 text-base text-primary">
                  {toast.egg === 'roxie' ? 'pets' : toast.egg === 'airplane' ? 'flight' : 'sports_golf'}
                </span>
              )}
              {TOAST[toast.egg]}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
