export const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
export const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "–");
