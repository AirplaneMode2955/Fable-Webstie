/** The same soft wooden knock as the other chess games, made on the fly. */
let ctx: AudioContext | null = null;

export function knock(san: string) {
  // Browsers block sound until the first tap. Without this, blocked knocks pile up and all play at once.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const capture = san.includes('x');
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(/[+#]/.test(san) ? 520 : capture ? 190 : 260, t);
    o.frequency.exponentialRampToValueAtTime(capture ? 90 : 140, t + 0.08);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(capture ? 0.32 : 0.2, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.12);
  } catch {
    /* no audio: play on in silence */
  }
}
