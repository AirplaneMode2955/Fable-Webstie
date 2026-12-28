import { memo } from "react";

/* A walnut cribbage board: one continuous track of 120 holes that doubles back
   twice, plus the finishing hole. Lane 0 is you, lane 1 the computer. */
const ROW = 36, TURN = 6, R = 19, LANE = 5.7, LEFT = 36, TOP = 22, STEP = 7.55, FIVE = 2.2;
const along = (i) => LEFT + i * STEP + Math.floor(i / 5) * FIVE;
const RIGHT = along(ROW - 1);

// Centre line position and sideways direction for hole n (1-120).
function centre(n) {
  let i = n - 1;
  if (i < ROW) return [along(i), TOP, 0, -1];
  i -= ROW;
  const angle = (k) => (-0.5 + (k + 1) / (TURN + 1)) * Math.PI;
  if (i < TURN) { const a = angle(i); return [RIGHT + R * Math.cos(a), TOP + R + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }
  i -= TURN;
  if (i < ROW) return [along(ROW - 1 - i), TOP + 2 * R, 0, 1];
  i -= ROW;
  if (i < TURN) { const a = angle(i); return [LEFT - R * Math.cos(a), TOP + 3 * R + R * Math.sin(a), Math.cos(a), -Math.sin(a)]; }
  return [along(i - TURN), TOP + 4 * R, 0, -1];
}

const FINISH = [RIGHT + 15, TOP + 4 * R];
function hole(who, n) {
  if (n >= 121) return FINISH;
  const side = who === 0 ? LANE : -LANE;
  // The two pegs wait behind the first hole.
  if (n <= 0) return [LEFT - (n < 0 ? 18 : 10), TOP - side];
  const [x, y, nx, ny] = centre(n);
  return [Math.round((x + nx * side) * 10) / 10, Math.round((y + ny * side) * 10) / 10];
}

const NUMS = [...Array(120).keys()].map((i) => i + 1);
const lanePath = (who) => "M" + NUMS.map((n) => hole(who, n).join(" ")).join("L");
const W = 362, H = TOP * 2 + 4 * R;

const Wood = memo(function Wood() {
  const [sx, sy] = centre(90);
  return (
    <>
      <defs>
        <linearGradient id="walnut" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stopColor="#7a4f31" /><stop offset="0.35" stopColor="#5f3b23" /><stop offset="0.7" stopColor="#6d452a" /><stop offset="1" stopColor="#4a2c19" />
        </linearGradient>
        <filter id="grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.009 0.16" numOctaves="4" seed="11" />
          <feColorMatrix values="0 0 0 0 0.13  0 0 0 0 0.065  0 0 0 0 0.03  0 0 0 3.4 -1.45" />
        </filter>
        <clipPath id="plank"><rect width={W} height={H} rx="16" /></clipPath>
      </defs>
      <g clipPath="url(#plank)">
        <rect width={W} height={H} fill="url(#walnut)" />
        <rect width={W} height={H} filter="url(#grain)" />
      </g>
      <rect x="1" y="1" width={W - 2} height={H - 2} rx="15" fill="none" stroke="#b98a5f" strokeOpacity="0.55" strokeWidth="1.2" />
      <rect x="4" y="4" width={W - 8} height={H - 8} rx="12" fill="none" stroke="#1f1008" strokeOpacity="0.5" strokeWidth="1" />
      {[0, 1].map((who) => <path key={who} d={lanePath(who)} fill="none" stroke="#e8c79a" strokeOpacity="0.2" strokeWidth="7" strokeLinejoin="round" />)}
      {/* Skunk line, between 90 and 91. */}
      <line x1={sx + STEP / 2 + 1} x2={sx + STEP / 2 + 1} y1={sy - 11} y2={sy + 11} stroke="#f0d3a8" strokeWidth="1.2" />
      {[0, 1].flatMap((who) => [-1, 0, ...NUMS].map((n) => { const [x, y] = hole(who, n); return <circle key={who + "_" + n} cx={x} cy={y} r="1.8" fill="#180b04" stroke="#c99b6c" strokeOpacity="0.45" strokeWidth="0.5" />; }))}
      <circle cx={FINISH[0]} cy={FINISH[1]} r="3" fill="#180b04" stroke="#f0d3a8" strokeWidth="1" />
    </>
  );
});

export default function CribBoard({ scores, back }) {
  return (
    <svg className="cboard" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`You ${scores[0]}, computer ${scores[1]}, first to 121`}>
      <Wood />
      {[0, 1].map((who) => [back[who] || (scores[who] ? 0 : -1), scores[who]].map((n, i) => {
        const [x, y] = hole(who, n);
        return (
          <g key={who + "p" + i} className={`peg p${who}`} style={{ transform: `translate(${x}px,${y}px)` }}>
            <ellipse cx="1.4" cy="2" rx="4.2" ry="3.8" fill="#000" opacity="0.45" />
            <circle r="4" /><circle cx="-1.2" cy="-1.3" r="1.3" fill="#fff" opacity="0.75" />
          </g>
        );
      }))}
    </svg>
  );
}
