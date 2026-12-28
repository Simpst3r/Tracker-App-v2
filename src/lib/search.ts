import { fmtRec, groupRec, playerHeroes, views, type Rec } from "./stats";
import type { Config, Role, TeamData } from "./types";

export type Kind = "map" | "hero" | "ban" | "player" | "comp" | "partner" | "team" | "replay";
export interface Found { kind: Kind; id: string; label: string; sub: string; player?: string; hero?: string; role?: Role }

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Everything quick search can jump to. Only things with something to show are listed. */
export function searchItems(data: TeamData, cfg: Config): Found[] {
  const vs = views(data, cfg);
  const out: Found[] = [];
  const n = (r: Rec) => fmtRec(r);
  for (const [map, rec] of groupRec(vs, (v) => v.g.map)) out.push({ kind: "map", id: map, label: map, sub: `Dashboard · ${n(rec)}` });
  const players = data.players.filter((p) => p.active);
  for (const p of players) out.push({ kind: "player", id: p.id, label: p.name, sub: "Heroes", player: p.name, role: p.role });
  // Each hero opens on whoever plays it most, then on its bans.
  const top = new Map<string, { player: string; rec: Rec }>();
  for (const p of players) for (const [hero, rec] of groupRec(vs, (v) => playerHeroes(v.g, p.name))) {
    if (rec.n > (top.get(hero)?.rec.n ?? 0)) top.set(hero, { player: p.name, rec });
  }
  for (const [hero, t] of top) out.push({ kind: "hero", id: hero, label: hero, sub: `${t.player} · ${n(t.rec)}`, player: t.player, hero });
  for (const [side, text, of] of [["us", "Our bans", (v) => v.g.ourBan], ["them", "Their bans", (v) => v.g.theirBan]] as [string, string, (v: (typeof vs)[number]) => string][]) {
    for (const [hero, rec] of groupRec(vs, (v) => of(v) || null)) out.push({ kind: "ban", id: `${side}:${hero}`, label: hero, sub: `${text} · ${n(rec)}`, hero });
  }
  for (const c of data.comps) if (c.name) out.push({ kind: "comp", id: c.id, label: c.name, sub: "Compositions" });
  for (const p of data.partners) if (p.name) out.push({ kind: "partner", id: p.id, label: p.name, sub: "Partners" });
  const teams = new Map<string, number>();
  for (const s of data.series) if (s.opponent) teams.set(s.opponent, (teams.get(s.opponent) ?? 0) + 1);
  for (const [t, k] of teams) out.push({ kind: "team", id: t, label: t, sub: `Log · ${k} series` });
  const series = new Map(data.series.map((s) => [s.id, s]));
  for (const g of data.games) if (g.replay) out.push({ kind: "replay", id: g.seriesId, label: g.replay, sub: `${g.map || "No map"} vs ${series.get(g.seriesId)?.opponent || "…"}`, player: g.id });
  return out;
}

/** Best matches first: the whole name, its start, the start of a word, then anywhere in it. */
export function find(items: Found[], q: string, max = 12): Found[] {
  const t = plain(q.trim());
  if (!t) return [];
  const rank = (x: Found) => {
    const l = plain(x.label);
    return l === t ? 0 : l.startsWith(t) ? 1 : l.split(/[^\p{L}\p{N}]+/u).some((w) => w.startsWith(t)) ? 2 : l.includes(t) && x.kind !== "replay" ? 3 : 9;
  };
  return items.map((x, i) => ({ x, i, r: rank(x) })).filter((y) => y.r < 9).sort((a, b) => a.r - b.r || a.i - b.i).slice(0, max).map((y) => y.x);
}
