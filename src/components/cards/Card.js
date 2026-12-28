import { rank, suit, rankName } from "../../lib/cards/cribbage";

const PIPS = [
  "M12 2C9 7 3 10 3 15a4.6 4.6 0 008 3c-.2 1.8-.9 3-2 4h6c-1.1-1-1.8-2.2-2-4a4.6 4.6 0 008-3c0-5-6-8-9-13z",
  "M12 21C5 15.5 2 12 2 8a5 5 0 0110-1.5A5 5 0 0122 8c0 4-3 7.5-10 13z",
  "M12 1.5L20 12l-8 10.5L4 12z",
  "M12 2a4.7 4.7 0 00-4 7.2A4.7 4.7 0 1011 16.5c-.2 2.3-.9 4-2 5.5h6c-1.1-1.5-1.8-3.2-2-5.5a4.7 4.7 0 103-7.3A4.7 4.7 0 0012 2z",
];
const SUITS = ["spades", "hearts", "diamonds", "clubs"];
const NAMES = { A: "Ace", J: "Jack", Q: "Queen", K: "King" };

export const Pip = ({ s, className }) => <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={PIPS[s]} /></svg>;
export const cardLabel = (c) => `${NAMES[rankName(c)] || rankName(c)} of ${SUITS[suit(c)]}`;

// The face of a card. Size comes from --cw (card width) on any parent.
export function Face({ c }) {
  const s = suit(c);
  return (
    <span className={"pc-face" + (s === 1 || s === 2 ? " red" : "")}>
      <span className="pc-top"><b>{rankName(c)}</b><Pip s={s} /></span>
      {rank(c) > 9 ? <span className="pc-court">{rankName(c)}</span> : <Pip s={s} className="pc-mid" />}
    </span>
  );
}

export function Card({ c, back, className = "", ...rest }) {
  return <span className={`pc ${back ? "back " : ""}${className}`} role="img" aria-label={back ? "Face-down card" : cardLabel(c)} {...rest}>{!back && <Face c={c} />}</span>;
}

// Small inline card name, e.g. in "best was 7♠".
export const Mini = ({ c, cut }) => <span className={"mini" + (cut ? " cut" : "") + (suit(c) === 1 || suit(c) === 2 ? " red" : "")} aria-label={cardLabel(c)}>{rankName(c)}<Pip s={suit(c)} /></span>;
