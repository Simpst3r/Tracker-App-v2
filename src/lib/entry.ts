import type { Game, Series, SeriesType, Slot, TeamData } from "./types";
import { SLOT_ROLES } from "./types";
import { today } from "./stats";
import { emptySlots, uid } from "./workbook";

/** Our default five: last lineup used, else the first active players by role. */
export function defaultOurs(d: TeamData, prev?: Game): Slot[] {
  if (prev) return prev.ours.map((s) => ({ player: s.player, heroes: s.heroes.slice(0, 1) }));
  const last = [...d.games].sort((a, b) => {
    const sa = d.series.find((s) => s.id === a.seriesId)?.date ?? "";
    const sb = d.series.find((s) => s.id === b.seriesId)?.date ?? "";
    return sb.localeCompare(sa) || b.order - a.order;
  })[0];
  if (last && last.ours.some((s) => s.player)) return last.ours.map((s) => ({ player: s.player, heroes: [] }));
  const used = new Set<string>();
  return SLOT_ROLES.map((role) => {
    const p = d.players.find((x) => x.active && x.role === role && !used.has(x.name));
    if (p) used.add(p.name);
    return { player: p?.name ?? "", heroes: [] };
  });
}

export function blankGame(seriesId: string, order: number, ours: Slot[]): Game {
  return {
    id: uid(), seriesId, order, map: "", result: "", points: [],
    us: { caps: 0, meters: null, time: "" }, them: { caps: 0, meters: null, time: "" }, ot: [],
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
