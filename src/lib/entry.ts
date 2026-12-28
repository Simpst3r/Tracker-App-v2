import type { Attack, Config, Game, Series, SeriesType, Slot, TeamData } from "./types";
import { SLOT_ROLES } from "./types";
import { canDraw } from "./score";
import { newestFirst, today } from "./stats";
import { emptySlots, uid } from "./workbook";

/** Our default five: last lineup used, else the first active players by role. */
export function defaultOurs(d: TeamData, prev?: Game): Slot[] {
  if (prev) return prev.ours.map((s) => ({ player: s.player, heroes: s.heroes.slice(0, 1) }));
  const last = newestFirst(d.series).map((s) => gamesOf(d, s.id).at(-1)).find((g) => g);
  if (last && last.ours.some((s) => s.player)) return last.ours.map((s) => ({ player: s.player, heroes: [] }));
  const used = new Set<string>();
  return SLOT_ROLES.map((role) => {
    const p = d.players.find((x) => x.active && x.role === role && !used.has(x.name));
    if (p) used.add(p.name);
    return { player: p?.name ?? "", heroes: [] };
  });
}

export const blankAttack = (): Attack => ({ caps: 0, meters: null, time: "", pct: null });

export function blankGame(seriesId: string, order: number, ours: Slot[]): Game {
  return {
    id: uid(), seriesId, order, map: "", result: "", points: [],
    us: blankAttack(), them: blankAttack(), ot: [],
    pushUs: null, pushThem: null, pushUsFull: false, pushThemFull: false,
    ourBan: "", theirBan: "", ours, theirs: emptySlots(), replay: "",
  };
}

export function addSeries(d: TeamData, type: SeriesType, tournament: string): Series {
  const s: Series = { id: uid(), date: today(), type, tournament: type === "Match" ? tournament : "", opponent: "", favorite: false, live: true, note: "" };
  d.series.push(s);
  d.games.push(blankGame(s.id, 1, defaultOurs(d)));
  return s;
}

/** Adds a scrim or match (matches start on the last tournament played) and returns its id. */
export function startSeries(update: (fn: (d: TeamData) => void) => void, data: TeamData, cfg: Config, type: SeriesType): string {
  const last = newestFirst(data.series).find((s) => s.type === "Match")?.tournament;
  let id = "";
  update((d) => { id = addSeries(d, type, last ?? cfg.tags.find((t) => t.name !== "Scrim")?.name ?? "").id; });
  return id;
}

export function gamesOf(d: TeamData, seriesId: string): Game[] {
  return d.games.filter((g) => g.seriesId === seriesId).sort((a, b) => a.order - b.order);
}

export function deleteSeries(d: TeamData, seriesId: string) {
  const ids = new Set(d.games.filter((g) => g.seriesId === seriesId).map((g) => g.id));
  d.series = d.series.filter((s) => s.id !== seriesId);
  d.games = d.games.filter((g) => g.seriesId !== seriesId);
  d.reviews = d.reviews.filter((r) => !ids.has(r.gameId));
}

export function deleteGame(d: TeamData, gameId: string) {
  const g = d.games.find((x) => x.id === gameId);
  if (!g) return;
  d.games = d.games.filter((x) => x.id !== gameId);
  d.reviews = d.reviews.filter((r) => r.gameId !== gameId);
  gamesOf(d, g.seriesId).forEach((x, i) => (x.order = i + 1));
}

/** Picks another map. Points belong to the old map; scores and draws stay only where the new mode has them. */
export function changeMap(g: Game, map: string, cfg: Config) {
  if (g.map === map) return;
  const modeOf = (m: string) => cfg.modes.find((x) => x.name === cfg.maps.find((y) => y.name === m)?.mode);
  const from = modeOf(g.map), to = modeOf(map);
  g.map = map;
  g.points = [];
  if (from?.name === to?.name) return;
  Object.assign(g, { us: blankAttack(), them: blankAttack(), ot: [], pushUs: null, pushThem: null, pushUsFull: false, pushThemFull: false });
  if (g.result === "D" && to && !canDraw(to.scoring)) g.result = "";
}

/** Nothing entered yet: the next map that Save opens. Our carried-over lineup doesn't count. */
export const untouched = (g: Game) =>
  !g.map && !g.result && !g.points.length && !g.ourBan && !g.theirBan && !g.replay && !g.theirs.some((s) => s.heroes.length);

/** What a map still needs, in plain words. */
export function missingOf(g: Game): string[] {
  const starts = (l: Slot[]) => l.filter((s) => s.heroes[0]).length;
  const out: string[] = [];
  if (!g.map) out.push("map");
  if (!g.result) out.push("result");
  if (starts(g.ours) < 5) out.push("our lineup");
  if (starts(g.theirs) < 5) out.push("their lineup");
  if (!g.ourBan && !g.theirBan) out.push("bans");
  else if (!g.ourBan) out.push("our ban");
  else if (!g.theirBan) out.push("their ban");
  return out;
}
