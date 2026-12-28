export type Role = "T" | "D" | "S";
export type Result = "W" | "L" | "D";
export type SeriesType = "Scrim" | "Match";
export type Scoring = "control" | "flashpoint" | "payload" | "push";
export type Priority = "High" | "Medium" | "Low";

/* ---------- App-wide config (config.json) ---------- */

export interface ModeDef {
  name: string;
  color: string;
  scoring: Scoring;
  /** Payload modes only: attackers take point A before there is a payload (Hybrid). Unset = by name. */
  capFirst?: boolean;
  icon?: string; // data URL; falls back to built-in glyph
}

export interface MapDef {
  name: string;
  short?: string; // shown in the match log
  mode: string;
  points: string[]; // Control / Flashpoint point names
  art?: string; // data URL
  inPool: boolean;
}

export interface HeroDef {
  name: string;
  role: Role;
  portrait?: string; // data URL
}

export interface TagDef {
  name: string; // "Scrim" or a tournament name
  color: string;
}

export interface Patch {
  date: string; // yyyy-mm-dd
  label: string;
}

export interface Legend {
  green: number; // >= green
  yellow: number; // >= yellow, below is red
  minGames: number; // fewer = faded
}

export interface WorthRules {
  lowPct: { on: boolean; pct: number; min: number };
  streak: { on: boolean; n: number };
  dropping: { on: boolean; days: number; drop: number };
  problemHero: { on: boolean; pct: number; min: number };
}

export interface Config {
  version: number;
  theme: "light" | "dark" | "system";
  modes: ModeDef[];
  maps: MapDef[];
  heroes: HeroDef[];
  roleIcons: Partial<Record<Role, string>>;
  tags: TagDef[];
  patches: Patch[];
  legend: Legend;
  worth: WorthRules;
  backupsKept: number;
  lastProfile?: string;
  sidebarOpen: boolean;
  /** Show each map's art behind its tiles (match log, boards). */
  mapArtTiles: boolean;
  /** Show each player's win % on the player tabs in Heroes. */
  playerPct: boolean;
  /** Old name to new name. Settings are shared by every team, so a team file saved before a rename is updated when it opens. */
  renames?: Partial<Record<"maps" | "heroes" | "tags", Record<string, string>>>;
}

/* ---------- Team data (one .xlsx per team) ---------- */

export interface Player {
  id: string;
  name: string;
  role: Role;
  active: boolean;
}

export interface Series {
  id: string;
  date: string; // yyyy-mm-dd
  type: SeriesType;
  tournament: string; // only for Match
  opponent: string;
  favorite: boolean;
  live: boolean;
  note: string;
}

export interface PointRound {
  point: string;
  result: "W" | "L" | "";
}

export interface Attack {
  caps: number; // 0..3, 3 = completed
  meters: number | null; // payload distance since the last captured point (or the start); more is always better
  pct?: number | null; // Hybrid with no point taken: how much of A was captured, 0-99
  time: string; // time left, mm:ss
}

export interface Slot {
  player: string; // our player name; empty for enemies
  heroes: string[]; // up to 3, first = started on
}

export interface Game {
  id: string;
  seriesId: string;
  order: number;
  map: string;
  result: Result | "";
  points: PointRound[];
  us: Attack;
  them: Attack;
  /** Hybrid/Escort overtime rounds, played when both teams finished the round before. */
  ot: { us: Attack; them: Attack }[];
  pushUs: number | null;
  pushThem: number | null;
  pushUsFull: boolean;
  pushThemFull: boolean;
  ourBan: string;
  theirBan: string;
  ours: Slot[]; // 5 rows, T D D S S
  theirs: Slot[]; // 5 rows, T D D S S
  replay: string;
}

export interface ReviewNote {
  id: string;
  by: string;
  date: string;
  text: string;
}

export interface Review {
  id: string;
  gameId: string;
  priority: Priority;
  requestedBy: string;
  forWho: string; // "Team" or a player
  done: boolean;
  created: string;
  notes: ReviewNote[];
}

export interface PartnerPlayer {
  name: string;
  role: Role | "";
}

export interface Partner {
  id: string;
  name: string;
  rating: "Good" | "Okay" | "Bad" | "";
  skill: string;
  discords: string[];
  tags: string[]; // battletags
  note: string;
  players: PartnerPlayer[]; // roster
}

export interface Comp {
  id: string;
  name: string;
  heroes: string[]; // 5
  /** Heroes that can stand in for heroes[i] without changing the comp (same index). */
  swaps: string[][];
}

export interface TeamData {
  teamName: string;
  /** League or event the team is in; empty = tournament of the newest match. */
  event?: string;
  /** Hand-set abbreviations for the collapsed sidebar; empty = made from the names. */
  shortName?: string;
  shortEvent?: string;
  /** Tints the sidebar badge and Dashboard button; empty = the default look. */
  color?: string;
  players: Player[];
  series: Series[];
  games: Game[];
  reviews: Review[];
  partners: Partner[];
  comps: Comp[];
}

export const SLOT_ROLES: Role[] = ["T", "D", "D", "S", "S"];
