/* TeamData <-> spreadsheet tables. One sheet per table, header row first.
   Kept readable in Excel: plain columns, yyyy-mm-dd dates, Yes/No flags. */
import type {
  Attack, Comp, Game, Partner, Player, PointRound, Review, Role, Series, Slot, TeamData,
} from "./types";
import { SLOT_ROLES } from "./types";

export type Cell = string | number | boolean | null;
export type Sheet = Cell[][];
export type Workbook = Record<string, Sheet>;

const yes = (b: boolean) => (b ? "Yes" : "No");
const isYes = (c: Cell) => c === true || c === 1 || String(c ?? "").trim().toLowerCase() === "yes" || String(c ?? "").toLowerCase() === "true";
const str = (c: Cell) => (c === null || c === undefined ? "" : String(c)).trim();
const num = (c: Cell): number | null => {
  if (c === null || c === undefined || c === "") return null;
  const n = typeof c === "number" ? c : Number(String(c).replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

function table(headers: string[], rows: Cell[][]): Sheet {
  return [headers, ...rows];
}

function rowsOf(sheet: Sheet | undefined): Record<string, Cell>[] {
  if (!sheet || sheet.length === 0) return [];
  const head = sheet[0].map((h) => str(h));
  return sheet.slice(1)
    .filter((r) => r.some((c) => c !== null && c !== ""))
    .map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? null])));
}

/** Several values in one cell, one per line (readable in Excel). */
const joinList = (a: string[]) => a.map((x) => x.trim()).filter(Boolean).join("\n");
const splitList = (s: string) => s.split(/[\n;,]+/).map((x) => x.trim()).filter(Boolean);

export function toWorkbook(d: TeamData, modeOf: (map: string) => string): Workbook {
  const seriesById = new Map(d.series.map((s) => [s.id, s]));
  const wb: Workbook = {};
  wb.Team = table(["Key", "Value"], [["Team name", d.teamName], ["Event", d.event ?? ""], ["Short name", d.shortName ?? ""], ["Short event", d.shortEvent ?? ""], ["Color", d.color ?? ""], ["Format", "Team Tracker v1"]]);
  wb.Players = table(["ID", "Name", "Role", "Active"], d.players.map((p) => [p.id, p.name, p.role, yes(p.active)]));
  wb.Series = table(
    ["ID", "Date", "Type", "Tournament", "Opponent", "Favorite", "Live", "Note"],
    d.series.map((s) => [s.id, s.date, s.type, s.tournament, s.opponent, yes(s.favorite), yes(s.live), s.note]),
  );
  wb.Maps = table(
    ["ID", "Series ID", "Order", "Date", "Opponent", "Map", "Mode", "Result", "Points",
      "Us caps", "Us meters", "Us A %", "Us time", "Them caps", "Them meters", "Them A %", "Them time", "Overtime",
      "Push us", "Push us full", "Push them", "Push them full", "Us ban", "Them ban", "Replay"],
    d.games.map((g) => {
      const s = seriesById.get(g.seriesId);
      return [g.id, g.seriesId, g.order, s?.date ?? "", s?.opponent ?? "", g.map, modeOf(g.map), g.result,
        g.points.filter((p) => p.point || p.result).map((p) => `${p.point}:${p.result}`).join(" | "),
        g.us.caps, g.us.meters, g.us.pct ?? null, g.us.time, g.them.caps, g.them.meters, g.them.pct ?? null, g.them.time, otText(g.ot),
        g.pushUs, yes(g.pushUsFull), g.pushThem, yes(g.pushThemFull), g.ourBan, g.theirBan, g.replay];
    }),
  );
  const heroRows: Cell[][] = [];
  for (const g of d.games) {
    for (const [side, slots] of [["Us", g.ours], ["Them", g.theirs]] as const) {
      slots.forEach((s, i) => {
        if (!s.player && s.heroes.length === 0) return;
        heroRows.push([g.id, side, i + 1, SLOT_ROLES[i], s.player, s.heroes[0] ?? "", s.heroes[1] ?? "", s.heroes[2] ?? ""]);
      });
    }
  }
  wb.Heroes = table(["Map ID", "Side", "Slot", "Role", "Player", "Hero 1", "Hero 2", "Hero 3"], heroRows);
  wb.Reviews = table(
    ["ID", "Map ID", "Priority", "Requested by", "For", "Done", "Created"],
    d.reviews.map((r) => [r.id, r.gameId, r.priority, r.requestedBy, r.forWho, yes(r.done), r.created]),
  );
  wb.Notes = table(
    ["ID", "Review ID", "By", "Date", "Text"],
    d.reviews.flatMap((r) => r.notes.map((n) => [n.id, r.id, n.by, n.date, n.text])),
  );
  wb.Partners = table(
    ["ID", "Name", "Rating", "Skill", "Discord", "Battletags", "Note"],
    d.partners.map((p) => [p.id, p.name, p.rating, p.skill, joinList(p.discords), joinList(p.tags), p.note]),
  );
  wb["Partner players"] = table(
    ["Partner ID", "Name", "Role"],
    d.partners.flatMap((p) => p.players.map((pl) => [p.id, pl.name, pl.role])),
  );
  wb.Comps = table(
    ["ID", "Name", "Hero 1", "Hero 2", "Hero 3", "Hero 4", "Hero 5", "Swaps 1", "Swaps 2", "Swaps 3", "Swaps 4", "Swaps 5"],
    d.comps.map((c) => [c.id, c.name, ...[0, 1, 2, 3, 4].map((i) => c.heroes[i] ?? ""), ...[0, 1, 2, 3, 4].map((i) => (c.swaps?.[i] ?? []).join(", "))]),
  );
  return wb;
}

const role = (c: Cell): Role => (["T", "D", "S"].includes(str(c)) ? (str(c) as Role) : "D");
/** Overtime rounds in one cell: "Us 3/-/0:40, Them 2/35/- | ..." (caps/meters/time left, then % of A when it was not taken). */
const atk = (a: Attack) => `${a.caps}/${a.meters ?? "-"}/${a.time || "-"}${a.pct === null || a.pct === undefined ? "" : `/${a.pct}`}`;
const otText = (ot: Game["ot"]) => ot.map((r) => `Us ${atk(r.us)}, Them ${atk(r.them)}`).join(" | ");
function otParse(s: string): Game["ot"] {
  const one = (t: string): Attack => {
    const [c, m, tm, pc] = t.split("/");
    return { caps: Math.max(0, Math.min(3, Number(c) || 0)), meters: m && m !== "-" && Number.isFinite(Number(m)) ? Number(m) : null, time: tm && tm !== "-" ? tm : "", pct: pc && Number.isFinite(Number(pc)) ? Number(pc) : null };
  };
  return s.split("|").map((x) => x.match(/Us\s+([^,]+),\s*Them\s+(\S+)/)).filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ us: one(m[1].trim()), them: one(m[2].trim()) }));
}

const attack = (caps: Cell, meters: Cell, time: Cell, pct: Cell): Attack => ({
  caps: Math.max(0, Math.min(3, num(caps) ?? 0)), meters: num(meters), time: str(time), pct: num(pct),
});
export const emptySlots = (): Slot[] => SLOT_ROLES.map(() => ({ player: "", heroes: [] }));

export function fromWorkbook(wb: Workbook): TeamData {
  const team = Object.fromEntries(rowsOf(wb.Team).map((r) => [str(r.Key), str(r.Value)]));
  const players: Player[] = rowsOf(wb.Players).map((r) => ({
    id: str(r.ID) || uid(), name: str(r.Name), role: role(r.Role), active: r.Active === null ? true : isYes(r.Active),
  }));
  const series: Series[] = rowsOf(wb.Series).map((r) => ({
    id: str(r.ID), date: normDate(r.Date), type: str(r.Type) === "Match" ? "Match" : "Scrim",
    tournament: str(r.Tournament), opponent: str(r.Opponent), favorite: isYes(r.Favorite), live: isYes(r.Live), note: str(r.Note),
  }));
  const games: Game[] = rowsOf(wb.Maps).map((r) => {
    const points: PointRound[] = str(r.Points)
      ? str(r.Points).split("|").map((p) => {
        const i = p.lastIndexOf(":");
        const res = str(p.slice(i + 1));
        return { point: str(p.slice(0, i)), result: res === "W" || res === "L" ? res : "" };
      })
      : [];
    const res = str(r.Result);
    return {
      id: str(r.ID), seriesId: str(r["Series ID"]), order: num(r.Order) ?? 0, map: str(r.Map),
      result: res === "W" || res === "L" || res === "D" ? res : "",
      points,
      us: attack(r["Us caps"], r["Us meters"], r["Us time"], r["Us A %"] ?? null),
      them: attack(r["Them caps"], r["Them meters"], r["Them time"], r["Them A %"] ?? null),
      ot: otParse(str(r.Overtime)),
      pushUs: num(r["Push us"]), pushThem: num(r["Push them"]),
      pushUsFull: isYes(r["Push us full"]), pushThemFull: isYes(r["Push them full"]),
      ourBan: str(r["Us ban"] ?? r["Our ban"]), theirBan: str(r["Them ban"] ?? r["Their ban"]),
      ours: emptySlots(), theirs: emptySlots(), replay: str(r.Replay),
    };
  });
  const gameById = new Map(games.map((g) => [g.id, g]));
  for (const r of rowsOf(wb.Heroes)) {
    const g = gameById.get(str(r["Map ID"]));
    const i = (num(r.Slot) ?? 0) - 1;
    if (!g || i < 0 || i > 4) continue;
    const slots = str(r.Side) === "Them" ? g.theirs : g.ours;
    slots[i] = { player: str(r.Player), heroes: [r["Hero 1"], r["Hero 2"], r["Hero 3"]].map(str).filter(Boolean) };
  }
  const notesBy = new Map<string, Review["notes"]>();
  for (const r of rowsOf(wb.Notes)) {
    const id = str(r["Review ID"]);
    if (!notesBy.has(id)) notesBy.set(id, []);
    notesBy.get(id)!.push({ id: str(r.ID) || uid(), by: str(r.By), date: normDate(r.Date), text: str(r.Text) });
  }
  const reviews: Review[] = rowsOf(wb.Reviews).map((r) => {
    const p = str(r.Priority);
    return {
      id: str(r.ID), gameId: str(r["Map ID"]), priority: p === "High" || p === "Low" ? p : "Medium",
      requestedBy: str(r["Requested by"]), forWho: str(r.For) || "Team", done: isYes(r.Done),
      created: normDate(r.Created), notes: notesBy.get(str(r.ID)) ?? [],
    };
  });
  const partnerPlayers = new Map<string, Partner["players"]>();
  const oldTags = new Map<string, string[]>(); // files before v0.3 kept battletags as the roster
  for (const r of rowsOf(wb["Partner players"])) {
    const id = str(r["Partner ID"]);
    if (!partnerPlayers.has(id)) partnerPlayers.set(id, []);
    const rl = str(r.Role);
    const tag = str(r.Battletag);
    if (tag) { if (!oldTags.has(id)) oldTags.set(id, []); oldTags.get(id)!.push(tag); }
    const name = str(r.Name) || tag.split("#")[0];
    if (name) partnerPlayers.get(id)!.push({ name, role: rl === "T" || rl === "D" || rl === "S" ? rl : "" });
  }
  const partners: Partner[] = rowsOf(wb.Partners).map((r) => {
    const rt = str(r.Rating);
    const id = str(r.ID);
    return {
      id, name: str(r.Name), rating: rt === "Good" || rt === "Okay" || rt === "Bad" ? rt : "",
      skill: str(r.Skill), discords: splitList(str(r.Discord)), tags: r.Battletags !== undefined ? splitList(str(r.Battletags)) : oldTags.get(id) ?? [],
      note: str(r.Note), players: partnerPlayers.get(id) ?? [],
    };
  });
  const comps: Comp[] = rowsOf(wb.Comps).map((r) => {
    const slots = [1, 2, 3, 4, 5].map((i) => ({ hero: str(r[`Hero ${i}`]), swaps: splitList(str(r[`Swaps ${i}`])) })).filter((x) => x.hero);
    return { id: str(r.ID), name: str(r.Name), heroes: slots.map((x) => x.hero), swaps: slots.map((x) => x.swaps) };
  });
  return { teamName: team["Team name"] ?? "", event: team.Event ?? "", shortName: team["Short name"] ?? "", shortEvent: team["Short event"] ?? "", color: /^#[0-9a-f]{6}$/i.test(team.Color ?? "") ? team.Color : "", players, series, games, reviews, partners, comps };
}

/* Excel may hand back a date as a serial number or a full timestamp. */
export function normDate(c: Cell): string {
  if (typeof c === "number" && c > 20000 && c < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + c * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const s = str(c);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (us) return `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
  return s;
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
