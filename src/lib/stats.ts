import type { Config, Game, Result, Series, TeamData, WorthRules } from "./types";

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

export function views(data: TeamData, cfg: Config): View[] {
  const modeOf = new Map(cfg.maps.map((m) => [m.name, m.mode]));
  const sById = new Map(data.series.map((s) => [s.id, s]));
  const out: View[] = [];
  for (const g of data.games) {
    const s = sById.get(g.seriesId);
    if (!s || !g.map) continue;
    out.push({ g, s, mode: modeOf.get(g.map) ?? "Other", date: s.date });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.g.order - b.g.order);
}

export function rangeStart(f: Filter, cfg: Config): string {
  if (f.range === "7") return addDays(today(), -6);
  if (f.range === "30") return addDays(today(), -29);
  if (f.range === "90") return addDays(today(), -89);
  if (f.range === "patch") {
    const p = [...cfg.patches].filter((x) => x.date <= today()).sort((a, b) => b.date.localeCompare(a.date))[0];
    return p ? p.date : "";
  }
  if (f.range === "custom") return f.from;
  return "";
}

export function seriesPasses(s: Series, f: Filter, cfg: Config): boolean {
  if (f.type !== "all" && s.type !== f.type) return false;
  if (f.type === "Match" && f.tournament && s.tournament !== f.tournament) return false;
  if (f.opponent && s.opponent !== f.opponent) return false;
  const from = rangeStart(f, cfg);
  if (from && s.date < from) return false;
  if (f.range === "custom" && f.to && s.date > f.to) return false;
  return true;
}

export function applyFilter(vs: View[], f: Filter, cfg: Config): View[] {
  return vs.filter((v) => seriesPasses(v.s, f, cfg));
}

export function record(vs: View[]): Rec {
  const r = emptyRec();
  for (const v of vs) add(r, v.g.result);
  return r;
}

export function groupRec<K>(vs: View[], key: (v: View) => K | K[] | null | undefined): Map<K, Rec> {
  const m = new Map<K, Rec>();
  for (const v of vs) {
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

export function triosOf(heroes: string[]): string[] {
  const h = [...heroes].sort();
  const out: string[] = [];
  for (let i = 0; i < h.length; i++)
    for (let j = i + 1; j < h.length; j++)
      for (let k = j + 1; k < h.length; k++) out.push(`${h[i]} · ${h[j]} · ${h[k]}`);
  return out;
}

/** A comp matches a map when every comp hero was in our starting five. */
export function compMatches(comp: string[], g: Game): boolean {
  const start = new Set(ourStart(g));
  return comp.length > 0 && comp.every((h) => start.has(h));
}

/* ---------- objectives ---------- */

export interface Objective { label: string; value: string; sub: string; rec?: Rec }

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
    const n = vs.length;
    if (!n) return [];
    const fullUs = vs.filter((v) => v.g.us.caps >= 3).length;
    const fullThem = vs.filter((v) => v.g.them.caps >= 3).length;
    const reach = (k: number) => vs.filter((v) => v.g.us.caps >= k).length;
    const held = (k: number) => vs.filter((v) => v.g.them.caps < k).length;
    return [
      { label: "We take A", value: `${Math.round((reach(1) / n) * 100)}%`, sub: `${reach(1)}/${n}` },
      { label: "We finish", value: `${Math.round((fullUs / n) * 100)}%`, sub: `${fullUs}/${n}` },
      { label: "We hold A", value: `${Math.round((held(1) / n) * 100)}%`, sub: `${held(1)}/${n}` },
      { label: "They finish", value: `${Math.round((fullThem / n) * 100)}%`, sub: `${fullThem}/${n}` },
    ];
  }
  if (scoring === "push") {
    const us = vs.filter((v) => !v.g.pushUsFull).map((v) => v.g.pushUs).filter((x): x is number => x !== null);
    const them = vs.filter((v) => !v.g.pushThemFull).map((v) => v.g.pushThem).filter((x): x is number => x !== null);
    const avg = (a: number[]) => (a.length ? (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : "–");
    const fulls = vs.filter((v) => v.g.pushUsFull).length;
    return [
      { label: "Our avg push", value: `${avg(us)}m`, sub: `${us.length} not full` },
      { label: "Their avg push", value: `${avg(them)}m`, sub: `${them.length} not full` },
      { label: "Full push", value: `${vs.length ? Math.round((fulls / vs.length) * 100) : 0}%`, sub: `${fulls}/${vs.length}` },
    ];
  }
  return [];
}

/* ---------- worth a look ---------- */

/** rule = panel label, text = panel detail, short = tile text. */
export interface Flag { rule: string; text: string; short: string }

export function worthFlags(mapViews: View[], rules: WorthRules): Flag[] {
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

export interface TrendPoint { week: string; scrim: number | null; match: number | null; ns: number; nm: number }

export function weeklyTrend(vs: View[]): TrendPoint[] {
  if (!vs.length) return [];
  const weeks = new Map<string, { s: Rec; m: Rec }>();
  let w = weekStart(vs[0].date);
  const last = weekStart(vs[vs.length - 1].date);
  while (w <= last) { weeks.set(w, { s: emptyRec(), m: emptyRec() }); w = addDays(w, 7); }
  for (const v of vs) {
    const b = weeks.get(weekStart(v.date));
    if (b) add(v.s.type === "Match" ? b.m : b.s, v.g.result);
  }
  return [...weeks.entries()].map(([week, b]) => ({
    week, scrim: b.s.n ? pct(b.s) : null, match: b.m.n ? pct(b.m) : null, ns: b.s.n, nm: b.m.n,
  }));
}

/* ---------- color legend ---------- */

export type Tone = "good" | "mid" | "bad" | "faint";
export function tone(r: Rec, cfg: Config): Tone {
  if (r.n === 0) return "faint";
  const p = pct(r);
  if (r.n < cfg.legend.minGames) return "faint";
  return p >= cfg.legend.green ? "good" : p >= cfg.legend.yellow ? "mid" : "bad";
}
