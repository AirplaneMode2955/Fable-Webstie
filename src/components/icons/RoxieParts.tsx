/**
 * Roxie in side view, facing right, feet at y = 0: the same drawing as the Roxie Run game
 * (public/arcade/roxie-run), cut into parts so each page can animate them its own way.
 * Pivots, for rotating the parts from outside:
 */
export const ROXIE_PIVOT = { back: '-6.5 -12.2', front: '5 -12.2', tail: '-10 -18', head: '6.3 -18.4' };

const COAT = '#2c2430';
const SHADE = '#1f1923';
const TAN = '#e09a55';
const SCALE = 'scale(.36)';

export function RoxieLeg({ x, far = false }: { x: number; far?: boolean }) {
  return (
    <g transform={`${SCALE} translate(${x} -34)`} strokeLinecap="round">
      <path d="M0 14V30" stroke={far ? '#b87a3e' : TAN} strokeWidth={6.5} />
      <path d="M0 0V14" stroke={far ? SHADE : COAT} strokeWidth={10} />
    </g>
  );
}

export function RoxieTail() {
  return (
    <path
      transform={`${SCALE} translate(-28 -50)`}
      d="M0 0Q-14-2-18-17"
      fill="none"
      stroke={COAT}
      strokeWidth={7}
      strokeLinecap="round"
    />
  );
}

export function RoxieBody() {
  return (
    <g transform={SCALE}>
      <path d="M-33-50Q-28-57-8-54Q10-56 20-58Q32-46 25-33Q14-26 2-33Q-12-39-22-32Q-37-35-33-50Z" fill={COAT} />
      <path d="M27-46Q30-30 14-28Q20-36 20-48Z" fill={TAN} />
    </g>
  );
}

export function RoxieHead() {
  return (
    <g transform={`${SCALE} translate(5 -15) scale(.9)`}>
      <path d="M10-36Q8-64 28-66Q42-66 45-55L55-51Q61-48 58-42Q53-37 43-37Q36-31 24-29Z" fill={COAT} />
      <path d="M42-51L55-51Q61-48 58-42Q53-37 43-37Q34-41 42-51Z" fill={TAN} />
      <path d="M10-39Q16-30 27-29" fill="none" stroke="#ff8fb3" strokeWidth={6} />
      <circle cx={24.2} cy={-26} r={4.2} fill="#2fa7a0" />
      <circle cx={58} cy={-48.5} r={3.3} fill="#17121a" />
      <circle cx={38} cy={-61} r={2} fill={TAN} />
      <circle cx={38} cy={-54.5} r={2.7} fill="#fff" />
      <circle cx={38.7} cy={-54.3} r={1.9} fill="#17121a" />
      <path d="M27-64Q14-63 11-47Q11-37 18-38Q29-46 33-60Q31-64 27-64Z" fill={SHADE} transform="rotate(10 28 -62)" />
    </g>
  );
}
