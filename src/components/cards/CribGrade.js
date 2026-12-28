import * as C from "../../lib/cards/cribbage";
import { Mini } from "./Card";

const points = (n) => `${n} point${n === 1 ? "" : "s"}`;
export const lossText = (n) => points(Math.round(n * 10) / 10);

export function Grade({ g }) { return <span className={"grade g-" + (g ? g[0] : "none")}>{g || "–"}</span>; }

// One graded choice, in words.
export function Move({ m, short, who = "You" }) {
  const top = C.isTop(m);
  const verb = m.kind === "discard" ? "threw" : "played";
  return (
    <div className="gmove">
      <Grade g={C.moveGrade(m.loss)} />
      <span>
        {top ? <>Top move{!short && <>: {verb} {m.chose.map((c) => <Mini key={c} c={c} />)}</>}</>
          : <>{who} {verb} {m.chose.map((c) => <Mini key={c} c={c} />)}. Best was {m.best.map((c) => <Mini key={c} c={c} />)}, worth {lossText(m.loss)} more.</>}
      </span>
    </div>
  );
}
