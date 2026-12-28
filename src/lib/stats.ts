import { payloadScored } from "./score";
import { SLOT_ROLES, type Config, type Game, type Result, type Role, type Series, type Slot, type TeamData, type WorthRules } from "./types";

export interface Rec { w: number; l: number; d: number; n: number }
export const emptyRec = (): Rec => ({ w: 0, l: 0, d: 0, n: 0 });
export const pct = (r: Rec) => (r.n ? Math.round((r.w / r.n) * 100) : 0);
export const fmtRec = (r: Rec) => `${r.w}–${r.l}${r.d ? `–${r.d}` : ""} (${r.n})`;
export const fmtWL = (r: Rec) => `${r.w}–${r.l}${r.d ? `–${r.d}` : ""}`;

export function add(r: Rec, res: Result | "") {
  if (!res) return r;
  r.n++;
  if (res === "W") r.w++;
  else if (res === "L") r.l++;
  else r.d++;
  return r;
}

/** Default sort everywhere: win % then times played. */
export const byPct = <T extends { rec: Rec }>(a: T, b: T) => pct(b.rec) - pct(a.rec) || b.rec.n - a.rec.n;
export const byPctAsc = <T extends { rec: Rec }>(a: T, b: T) => pct(a.rec) - pct(b.rec) || b.rec.n - a.rec.n;

export interface View { g: Game; s: Series; mode: string; date: string }

export interface Filter {
  type: "all" | "Scrim" | "Match";
  tournament: string; // "" = all tournaments
  opponent: string;
  range: "all" | "7" | "30" | "90" | "patch" | "custom";
  from: string;
  to: string;
}
export const defaultFilter = (): Filter => ({ type: "all", tournament: "", opponent: "", range: "all", from: "", to: "" });

export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Newest first; on the same day, the one entered last comes first. */
export const newestFirst = (list: Series[]) => [...list].reverse().sort((a, b) => b.date.localeCompare(a.date));

export function views(data: TeamData, cfg: Config): View[] {
  const modeOf = new Map(cfg.maps.map((m) => [m.name, m.mode]));
  const sById = new Map(data.series.map((s) => [s.id, s]));
  const at = new Map(data.series.map((s, i) => [s.id, i]));
  const out: View[] = [];
  for (const g of data.games) {
    const s = sById.get(g.seriesId);
    if (!s || !g.map) continue;
    out.push({ g, s, mode: modeOf.get(g.map) ?? "Other", date: s.date });
  }
  // Two series on one day stay whole, in the order they were entered.
  return out.sort((a, b) => a.date.localeCompare(b.date) || at.get(a.s.id)! - at.get(b.s.id)! || a.g.order - b.g.order);
}

export function rangeStart(f: Filter, cfg: Config): string {
  if (f.range === "7") return addDays(today(), -6);
  if (f.range === "30") return addDays(today(), -29);
  if (f.range === "90") return addDays(today(), -89);
  if (f.range === "patch") {
    const p = [...cfg.patches].filter((x) => x.date <= today()).sort((a, b) => b.date.localeCompare(a.date))[0];
    return p ? p.date : "";
  }
  if (f.range === "custom") return realDate(f.from);
  return "";
}
/** Typing a year passes through 0002, 0020 and 0202: those are not dates yet. */
const realDate = (d: string) => (d >= "2000" ? d : "");
export const rangeEnd = (f: Filter) => (f.range === "custom" ? realDate(f.to) : "");

export function seriesPasses(s: Series, f: Filter, cfg: Config): boolean {
  if (f.type !== "all" && s.type !== f.type) return false;
  if (f.type === "Match" && f.tournament && s.tournament !== f.tournament) return false;
  if (f.opponent && s.opponent !== f.opponent) return false;
  const from = rangeStart(f, cfg);
  if (from && s.date < from) return false;
  const to = rangeEnd(f);
  if (to && s.date > to) return false;
  return true;
}

export function applyFilter(vs: View[], f: Filter, cfg: Config): View[] {
  return vs.filter((v) => seriesPasses(v.s, f, cfg));
}

/** Games played needed for the most-played star, or Infinity for none. At most 2 per list, 1 in a list of 3 or fewer.
 *  Never under `min` games, and a tie that would go over that is left out, so a star always means something. */
export function topCut(ns: number[], min: number): number {
  const sorted = ns.filter((x) => x > 0).sort((a, b) => b - a);
  if (sorted.length < 2) return Infinity;
  for (let k = sorted.length <= 3 ? 1 : 2; k > 0; k--) if (sorted[k - 1] > sorted[k]) return Math.max(sorted[k - 1], min);
  return Infinity;
}

export function record(vs: View[]): Rec {
  const r = emptyRec();
  for (const v of vs) add(r, v.g.result);
  return r;
}

export function groupRec<K>(vs: View[], key: (v: View) => K | K[] | null | undefined): Map<K, Rec> {
  const m = new Map<K, Rec>();
  for (const v of vs) {
    // A map with no result yet is not a game played, so it never makes a "0–0 (0)" row.
    if (!v.g.result) continue;
    const k = key(v);
    if (k === null || k === undefined) continue;
    for (const kk of Array.isArray(k) ? [...new Set(k)] : [k]) {
      if (!m.has(kk)) m.set(kk, emptyRec());
      add(m.get(kk)!, v.g.result);
    }
  }
  return m;
}

export function seriesScore(games: Game[]): { w: number; l: number; d: number; res: Result | "" } {
  let w = 0, l = 0, d = 0;
  for (const g of games) {
    if (g.result === "W") w++;
    else if (g.result === "L") l++;
    else if (g.result === "D") d++;
  }
  const res: Result | "" = w + l + d === 0 ? "" : w > l ? "W" : l > w ? "L" : "D";
  return { w, l, d, res };
}

/* ---------- heroes ---------- */

export const allHeroes = (slot: { heroes: string[] }) => slot.heroes.filter(Boolean);
export const enemyHeroes = (g: Game) => [...new Set(g.theirs.flatMap(allHeroes))];
export const ourStart = (g: Game) => g.ours.map((s) => s.heroes[0]).filter(Boolean);
export const theirStart = (g: Game) => g.theirs.map((s) => s.heroes[0]).filter(Boolean);
export const lineupKey = (heroes: string[]) => [...heroes].sort().join(" · ");

export function playerHeroes(g: Game, player: string): string[] {
  const s = g.ours.find((x) => x.player === player);
  return s ? allHeroes(s) : [];
}

/** Every three different heroes of a lineup; one that two players share counts once. */
export function triosOf(heroes: string[]): string[] {
  const h = [...new Set(heroes)].sort();
  const out: string[] = [];
  for (let i = 0; i < h.length; i++)
    for (let j = i + 1; j < h.length; j++)
      for (let k = j + 1; k < h.length; k++) out.push(`${h[i]} · ${h[j]} · ${h[k]}`);
  return out;
}

/** A comp matches a map when every comp slot was filled at the start, by its hero or one of that slot's swaps
 *  Each start fills one slot, so a hero counts twice only when two players started on it. */
export function compMatches(comp: string[], g: Game, swaps: string[][] = []): boolean {
  if (!comp.length) return false;
  const start = ourStart(g);
  const options = comp.map((h, i) => [h, ...(swaps[i] ?? [])].filter((x) => start.includes(x)));
  const left = new Map<string, number>();
  for (const h of start) left.set(h, (left.get(h) ?? 0) + 1);
  const fit = (i: number): boolean => {
    if (i === options.length) return true;
    for (const h of options[i]) {
      const n = left.get(h)!;
      if (!n) continue;
      left.set(h, n - 1);
      if (fit(i + 1)) return true;
      left.set(h, n);
    }
    return false;
  };
  return fit(0);
}

/* ---------- objectives ---------- */

/** group splits payload stats into Attack / Defense rows. */
export interface Objective { label: string; value: string; sub: string; rec?: Rec; group?: string }

export function objectives(vs: View[], scoring: string, points: string[]): Objective[] {
  if (scoring === "control" || scoring === "flashpoint") {
    const recs = new Map<string, Rec>();
    for (const v of vs) for (const p of v.g.points) {
      if (!p.point || !p.result) continue;
      if (!recs.has(p.point)) recs.set(p.point, emptyRec());
      add(recs.get(p.point)!, p.result);
    }
    const order = [...points, ...[...recs.keys()].filter((k) => !points.includes(k))];
    return order.filter((k) => recs.has(k)).map((k) => {
      const r = recs.get(k)!;
      return { label: k, value: `${pct(r)}%`, sub: `${r.w}/${r.n}`, rec: r };
    });
  }
  if (scoring === "payload") {
    // Maps logged with only a result say nothing about the points, so they stay out.
    vs = vs.filter((v) => payloadScored(v.g));
    const n = vs.length;
    if (!n) return [];
    // Win rate per checkpoint = how often we captured it (attack) or kept them off it (defense).
    const take = (k: number): Rec => ({ w: vs.filter((v) => v.g.us.caps >= k).length, l: vs.filter((v) => v.g.us.caps < k).length, d: 0, n });
    const hold = (k: number): Rec => ({ w: vs.filter((v) => v.g.them.caps < k).length, l: vs.filter((v) => v.g.them.caps >= k).length, d: 0, n });
    return [
      ...[1, 2, 3].map((k) => { const r = take(k); return { group: "Attack", label: "ABC"[k - 1], value: `${pct(r)}%`, sub: `${r.w}/${n}`, rec: r }; }),
      ...[1, 2, 3].map((k) => { const r = hold(k); return { group: "Defense", label: "ABC"[k - 1], value: `${pct(r)}%`, sub: `${r.w}/${n}`, rec: r }; }),
    ];
  }
  if (scoring === "push") {
    const side = (full: (v: View) => boolean, m: (v: View) => number | null) => {
      const list = vs.filter((v) => !full(v)).map(m).filter((x): x is number => x !== null);
      const fulls = vs.filter(full).length;
      const avg = list.length ? (list.reduce((a, x) => a + x, 0) / list.length).toFixed(1) : "–";
      const best = fulls ? "Full" : list.length ? `${Math.max(...list).toFixed(1)}m` : "–";
      return { avg: avg === "–" ? avg : `${avg}m`, best, n: list.length + fulls };
    };
    const us = side((v) => v.g.pushUsFull, (v) => v.g.pushUs);
    const them = side((v) => v.g.pushThemFull, (v) => v.g.pushThem);
    return [
      { group: "Us", label: "Average", value: us.avg, sub: `${us.n} maps` },
      { group: "Us", label: "Best", value: us.best, sub: "" },
      { group: "Them", label: "Average", value: them.avg, sub: `${them.n} maps` },
      { group: "Them", label: "Best", value: them.best, sub: "" },
    ];
  }
  return [];
}

/* ---------- worth a look ---------- */

/** rule = panel label, text = panel detail, short = tile text. */
export interface Flag { rule: string; text: string; short: string }

export function worthFlags(mapViews: View[], rules: WorthRules): Flag[] {
  mapViews = mapViews.filter((v) => v.g.result);
  const out: Flag[] = [];
  const r = record(mapViews);
  if (rules.lowPct.on && r.n >= rules.lowPct.min && pct(r) <= rules.lowPct.pct)
    out.push({ rule: "Low win %", text: `Won ${r.w} of ${r.n}`, short: `Low win %` });
  if (rules.streak.on && rules.streak.n > 0) {
    const last = mapViews.slice(-rules.streak.n);
    if (last.length === rules.streak.n && last.every((v) => v.g.result === "L"))
      out.push({ rule: "Losing streak", text: `Lost last ${rules.streak.n}`, short: `Lost last ${rules.streak.n}` });
  }
  if (rules.dropping.on) {
    const cut = addDays(today(), -rules.dropping.days);
    const before = record(mapViews.filter((v) => v.date < cut));
    const recent = record(mapViews.filter((v) => v.date >= cut));
    if (before.n >= 3 && recent.n >= 3 && pct(before) - pct(recent) >= rules.dropping.drop)
      out.push({ rule: "Dropping", text: `Was ${pct(before)}%, now ${pct(recent)}%`, short: `Dropping` });
  }
  if (rules.problemHero.on) {
    const recs = groupRec(mapViews, (v) => enemyHeroes(v.g));
    const worst = [...recs.entries()]
      .filter(([, x]) => x.n >= rules.problemHero.min && pct(x) <= rules.problemHero.pct)
      .sort((a, b) => pct(a[1]) - pct(b[1]) || b[1].n - a[1].n)[0];
    if (worst) out.push({ rule: "Problem hero", text: `Lose vs ${worst[0]} ${fmtWL(worst[1])}`, short: `vs ${worst[0]}` });
  }
  return out;
}

/* ---------- trend ---------- */

export function weekStart(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** One point per bucket (a day for short ranges, else a week). scrim/match = running win % up to and
 * including that bucket, so the last point equals the win % shown for the same filter.
 * ws/wm = that bucket's own record, for the tooltip. */
export interface TrendPoint { week: string; scrim: number | null; match: number | null; ws: Rec; wm: Rec; ts: Rec; tm: Rec }

/** Days per trend bucket for a date span: daily up to ~6 weeks, else weekly. */
export const trendStep = (from: string, to: string) =>
  (new Date(to).getTime() - new Date(from).getTime()) / 864e5 <= 45 ? 1 : 7;

/** vs must be sorted by date. from/to set the x-axis span (default: first to last map). */
export function weeklyTrend(vs: View[], from = "", to = ""): TrendPoint[] {
  if (!vs.length) return [];
  const lo = from || vs[0].date, hi = to || vs[vs.length - 1].date;
  const step = trendStep(lo, hi);
  const key = (d: string) => (step === 1 ? d : weekStart(d));
  const weeks = new Map<string, { s: Rec; m: Rec }>();
  for (let w = key(lo); w <= key(hi); w = addDays(w, step)) weeks.set(w, { s: emptyRec(), m: emptyRec() });
  for (const v of vs) {
    const b = weeks.get(key(v.date));
    if (b) add(v.s.type === "Match" ? b.m : b.s, v.g.result);
  }
  const ts = emptyRec(), tm = emptyRec();
  const sum = (t: Rec, x: Rec) => { t.w += x.w; t.l += x.l; t.d += x.d; t.n += x.n; };
  return [...weeks.entries()].map(([week, b]) => {
    sum(ts, b.s); sum(tm, b.m);
    return {
      week, ws: b.s, wm: b.m, ts: { ...ts }, tm: { ...tm },
      // A line only draws on buckets that type was played, so each dot is a real data point.
      scrim: b.s.n ? pct(ts) : null, match: b.m.n ? pct(tm) : null,
    };
  });
}

/* ---------- color legend ---------- */

export type Tone = "good" | "mid" | "bad" | "faint";
export function tone(r: Rec, cfg: Config): Tone {
  if (r.n === 0) return "faint";
  const p = pct(r);
  if (r.n < cfg.legend.minGames) return "faint";
  return p >= cfg.legend.green ? "good" : p >= cfg.legend.yellow ? "mid" : "bad";
}

/** Which comp hero stands in each of the five spots (T D D S S), -1 = empty. Heroes with no free spot of their role take what is left. */
export function compSpots(heroes: string[], roleOf: Map<string, Role>): number[] {
  const at: number[] = SLOT_ROLES.map(() => -1), rest: number[] = [];
  heroes.slice(0, at.length).forEach((h, i) => {
    const p = SLOT_ROLES.findIndex((r, k) => at[k] < 0 && r === roleOf.get(h));
    if (p >= 0) at[p] = i; else rest.push(i);
  });
  for (const i of rest) at[at.indexOf(-1)] = i;
  return at;
}

/** Spreads a comp's 5 heroes over our 5 lineup rows (T D D S S): each hero goes to a row of its role,
 *  and within a role to the player who has started that hero most often. Ties keep the comp's order. */
export function fillComp(comp: string[], rows: Slot[], roleOf: Map<string, Role>, games: Game[]): string[] {
  const plays = new Map<string, number>();
  for (const g of games) for (const s of g.ours) if (s.player && s.heroes[0]) {
    const k = `${s.player}|${s.heroes[0]}`;
    plays.set(k, (plays.get(k) ?? 0) + 1);
  }
  const heroes = comp.slice(0, rows.length);
  let best: string[] = [], bestScore = -1;
  const out: string[] = new Array(rows.length).fill("");
  const used = new Set<number>();
  const walk = (h: number, score: number) => {
    if (h === heroes.length) { if (score > bestScore) { bestScore = score; best = [...out]; } return; }
    for (let i = 0; i < rows.length; i++) {
      if (used.has(i)) continue;
      const fit = SLOT_ROLES[i] === roleOf.get(heroes[h]) ? 10000 : 0;
      used.add(i); out[i] = heroes[h];
      walk(h + 1, score + fit + (plays.get(`${rows[i]?.player}|${heroes[h]}`) ?? 0));
      used.delete(i); out[i] = "";
    }
  };
  walk(0, 0);
  return best;
}
