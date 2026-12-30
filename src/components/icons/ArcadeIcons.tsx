/**
 * Full-color, transparent-background icons for each Arcade game — one hand-drawn
 * SVG per slug, keyed by ArcadeGame['slug']. Deliberately saturated so they pop
 * against the dark cards, unlike the neutral Material Symbols glyphs elsewhere
 * on the site.
 */
import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function CakeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <ellipse cx="32" cy="55" rx="21" ry="4" fill="#C77DA0" opacity="0.35" />
      <rect x="14" y="38" width="36" height="15" rx="3" fill="#FF6FA5" />
      <path
        d="M14 40c2-3 4-3 6 0s4 3 6 0 4-3 6 0 4 3 6 0 4-3 6 0 4 3 6 0v-4H14v4z"
        fill="#FFE8C2"
      />
      <circle cx="20" cy="46" r="1.8" fill="#5B8DEF" />
      <circle cx="30" cy="48" r="1.8" fill="#FFD23F" />
      <circle cx="40" cy="46" r="1.8" fill="#3DAA57" />
      <circle cx="46" cy="49" r="1.8" fill="#5B8DEF" />
      <rect x="29" y="16" width="6" height="16" rx="2" fill="#FFFFFF" />
      <rect x="29" y="22" width="6" height="4" fill="#E63946" />
      <path d="M32 6c3 4 3 7 0 10-3-3-3-6 0-10z" fill="#FF7A00" />
      <path d="M32 10c1.6 2 1.6 3.6 0 5.4-1.6-1.8-1.6-3.4 0-5.4z" fill="#FFD23F" />
    </svg>
  );
}

/** Roxie's head: floppy ears, tan cheeks and brows, pink collar, teal tag. */
function RoxieIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <path d="M20 44h24l3 12H17z" fill="#2C2430" />
      <path d="M18 46q14 8 28 0" stroke="#FF8FB3" strokeWidth="5" strokeLinecap="round" />
      <circle cx="32" cy="56" r="4" fill="#2FA7A0" />
      <path d="M32 8c13 0 18 9 18 20S43 47 32 47 14 39 14 28 19 8 32 8z" fill="#3A3040" />
      <path d="M18 12C8 13 5 24 8 36c5 4 10-1 12-9s4-15-2-15zM46 12c10 1 13 12 10 24-5 4-10-1-12-9s-4-15 2-15z" fill="#1F1923" />
      <path d="M32 27c4 0 5 4 9 6s2 13-9 13-13-11-9-13 5-6 9-6z" fill="#E09A55" />
      <circle cx="25" cy="18.5" r="2.4" fill="#E09A55" />
      <circle cx="39" cy="18.5" r="2.4" fill="#E09A55" />
      <circle cx="25" cy="25" r="3" fill="#fff" />
      <circle cx="39" cy="25" r="3" fill="#fff" />
      <circle cx="25.5" cy="25.4" r="2" fill="#17121A" />
      <circle cx="38.5" cy="25.4" r="2" fill="#17121A" />
      <ellipse cx="32" cy="33" rx="4" ry="3" fill="#17121A" />
      <path d="M29.5 40h5v4a2.5 2.5 0 01-5 0z" fill="#FF7F93" />
    </svg>
  );
}

function ChessIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <rect x="18" y="50" width="28" height="6" rx="2" fill="#2D2A26" />
      <path d="M22 50l4-16h12l4 16H22z" fill="#F2C94C" />
      <ellipse cx="32" cy="30" rx="12" ry="10" fill="#F2C94C" />
      <rect x="21" y="22" width="22" height="6" rx="2" fill="#E8B33D" />
      <circle cx="32" cy="16" r="5.5" fill="#5B8DEF" />
      <rect x="30" y="4" width="4" height="11" rx="1" fill="#5B8DEF" />
      <rect x="26.5" y="7.5" width="11" height="4" rx="1" fill="#5B8DEF" />
    </svg>
  );
}

function MiniBoardIcon(props: IconProps) {
  const cells = [];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++)
      cells.push(
        <rect key={`${r}-${c}`} x={10 + c * 8.8} y={10 + r * 8.8} width="8.8" height="8.8" fill={(r + c) % 2 === 0 ? '#8B4A2B' : '#F2A65A'} />
      );
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <rect x="6" y="6" width="52" height="52" rx="6" fill="#4A2C1A" />
      {cells}
      <path d="M27 46h14l-1.5-5H40c0-6-2-11-7-14l-4.5-3-1 3.5c-2 1-4 3.5-4.5 6l3.5 1 3-2.5-.5 4-4 4.5L27 46z" fill="#F7E7C6" stroke="#2D2A26" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** A toppled king with the "??" chess notation gives a blunder. */
function BlunderIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <ellipse cx="32" cy="55" rx="25" ry="4" fill="#2D2A26" opacity="0.35" />
      <g transform="rotate(78 32 40)">
        <path d="M23 60l4-22h10l4 22z" fill="#F2C94C" />
        <rect x="20" y="57" width="24" height="7" rx="2" fill="#C98F22" />
        <path d="M23 38c-4-8 2-12 9-8 7-4 13 0 9 8z" fill="#F2C94C" />
        <path d="M30.5 16h3v4h4v3h-4v7h-3v-7h-4v-3h4z" fill="#E8B33D" />
      </g>
      <path d="M36 11c0-9 13-8 12 0-.5 4-5 4-5 9M51 11c0-9 13-8 12 0-.5 4-5 4-5 9" stroke="#E63946" strokeWidth="4" strokeLinecap="round" transform="translate(-6 3)" />
      <circle cx="37" cy="29.5" r="2.5" fill="#E63946" />
      <circle cx="52" cy="29.5" r="2.5" fill="#E63946" />
    </svg>
  );
}

/** A crowned queen with the teal "!!" chess notation gives a brilliant move. */
function BrilliantIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <ellipse cx="28" cy="58" rx="20" ry="3.5" fill="#2D2A26" opacity="0.35" />
      <path d="M13 50L7 25l10 9 2-16 9 14 9-14 2 16 10-9-6 25z" fill="#F2C94C" />
      <rect x="11" y="49" width="34" height="8" rx="2" fill="#C98F22" />
      <g fill="#E8B33D">
        <circle cx="7" cy="24" r="3" />
        <circle cx="19" cy="17" r="3" />
        <circle cx="37" cy="17" r="3" />
        <circle cx="49" cy="24" r="3" />
      </g>
      <circle cx="48" cy="15" r="13" fill="#1BACA6" />
      <path d="M43.5 8v8.5M52.5 8v8.5" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="43.5" cy="21.5" r="2.1" fill="#fff" />
      <circle cx="52.5" cy="21.5" r="2.1" fill="#fff" />
    </svg>
  );
}

function FairwayBoardIcon(props: IconProps) {
  // 5x5 board with water on the middle rank and two bunkers, plus a pin
  const water = new Set(['2-1', '2-3']);
  const sand = new Set(['0-3', '4-0']);
  const cells = [];
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++) {
      const k = `${r}-${c}`;
      const fill = water.has(k) ? '#3F8FB0' : sand.has(k) ? '#E3C98F' : (r + c) % 2 === 0 ? '#8B4A2B' : '#F2A65A';
      cells.push(<rect key={k} x={8 + c * 9.6} y={8 + r * 9.6} width="9.6" height="9.6" fill={fill} />);
    }
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <rect x="4" y="4" width="56" height="56" rx="6" fill="#4A2C1A" />
      {cells}
      <rect x="43" y="10" width="2.4" height="24" rx="1.2" fill="#FFFFFF" />
      <path d="M45.4 11l10 4-10 4v-8z" fill="#E63946" />
      <circle cx="44.2" cy="34" r="2.6" fill="#2D2A26" />
    </svg>
  );
}

function GauntletIcon(props: IconProps) {
  // a shield with a knight on it and three rising round pips
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <path d="M32 5l21 7v15c0 14-9 25-21 31C20 52 11 41 11 27V12l21-7z" fill="#4A2C1A" stroke="#C9A96E" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M25 44h14l-1.3-4.5H39c0-5.5-1.8-10-6.3-12.6l-4-2.7-.9 3.1c-1.8.9-3.6 3.1-4 5.4l3.1.9 2.7-2.2-.4 3.6-3.6 4L25 44z" fill="#F7E7C6" stroke="#2D2A26" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="22" cy="17" r="2.6" fill="#7FD493" />
      <circle cx="32" cy="14" r="2.6" fill="#F2C94C" />
      <circle cx="42" cy="17" r="2.6" fill="#E2725B" />
    </svg>
  );
}

function GolfFlagIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <ellipse cx="32" cy="51" rx="26" ry="10" fill="#3DAA57" />
      <ellipse cx="25" cy="47" rx="13" ry="4.5" fill="#59C36A" opacity="0.7" />
      <rect x="16.5" y="9" width="3" height="42" rx="1.5" fill="#FFFFFF" />
      <path d="M19.5 11l17 7-17 7V11z" fill="#E63946" />
      <circle cx="47" cy="45" r="5.5" fill="#FFFFFF" stroke="#D8D8D8" strokeWidth="1" />
      <circle cx="45" cy="43" r="0.8" fill="#D8D8D8" />
      <circle cx="49" cy="44" r="0.8" fill="#D8D8D8" />
      <circle cx="47" cy="47" r="0.8" fill="#D8D8D8" />
    </svg>
  );
}

function SoccerBadgeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <ellipse cx="28" cy="51" rx="24" ry="9" fill="#2E9E64" />
      <circle cx="26" cy="32" r="16" fill="#FFFFFF" stroke="#2D2A26" strokeWidth="1.4" />
      <path
        d="M26 22l6 4.4-2.3 7h-7.4L20 26.4 26 22z"
        fill="#2D2A26"
      />
      <path d="M14 30l4.6-1.4 2 6.2-3.6 2.8L14 30z" fill="#2D2A26" />
      <path d="M38 30l-4.6-1.4-2 6.2 3.6 2.8L38 30z" fill="#2D2A26" />
      <circle cx="47" cy="19" r="8" fill="#F2C94C" />
      <path
        d="M47 14l1.5 3.2 3.5.4-2.6 2.4.7 3.5-3.1-1.8-3.1 1.8.7-3.5-2.6-2.4 3.5-.4L47 14z"
        fill="#FFFFFF"
      />
      <path d="M42 25l-2 6 5-2.5z" fill="#E63946" />
      <path d="M52 25l2 6-5-2.5z" fill="#E63946" />
    </svg>
  );
}

function SignatureIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <rect x="10" y="12" width="34" height="42" rx="3" fill="#FFE8C2" transform="rotate(-4 27 33)" />
      <path
        d="M16 38c4-6 7-6 10-1s6 5 9-1 6-7 9-2"
        stroke="#5B8DEF"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        transform="rotate(-4 27 33)"
      />
      <path
        d="M16 46h20"
        stroke="#E8B33D"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.5"
        transform="rotate(-4 27 33)"
      />
      <g transform="rotate(45 46 20)">
        <rect x="42" y="4" width="8" height="26" rx="3" fill="#8E7CC3" />
        <path d="M42 30h8l-4 8-4-8z" fill="#F2C94C" />
        <circle cx="46" cy="39" r="1.6" fill="#2D2A26" />
      </g>
    </svg>
  );
}

function TerrariumIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <path
        d="M18 24c0-2 1-3 3-3h22c2 0 3 1 3 3v24c0 4-3 8-8 8H26c-5 0-8-4-8-8V24z"
        fill="#BEE3F8"
        opacity="0.35"
        stroke="#8FCFEA"
        strokeWidth="2"
      />
      <rect x="19" y="10" width="26" height="7" rx="2" fill="#8FCFEA" />
      <rect x="23" y="6" width="18" height="5" rx="1.5" fill="#6FB9DE" />
      <ellipse cx="32" cy="48" rx="13" ry="4.5" fill="#8B5E3C" />
      <path
        d="M32 47c0-10-6-14-6-22"
        stroke="#2E9E64"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M26 25c-3-2-3-6-1-9 4 1 6 5 5 9-1 2-2 2-4 0z" fill="#3DAA57" />
      <path
        d="M32 40c2-7 8-9 9-15"
        stroke="#2E9E64"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M40 22c3-1 5-5 4-8-4 0-7 3-7 7 0 2 1 2 3 1z" fill="#59C36A" />
      <rect x="21" y="43" width="3" height="3" fill="#F2C94C" />
      <rect x="40" y="45" width="3" height="3" fill="#E63946" />
      <rect x="30" y="46" width="3" height="3" fill="#5B8DEF" />
    </svg>
  );
}

function GolfPuttIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <ellipse cx="32" cy="51" rx="26" ry="10" fill="#8BC34A" />
      <ellipse cx="40" cy="49" rx="5" ry="2.4" fill="#1B1B1B" />
      <path
        d="M22 45c4-1 8-1.5 12-2"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeDasharray="2 3"
        strokeLinecap="round"
        opacity="0.7"
      />
      <circle cx="17" cy="44" r="5" fill="#FFFFFF" stroke="#D8D8D8" strokeWidth="1" />
      <g transform="rotate(35 40 30)">
        <rect x="38" y="10" width="2.6" height="30" rx="1.3" fill="#5A5A5A" />
        <rect x="34" y="8" width="10" height="6" rx="1.5" fill="#B0B0B0" />
      </g>
    </svg>
  );
}

function TrophyIcon(props: IconProps) {
  const grid = [
    '..GGGG..',
    '.GGGGGG.',
    'HGGGGGGH',
    'HGGDDGGH',
    '..GDDG..',
    '...GG...',
    '..RRRR..',
    '.BBBBBB.',
    'BBBBBBBB',
  ];
  const colors: Record<string, string> = {
    G: '#F2C94C',
    D: '#C9971F',
    H: '#E8B33D',
    R: '#E63946',
    B: '#5B8DEF',
  };
  const unit = 6.4;
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      {grid.flatMap((row, y) =>
        row.split('').map((cell, x) =>
          cell === '.' ? null : (
            <rect
              key={`${x}-${y}`}
              x={x * unit + 3}
              y={y * unit + 4}
              width={unit}
              height={unit}
              fill={colors[cell]}
            />
          )
        )
      )}
    </svg>
  );
}

/** Pixel stick golfer at the top of his swing, with the flag in the distance. */
function RetroOpenIcon(props: IconProps) {
  const px: [number, number, number, number, string][] = [
    [4, 52, 56, 8, '#4CA846'], [4, 52, 56, 3, '#7FDC6A'],
    [48, 20, 2, 32, '#FFF3D6'], [50, 20, 10, 4, '#F0505A'], [50, 24, 6, 3, '#C83848'],
    [22, 8, 12, 4, '#F0505A'], [22, 12, 18, 3, '#C83848'], [22, 15, 12, 6, '#F4E6D0'],
    [18, 22, 10, 15, '#F0505A'], [12, 22, 6, 4, '#F4E6D0'], [9, 16, 4, 8, '#F4E6D0'],
    [11, 11, 3, 5, '#DFE6F4'], [14, 6, 3, 5, '#DFE6F4'], [16, 3, 5, 4, '#AAB4CC'],
    [18, 37, 4, 14, '#F4E6D0'], [24, 37, 4, 14, '#D8C8B0'], [18, 50, 7, 3, '#FFFFFF'], [26, 49, 7, 3, '#FFFFFF'],
    [38, 48, 4, 4, '#FFFFFF'],
  ];
  return (
    <svg viewBox="0 0 64 64" fill="none" shapeRendering="crispEdges" {...props}>
      {px.map(([x, y, width, height, fill], i) => (
        <rect key={i} x={x} y={y} width={width} height={height} fill={fill} />
      ))}
    </svg>
  );
}

function CribBoardIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <rect x="4" y="18" width="56" height="28" rx="6" fill="#7A4F31" />
      <rect x="4" y="18" width="56" height="28" rx="6" stroke="#B98A5F" strokeWidth="1.5" />
      {[12, 20, 28, 36, 44, 52].flatMap((x) =>
        [26, 38].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" fill="#180B04" />)
      )}
      <circle cx="36" cy="26" r="4.2" fill="#38BDF8" />
      <circle cx="20" cy="26" r="4.2" fill="#38BDF8" />
      <circle cx="44" cy="38" r="4.2" fill="#FFE9C7" />
      <circle cx="28" cy="38" r="4.2" fill="#FFE9C7" />
    </svg>
  );
}

function PlayingCardsIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <g transform="rotate(-12 26 36)">
        <rect x="10" y="14" width="28" height="40" rx="4" fill="#2F5A3D" stroke="#EEF3E6" strokeWidth="2" />
      </g>
      <g transform="rotate(9 40 34)">
        <rect x="26" y="12" width="28" height="40" rx="4" fill="#F8F7F3" />
        <path d="M40 41c-6-5-9-7.7-9-11.2a4.6 4.6 0 019-1.5 4.6 4.6 0 019 1.5C49 33.3 46 36 40 41z" fill="#E63946" />
      </g>
    </svg>
  );
}

/** Two headlines, one winner. */
function GutCheckIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 64 64" fill="none" {...props}>
      <rect x="6" y="12" width="24" height="34" rx="4" fill="#5B8DEF" />
      <rect x="34" y="12" width="24" height="34" rx="4" fill="#F2C94C" />
      <path d="M11 21h14M11 28h14M11 35h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="M39 21h14M39 28h14M39 35h8" stroke="#5A4310" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="47" r="10" fill="#3DAA57" stroke="#fff" strokeWidth="2" />
      <path d="M45.5 47l3.2 3.4 6-6.6" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export const arcadeIcons: Record<string, (props: IconProps) => React.JSX.Element> = {
  'roxie-run': RoxieIcon,
  'retro-open': RetroOpenIcon,
  birthdle: CakeIcon,
  'play-me-chess': ChessIcon,
  'mini-chess': MiniBoardIcon,
  'blunder-of-the-day': BlunderIcon,
  'brilliant-moves': BrilliantIcon,
  'gauntlet': GauntletIcon,
  'fairway-chess': FairwayBoardIcon,
  'utah-golf-tinder': GolfFlagIcon,
  'table-talk': SoccerBadgeIcon,
  'gut-check': GutCheckIcon,
  'career-signature': SignatureIcon,
  'pixel-terrarium': TerrariumIcon,
  'card-games': PlayingCardsIcon,
  cribbage: CribBoardIcon,
  solitaire: PlayingCardsIcon,
  'read-the-green': GolfPuttIcon,
  'retro-world-cup': TrophyIcon,
};

export function GameIcon({ slug, className, style }: { slug: string } & IconProps) {
  const Icon = arcadeIcons[slug];
  if (!Icon) return null;
  return (
    <Icon
      className={className}
      style={{ filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.4))', ...style }}
      aria-hidden="true"
    />
  );
}
