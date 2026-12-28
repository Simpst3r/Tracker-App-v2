/* Overwatch scoring rules used by entry (auto result) and the sample generator. */
import type { Attack, Game, Result, Scoring } from "./types";

export const CONTROL_WIN = 2; // best of 3 rounds
export const FLASH_WIN = 3; // first to 3 points

export function pointsScore(g: Game) {
  const w = g.points.filter((p) => p.result === "W").length;
  const l = g.points.filter((p) => p.result === "L").length;
  return { w, l };
}

/** Hybrid: point A's first tick. Below it the attack counts as no progress. */
export const FIRST_TICK = 33;

/** Point A comes before the payload (Hybrid), so an attack without A is measured in capture %. */
export const capFirst = (m?: { name: string; scoring: Scoring; capFirst?: boolean }) => !!m && m.scoring === "payload" && (m.capFirst ?? m.name === "Hybrid");

const entered = (a: Attack) => a.caps > 0 || a.meters !== null || (a.pct ?? null) !== null;
/** Has any payload score been typed in? Maps with only a result stay out of the point stats. */
export const payloadScored = (g: Game) => entered(g.us) || entered(g.them);

/** One round: more points wins, then distance past the last one. "" = too close to call from the numbers. */
function roundResult(u: Attack, t: Attack): Result | "" {
  if (!entered(u) && !entered(t)) return "";
  if (u.caps !== t.caps) return u.caps > t.caps ? "W" : "L";
  const pu = u.pct ?? null, pt = t.pct ?? null;
  if (u.caps === 0 && (pu !== null || pt !== null)) {
    if (pu !== null && pt !== null && pu < FIRST_TICK && pt < FIRST_TICK) return "D";
    return (pu ?? 0) > (pt ?? 0) ? "W" : (pu ?? 0) < (pt ?? 0) ? "L" : "";
  }
  const mu = u.meters ?? 0, mt = t.meters ?? 0;
  if (mu !== mt) return mu > mt ? "W" : "L";
  // Nobody moved it = draw. Otherwise the same rounded distance can still be a win by centimeters: the coach picks.
  return u.caps === 0 && u.meters === 0 && t.meters === 0 ? "D" : "";
}

/** Overtime rounds that count: each needs both teams to have finished the round before it. */
export function playedOt(g: Game): Game["ot"] {
  const out: Game["ot"] = [];
  let last: { us: Attack; them: Attack } = g;
  for (const r of g.ot ?? []) {
    if (last.us.caps < 3 || last.them.caps < 3) break;
    out.push(r);
    last = r;
  }
  return out;
}

/** Result implied by the score, or "" when the score alone can't say. */
export function deriveResult(g: Game, scoring: Scoring): Result | "" {
  if (scoring === "control" || scoring === "flashpoint") {
    const need = scoring === "control" ? CONTROL_WIN : FLASH_WIN;
    const { w, l } = pointsScore(g);
    if (w >= need) return "W";
    if (l >= need) return "L";
    return "";
  }
  if (scoring === "push") {
    // A full push ends the map on the spot, whatever the other side did.
    if (g.pushUsFull !== g.pushThemFull) return g.pushUsFull ? "W" : "L";
    if (g.pushUsFull || g.pushUs === null || g.pushThem === null) return "";
    if (g.pushUs !== g.pushThem) return g.pushUs > g.pushThem ? "W" : "L";
    return g.pushUs === 0 ? "D" : "";
  }
  if (scoring === "payload") {
    // Both teams finishing never decides a map by time left: it goes to another round with the banked time.
    const rounds = [{ us: g.us, them: g.them }, ...(g.ot ?? [])];
    for (const { us: u, them: t } of rounds) {
      if (u.caps >= 3 && t.caps >= 3) continue;
      return roundResult(u, t);
    }
  }
  return "";
}

/** Both teams finished the last round entered, so the map needs one more. */
export const needsOvertime = (g: Game) => {
  const last = playedOt(g).at(-1) ?? g;
  return last.us.caps >= 3 && last.them.caps >= 3;
};

/** Applies a score edit and keeps an automatic result in step; a result picked by hand is left alone. */
export function applyScore(g: Game, scoring: Scoring | undefined, fn: (g: Game) => void) {
  const before = scoring ? deriveResult(g, scoring) : "";
  fn(g);
  const after = scoring ? deriveResult(g, scoring) : "";
  if (after) g.result = after;
  else if (before && g.result === before) g.result = "";
}

const has = (n: number | null | undefined): n is number => n !== null && n !== undefined;
const reach = (a: Attack) => {
  if (a.caps >= 3) return a.time ? `finished (${a.time} left)` : "finished";
  if (a.caps === 0) return has(a.pct) ? `${a.pct}% of A` : a.meters ? `${a.meters}m, A not reached` : "no progress";
  return `${"ABC"[a.caps - 1]}${a.meters ? ` +${a.meters}m` : ""}`;
};

/** What the A/B/C chips next to it don't already say. */
export function reachRest(a: Attack): string {
  if (a.caps >= 3) return a.time ? `${a.time} left` : "Full";
  if (a.caps === 0 && has(a.pct)) return `${a.pct}% of A`;
  return a.meters === null ? "" : `${a.caps ? "+" : ""}${a.meters}m`;
}

/** Our part and theirs are kept apart so the editor can tint them (blue = us, orange = them) instead of naming sides. */
export function payloadSummary(g: Game): { pre: string; us: string; them: string; res: Result | "" } {
  const res = deriveResult(g, "payload");
  const ot = playedOt(g), n = ot.length;
  const { us: u, them: t } = n ? ot[n - 1] : g;
  const pre = n ? `OT${n > 1 ? ` ${n}` : ""} · ` : "";
  return { pre, us: reach(u), them: reach(t), res };
}

/** Text for the log and review panel. */
export function scoreLine(g: Game, scoring: Scoring): string {
  if (scoring === "control" || scoring === "flashpoint") {
    const { w, l } = pointsScore(g);
    return w + l ? `${w}–${l}` : "";
  }
  if (scoring === "push") {
    const f = (full: boolean, m: number | null) => (full ? "full" : m === null ? "?" : `${m}m`);
    return g.pushUs === null && g.pushThem === null && !g.pushUsFull && !g.pushThemFull ? "" : `${f(g.pushUsFull, g.pushUs)} vs ${f(g.pushThemFull, g.pushThem)}`;
  }
  if (!payloadScored(g)) return "";
  const ot = playedOt(g), last = ot.at(-1);
  return last ? `OT${ot.length > 1 ? ` ${ot.length}` : ""}: ${reach(last.us)} vs ${reach(last.them)}` : `${reach(g.us)} vs ${reach(g.them)}`;
}

export const canDraw = (scoring: Scoring) => scoring === "payload" || scoring === "push";

/** Joins our part and theirs in short scores. */
export const SEP = " · ";

/** One attack in a few characters: "Full 0:49", "B+12", "0+45" (45m, no point yet), "A 60%" (Hybrid, 60% of A).
 *  tight = time alone for a finished run ("0:49"), for the narrow log tiles. */
export function reachShort(a: Attack, tight = false): string {
  if (a.caps >= 3) return a.time ? (tight ? a.time : `Full ${a.time}`) : "Full";
  if (a.caps === 0) return has(a.pct) ? `A${tight ? "" : " "}${a.pct}%` : a.meters ? `0+${a.meters}` : "0";
  return `${"ABC"[a.caps - 1]}${a.meters ? `+${a.meters}` : ""}`;
}

/** Shortest score text, for map tiles in the log. */
export function scoreShort(g: Game, scoring: Scoring, tight = false): string {
  if (scoring === "control" || scoring === "flashpoint") return scoreLine(g, scoring);
  if (scoring === "push") {
    if (g.pushUs === null && g.pushThem === null && !g.pushUsFull && !g.pushThemFull) return "";
    const f = (full: boolean, m: number | null) => (full ? "Full" : m === null ? "?" : `${m}m`);
    return `${f(g.pushUsFull, g.pushUs)}${SEP}${f(g.pushThemFull, g.pushThem)}`;
  }
  if (!payloadScored(g)) return "";
  const ot = playedOt(g).length > 0;
  const last = playedOt(g).at(-1) ?? { us: g.us, them: g.them };
  // Tight on purpose so log tiles never cut it off: "Full 0:49 · A+33", "B+12 · 0+20".
  return `${ot ? "OT " : ""}${reachShort(last.us, tight)}${tight && ot ? "\u200a·\u200a" : SEP}${reachShort(last.them, tight)}`;
}
