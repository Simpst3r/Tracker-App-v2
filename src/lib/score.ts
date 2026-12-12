/* Overwatch scoring rules used by entry (auto result) and the sample generator. */
import type { Attack, Game, Result, Scoring } from "./types";

export const CONTROL_WIN = 2; // best of 3 rounds
export const FLASH_WIN = 3; // first to 3 points
export const PUSH_FULL = Number.POSITIVE_INFINITY; // a full push beats any distance

export function pointsScore(g: Game) {
  const w = g.points.filter((p) => p.result === "W").length;
  const l = g.points.filter((p) => p.result === "L").length;
  return { w, l };
}

/** How many point rows to show: stop once someone has won. */
export function pointRows(g: Game, scoring: Scoring): number {
  const need = scoring === "control" ? CONTROL_WIN : FLASH_WIN;
  const max = need * 2 - 1;
  const { w, l } = pointsScore(g);
  if (w >= need || l >= need) return Math.min(max, Math.max(w + l, 1));
  return Math.min(max, w + l + 1);
}

export const progress = (a: Attack) => a.caps * 1000 + (a.caps >= 3 ? 0 : a.meters ?? 0);

const parseTime = (t: string) => {
  const m = t.trim().match(/^(\d+):(\d{1,2})$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const n = Number(t);
  return Number.isFinite(n) && t.trim() !== "" ? n : null;
};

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
    const us = g.pushUsFull ? PUSH_FULL : g.pushUs;
    const them = g.pushThemFull ? PUSH_FULL : g.pushThem;
    if (us === null || them === null) return "";
    return us > them ? "W" : us < them ? "L" : "D";
  }
  if (scoring === "payload") {
    if (g.us.caps === 0 && g.them.caps === 0 && g.us.meters === null && g.them.meters === null) return "";
    // Rounds are played in order; a round where both teams finish sends the map to overtime.
    const rounds = [{ us: g.us, them: g.them }, ...(g.ot ?? [])];
    for (let i = 0; i < rounds.length; i++) {
      const { us: u, them: t } = rounds[i];
      if (u.caps >= 3 && t.caps >= 3) {
        if (i < rounds.length - 1) continue;
        const tu = parseTime(u.time), tt = parseTime(t.time);
        if (tu === null || tt === null) return "";
        return tu > tt ? "W" : tu < tt ? "L" : "D";
      }
      const pu = progress(u), pt = progress(t);
      return pu > pt ? "W" : pu < pt ? "L" : "D";
    }
  }
  return "";
}

const reach = (a: Attack) => {
  if (a.caps >= 3) return a.time ? `finished (${a.time} left)` : "finished";
  if (a.caps === 0) return a.meters ? `${a.meters}m short of A` : "no progress";
  return `${"ABC"[a.caps - 1]}${a.meters ? ` +${a.meters}m` : ""}`;
};

/** Short plain sentence under the payload inputs. */
export function payloadSummary(g: Game): { text: string; res: Result | "" } {
  const res = deriveResult(g, "payload");
  const n = g.ot?.length ?? 0;
  const { us: u, them: t } = n ? g.ot[n - 1] : g;
  const pre = n ? `OT${n > 1 ? ` ${n}` : ""} · ` : "";
  if (u.caps >= 3 && t.caps >= 3) return { text: `${pre}Both finished: ${u.time || "?"} vs ${t.time || "?"} left`, res };
  if (t.caps >= 3) return { text: `${pre}Them finished, Us reached ${reach(u)}`, res };
  if (u.caps >= 3) return { text: `${pre}Us finished, Them reached ${reach(t)}`, res };
  if (res === "D") return { text: `${pre}Same distance: ${reach(u)}`, res };
  return { text: `${pre}${res === "L" ? "Them further" : "Us further"}: ${reach(u)} vs ${reach(t)}`, res };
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
  if (g.us.caps === 0 && g.them.caps === 0 && g.us.meters === null) return "";
  const last = g.ot?.length ? g.ot[g.ot.length - 1] : null;
  return last ? `OT${g.ot.length > 1 ? ` ${g.ot.length}` : ""}: ${reach(last.us)} vs ${reach(last.them)}` : `${reach(g.us)} vs ${reach(g.them)}`;
}

export const canDraw = (scoring: Scoring) => scoring === "payload" || scoring === "push";

/** Joins our part and theirs in short scores. */
export const SEP = " · ";

/** Shortest score text, for map tiles in the log. */
export function scoreShort(g: Game, scoring: Scoring): string {
  if (scoring === "control" || scoring === "flashpoint") return scoreLine(g, scoring);
  if (scoring === "push") {
    if (g.pushUs === null && g.pushThem === null && !g.pushUsFull && !g.pushThemFull) return "";
    const f = (full: boolean, m: number | null) => (full ? "Full" : m === null ? "?" : `${m}m`);
    return `${f(g.pushUsFull, g.pushUs)}${SEP}${f(g.pushThemFull, g.pushThem)}`;
  }
  if (g.us.caps === 0 && g.them.caps === 0 && g.us.meters === null) return "";
  const last = g.ot?.length ? g.ot[g.ot.length - 1] : { us: g.us, them: g.them };
  // Tight on purpose so log tiles never cut it off: "Full 0:49 · A−33", "B+12 · A".
  const r = (a: Attack) => (a.caps >= 3 ? `Full${a.time ? ` ${a.time}` : ""}` : a.caps === 0 ? (a.meters ? `A−${a.meters}` : "0") : `${"ABC"[a.caps - 1]}${a.meters ? `+${a.meters}` : ""}`);
  return `${g.ot?.length ? "OT " : ""}${r(last.us)}${SEP}${r(last.them)}`;
}
