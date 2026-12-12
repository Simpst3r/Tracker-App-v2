/* Styled, read-only sheets written in front of the data sheets so the team file reads well in Excel:
   "Map stats" (mode bands, map rows, point rows) and "Match log" (one row per map, input-sheet style).
   They are rebuilt on every save and never read back; the plain data sheets behind them are hidden. */
import type { Cell } from "./workbook";
import type { Attack, Config, Game, Scoring, TeamData } from "./types";
import { fmtWL, objectives, record, seriesScore, tone, views, type Rec, type View } from "./stats";
import { reachShort } from "./score";

export interface Style {
  b?: boolean; i?: boolean; color?: string; fill?: string; align?: "left" | "center" | "right";
  indent?: number; size?: number; border?: string; top?: string; num?: string; wrap?: boolean;
}
export interface ViewSheet {
  view: true;
  rows: Cell[][];
  fmt: (string | null)[][];
  styles: Record<string, Style>;
  widths: number[];
  merges: [number, number, number, number][];
  freeze: [number, number];
  heights: Record<string, number>;
  tab?: string;
}

export const VIEW_NAMES = ["Map stats", "Match log"] as const;

/* ---------- colors (same as the app's light theme) ---------- */
const INK = "#18181b", MUTED = "#71717a", FAINT = "#a1a1aa", LINE = "#e4e4e7", HEAD = "#27272a", WHITE = "#ffffff";
const US = { fill: "#dbeafe", ink: "#1d4ed8", head: "#2563eb" };
const THEM = { fill: "#ffedd5", ink: "#c2410c", head: "#ea580c" };
const TONE = {
  good: { fill: "#dcfce7", color: "#166534" },
  mid: { fill: "#fef9c3", color: "#a16207" },
  bad: { fill: "#fee2e2", color: "#991b1b" },
  faint: { color: FAINT },
} as const;

/** Mixes a #rrggbb color toward white: t = 0 keeps it, 1 is white. */
export function tint(hex: string, t: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return WHITE;
  const n = parseInt(m[1], 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255)) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

class Builder {
  rows: Cell[][] = [];
  fmt: (string | null)[][] = [];
  styles: Record<string, Style> = {};
  merges: [number, number, number, number][] = [];
  heights: Record<string, number> = {};
  private keys = new Map<string, string>();
  constructor(public cols: number) {}
  s(spec: Style): string {
    const j = JSON.stringify(spec);
    let k = this.keys.get(j);
    if (!k) { k = `s${this.keys.size}`; this.keys.set(j, k); this.styles[k] = spec; }
    return k;
  }
  row(cells: Cell[], styles: (Style | null)[], height?: number): number {
    const r = this.rows.length;
    const pad = <T,>(a: T[], fill: T) => [...a, ...Array(Math.max(0, this.cols - a.length)).fill(fill)];
    this.rows.push(pad(cells, null));
    this.fmt.push(pad(styles, null).map((x) => (x ? this.s(x) : null)));
    if (height) this.heights[r] = height;
    return r;
  }
  /** A full-width merged line (title, subtitle, month). */
  line(text: string, style: Style, height?: number): number {
    const r = this.row([text], Array(this.cols).fill(style), height);
    this.merges.push([r, 0, r, this.cols - 1]);
    return r;
  }
  done(widths: number[], freeze: [number, number], tab?: string): ViewSheet {
    return { view: true, rows: this.rows, fmt: this.fmt, styles: this.styles, widths, merges: this.merges, freeze, heights: this.heights, tab };
  }
}

const cell = (base: Style, extra: Style = {}): Style => ({ border: LINE, ...base, ...extra });

/** Win % cell: number with a % format, colored by the legend (faded under the minimum games). */
function pctCell(r: Rec, cfg: Config, base: Style): [Cell, Style] {
  if (!r.n) return [null, cell(base)];
  const t = TONE[tone(r, cfg)];
  return [r.w / r.n, cell(base, { ...t, b: true, align: "center", num: "0%" })];
}

function topBan(vs: View[], pick: (g: Game) => string): Cell {
  const n = new Map<string, number>();
  for (const v of vs) { const h = pick(v.g); if (h) n.set(h, (n.get(h) ?? 0) + 1); }
  const best = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return best ? `${best[0]} (${best[1]})` : null;
}

const recText = (r: Rec) => (r.n ? fmtWL(r) : null);

function title(b: Builder, team: string, what: string) {
  b.line(`${team || "Team"} · ${what}`, { b: true, size: 14, color: WHITE, fill: INK, indent: 1 }, 26);
  b.line(`Rebuilt by Team Tracker on every save. View only: edit in the app. Blue = us, orange = them.`,
    { i: true, color: MUTED, indent: 1, fill: "#f4f4f5" }, 18);
}

/* ---------- Map stats ---------- */

function mapStats(data: TeamData, cfg: Config, vs: View[]): ViewSheet {
  const b = new Builder(8);
  title(b, data.teamName, "Map stats");
  const head: Style = { b: true, color: WHITE, fill: HEAD, align: "center", border: HEAD };
  b.row(["Mode / Map / Point", "Win %", "Record", "Played", "Push", "Push", "Ban", "Ban"],
    [{ ...head, align: "left", indent: 1 }, head, head, head, { ...head, fill: US.head }, { ...head, fill: THEM.head }, { ...head, fill: US.head }, { ...head, fill: THEM.head }], 20);

  const scope = (label: string, list: View[], fill: string, ink: string, opts: { indent: number; bold: boolean; size?: number; height?: number }) => {
    const r = record(list);
    const base: Style = { fill, color: ink, b: opts.bold, size: opts.size };
    const [p, ps] = pctCell(r, cfg, base);
    b.row(
      [label, p, recText(r), r.n || null, null, null, topBan(list, (g) => g.ourBan), topBan(list, (g) => g.theirBan)],
      [cell(base, { indent: opts.indent }), ps, cell(base, { align: "center" }), cell(base, { align: "center" }), cell(base), cell(base),
        cell(base, { color: opts.bold && ink === WHITE ? WHITE : US.ink }), cell(base, { color: opts.bold && ink === WHITE ? WHITE : THEM.ink })],
      opts.height,
    );
  };

  scope("All maps", vs, "#3f3f46", WHITE, { indent: 1, bold: true, height: 20 });
  const known = new Set(cfg.modes.map((m) => m.name));
  const modes = [...cfg.modes, ...[...new Set(vs.map((v) => v.mode))].filter((m) => !known.has(m)).map((name) => ({ name, color: "#71717a", scoring: "control" as Scoring }))];
  for (const mode of modes) {
    const mv = vs.filter((v) => v.mode === mode.name);
    if (!mv.length) continue; // not played = not listed
    scope(mode.name.toUpperCase(), mv, mode.color, WHITE, { indent: 1, bold: true, height: 20 });
    const order = [...cfg.maps.filter((m) => m.mode === mode.name).map((m) => m.name)];
    for (const v of mv) if (!order.includes(v.g.map)) order.push(v.g.map);
    for (const map of order) {
      const list = mv.filter((v) => v.g.map === map);
      if (!list.length) continue;
      scope(map, list, tint(mode.color, 0.8), INK, { indent: 2, bold: true });
      const points = cfg.maps.find((m) => m.name === map)?.points ?? [];
      const light = tint(mode.color, 0.95);
      for (const o of objectives(list, mode.scoring, points)) {
        const label = o.group && mode.scoring === "payload" ? `${o.group} ${o.label}` : o.label;
        const base: Style = { fill: light, color: "#3f3f46" };
        if (o.rec) {
          const [p, ps] = pctCell(o.rec, cfg, base);
          b.row([label, p, recText(o.rec), o.rec.n, null, null, null, null],
            [cell(base, { indent: 4 }), ps, cell(base, { align: "center" }), cell(base, { align: "center" }), cell(base), cell(base), cell(base), cell(base)]);
        }
      }
      if (mode.scoring === "push") {
        const o = objectives(list, "push", []);
        const val = (g: string, l: string) => o.find((x) => x.group === g && x.label === l)?.value ?? null;
        for (const l of ["Average", "Best"]) {
          const base: Style = { fill: light, color: "#3f3f46" };
          b.row([`${l} push`, null, null, null, val("Us", l), val("Them", l), null, null],
            [cell(base, { indent: 4 }), cell(base), cell(base), cell(base), cell(base, { align: "center", color: US.ink, b: true }), cell(base, { align: "center", color: THEM.ink, b: true }), cell(base), cell(base)]);
        }
      }
    }
  }
  if (!vs.length) b.line("Nothing yet", { i: true, color: FAINT, indent: 1 });
  return b.done([30, 9, 11, 9, 10, 10, 18, 18], [3, 1], "#3f3f46");
}

/* ---------- Match log ---------- */

type Pt = [string, Cell, Cell];

function pointsOf(g: Game, scoring: Scoring): Pt[] {
  if (scoring === "control" || scoring === "flashpoint") {
    return g.points.filter((p) => p.point && p.result).map((p) => [p.point, p.result === "W" ? 1 : 0, p.result === "L" ? 1 : 0]);
  }
  if (scoring === "push") {
    const f = (full: boolean, m: number | null): Cell => (full ? "Full" : m);
    if (g.pushUs === null && g.pushThem === null && !g.pushUsFull && !g.pushThemFull) return [];
    return [["Push", f(g.pushUsFull, g.pushUs), f(g.pushThemFull, g.pushThem)]];
  }
  if (scoring === "payload") {
    if (g.us.caps === 0 && g.them.caps === 0 && g.us.meters === null && g.them.meters === null) return [];
    const rounds: { us: Attack; them: Attack }[] = [{ us: g.us, them: g.them }, ...(g.ot ?? [])];
    return rounds.map((r, i) => [i === 0 ? "Payload" : `OT ${i}`, reachShort(r.us), reachShort(r.them)]);
  }
  return [];
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const shortDate = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return m && d ? `${MONTHS[m - 1].slice(0, 3)} ${d}` : iso;
};

function matchLog(data: TeamData, cfg: Config, vs: View[]): ViewSheet {
  const modeDef = new Map(cfg.modes.map((m) => [m.name, m]));
  const scoringOf = (mode: string): Scoring => modeDef.get(mode)?.scoring ?? "control";
  const pts = new Map(vs.map((v) => [v.g.id, pointsOf(v.g, scoringOf(v.mode))]));
  const nP = Math.min(7, Math.max(3, ...[...pts.values()].map((p) => p.length)));
  const fixed = ["Date", "Event", "Opponent", "Series", "Result", "Mode", "Map"];
  const tail = ["Ban", "Ban", "Heroes", "Heroes", "Replay code", "Notes"];
  const cols = fixed.length + nP * 3 + tail.length;
  const b = new Builder(cols);
  title(b, data.teamName, "Match log");
  const head: Style = { b: true, color: WHITE, fill: HEAD, align: "center", border: HEAD };
  const usH = { ...head, fill: US.head }, themH = { ...head, fill: THEM.head };
  b.row(
    [...fixed, ...Array.from({ length: nP }, (_, i) => [`Point ${i + 1}`, "Score", "Score"]).flat(), ...tail],
    [...fixed.map(() => head), ...Array.from({ length: nP }, () => [head, usH, themH]).flat(), usH, themH, usH, themH, head, head],
    20,
  );

  const tag = new Map(cfg.tags.map((t) => [t.name, t.color]));
  const bySeries = new Map<string, View[]>();
  for (const v of vs) { if (!bySeries.has(v.s.id)) bySeries.set(v.s.id, []); bySeries.get(v.s.id)!.push(v); }
  const series = [...bySeries.values()].sort((a, b) => b[0].date.localeCompare(a[0].date) || data.series.indexOf(b[0].s) - data.series.indexOf(a[0].s));
  const notesOf = new Map<string, string[]>();
  for (const r of data.reviews) for (const n of r.notes) {
    if (!n.text) continue;
    if (!notesOf.has(r.gameId)) notesOf.set(r.gameId, []);
    notesOf.get(r.gameId)!.push(n.by ? `${n.by}: ${n.text}` : n.text);
  }
  const resStyle = { W: TONE.good, L: TONE.bad, D: TONE.mid } as const;
  const heroes = (slots: Game["ours"]) => slots.map((s) => s.heroes.filter(Boolean).join("/")).filter(Boolean).join(", ");

  let month = "";
  for (const list of series) {
    const s = list[0].s;
    const m = s.date.slice(0, 7);
    if (m !== month) {
      month = m;
      const inMonth = vs.filter((v) => v.date.startsWith(m));
      const [y, mm] = m.split("-").map(Number);
      const r = record(inMonth);
      b.line(`${MONTHS[(mm || 1) - 1]} ${y || ""}    ${fmtWL(r)}`, { b: true, color: "#3f3f46", fill: "#e4e4e7", indent: 1, border: "#d4d4d8" }, 20);
    }
    const ss = seriesScore(list.map((v) => v.g));
    const event = s.type === "Match" ? s.tournament || "Match" : "Scrim";
    const evColor = tag.get(event) ?? (s.type === "Match" ? "#4f46e5" : "#0d9488");
    list.forEach((v, i) => {
      const g = v.g;
      const first = i === 0;
      const top: Style = first ? { top: "#71717a" } : {};
      const modeColor = modeDef.get(v.mode)?.color ?? "#71717a";
      const plain = cell({ color: INK }, top);
      const p = pts.get(g.id) ?? [];
      const cells: Cell[] = [
        first ? shortDate(s.date) : null, first ? event : null, first ? s.opponent : null,
        first && ss.res ? `${ss.res} ${ss.w}–${ss.l}${ss.d ? `–${ss.d}` : ""}` : null,
        g.result || null, v.mode, g.map,
      ];
      const styles: Style[] = [
        cell({ color: INK, b: first }, top),
        first ? cell({ color: evColor, b: true, fill: tint(evColor, 0.88) }, top) : plain,
        cell({ color: INK, b: true }, top),
        first && ss.res ? cell({ ...resStyle[ss.res], b: true, align: "center" }, top) : plain,
        g.result ? cell({ ...resStyle[g.result], b: true, align: "center" }, top) : plain,
        cell({ fill: modeColor, color: WHITE, b: true, align: "center" }, top),
        cell({ fill: tint(modeColor, 0.8), color: INK, b: true }, top),
      ];
      for (let k = 0; k < nP; k++) {
        const pt = p[k];
        cells.push(pt?.[0] ?? null, pt?.[1] ?? null, pt?.[2] ?? null);
        styles.push(
          cell({ fill: tint(modeColor, 0.9), color: "#3f3f46" }, top),
          cell({ fill: US.fill, color: US.ink, align: "center", b: true }, top),
          cell({ fill: THEM.fill, color: THEM.ink, align: "center", b: true }, top),
        );
      }
      const notes = [first ? s.note : "", ...(notesOf.get(g.id) ?? [])].filter(Boolean).join(" · ");
      cells.push(g.ourBan || null, g.theirBan || null, heroes(g.ours) || null, heroes(g.theirs) || null, g.replay || null, notes || null);
      styles.push(
        cell({ fill: US.fill, color: US.ink }, top), cell({ fill: THEM.fill, color: THEM.ink }, top),
        cell({ color: US.ink }, top), cell({ color: THEM.ink }, top),
        cell({ color: INK, b: true }, top), cell({ color: MUTED }, top),
      );
      b.row(cells, styles, 18);
    });
  }
  if (!vs.length) b.line("Nothing yet", { i: true, color: FAINT, indent: 1 });
  const widths = [8, 14, 18, 9, 8, 11, 20, ...Array.from({ length: nP }, () => [13, 9, 9]).flat(), 13, 13, 44, 44, 13, 40];
  return b.done(widths, [3, 0], "#2563eb");
}

/** The styled sheets, in the order they appear in Excel (before the hidden data sheets). */
export function sheetViews(data: TeamData, cfg: Config): Record<string, ViewSheet> {
  const vs = views(data, cfg);
  return { "Map stats": mapStats(data, cfg, vs), "Match log": matchLog(data, cfg, vs) };
}

