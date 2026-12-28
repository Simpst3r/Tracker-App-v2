import type { Config, HeroDef, MapDef, ModeDef, Role } from "./types";

export const MODE_GLYPHS: Record<string, string> = {
  Control: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  Escort: "M3 9h13l4 4v3H3zM7 19h.01M17 19h.01",
  Hybrid: "M5 21V4h11l-2 4 2 4H5",
  Push: "M4 12h13M12 6l6 6-6 6",
  Flashpoint: "M13 2 4 14h7l-1 8 9-12h-7z",
};
export const FALLBACK_GLYPH = "M12 3l9 9-9 9-9-9z";

export const ROLE_GLYPHS: Record<Role, string> = {
  T: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z",
  D: "M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  S: "M12 4v16M4 12h16",
};
export const ROLE_NAMES: Record<Role, string> = { T: "Tank", D: "Damage", S: "Support" };

const MODES: ModeDef[] = [
  { name: "Control", color: "#7c3aed", scoring: "control" },
  { name: "Hybrid", color: "#0f766e", scoring: "payload" },
  { name: "Flashpoint", color: "#a16207", scoring: "flashpoint" },
  { name: "Push", color: "#c2410c", scoring: "push" },
  { name: "Escort", color: "#0369a1", scoring: "payload" },
];

const MAP_LIST: Record<string, [string, string[]][]> = {
  Control: [
    ["Antarctic Peninsula", ["Icebreaker", "Labs", "Sublevel"]],
    ["Busan", ["Downtown", "Sanctuary", "MEKA Base"]],
    ["Ilios", ["Lighthouse", "Well", "Ruins"]],
    ["Lijiang Tower", ["Night Market", "Garden", "Control Center"]],
    ["Nepal", ["Village", "Shrine", "Sanctum"]],
    ["Oasis", ["City Center", "Gardens", "University"]],
    ["Samoa", ["Downtown", "Beach", "Volcano"]],
  ],
  Hybrid: [
    ["Blizzard World", []], ["Eichenwalde", []], ["Hollywood", []], ["King's Row", []],
    ["Midtown", []], ["Neon Junction", []], ["Numbani", []], ["Paraíso", []],
  ],
  Flashpoint: [
    ["Aatlis", ["Station", "Garden", "Town Center", "Bazaar", "Resort"]],
    ["New Junk City", ["Arena", "The Ducts", "Refinery", "Junkyard", "Bomb Flats"]],
    ["Suravasa", ["Market", "Garden", "Palace", "Temple", "Ruins"]],
  ],
  Push: [["Colosseo", []], ["Esperança", []], ["New Queen Street", []], ["Runasapi", []]],
  Escort: [
    ["Circuit Royal", []], ["Dorado", []], ["Havana", []], ["Junkertown", []], ["Rialto", []],
    ["Route 66", []], ["Shambali Monastery", []], ["Gibraltar", []], ["Grímsvötn", []],
  ],
};

const SHORT: Record<string, string> = {
  "Antarctic Peninsula": "Antarctic", "Lijiang Tower": "Lijiang", "Blizzard World": "Blizzard", "Neon Junction": "Neon",
  "New Junk City": "Junk City", "New Queen Street": "Queen St", "Circuit Royal": "Circuit", "Shambali Monastery": "Shambali",
  "Eichenwalde": "Eichen", "Junkertown": "Junker", "Esperança": "Esperança", "Gibraltar": "Gibraltar",
};

/** Short name for tight places (match log). */
export function shortMap(name: string, def?: { short?: string }): string {
  if (def?.short) return def.short;
  if (SHORT[name]) return SHORT[name];
  if (name.length <= 10) return name;
  const w = name.split(" ");
  return w[0] === "New" && w[1] ? w[1] : w[0];
}

/** FACEIT League Season 10 map pool (from Hertz, Dec 11 2026). New installs start with only these in pool. */
export const FACEIT_S10_POOL = [
  "Busan", "Nepal", "Samoa",
  "Eichenwalde", "Paraíso", "Neon Junction",
  "Suravasa", "Aatlis", "New Junk City",
  "Colosseo", "Esperança",
  "Junkertown", "Route 66", "Shambali Monastery",
];

const MAPS: MapDef[] = Object.entries(MAP_LIST).flatMap(([mode, list]) =>
  list.map(([name, points]) => ({ name, mode, points, inPool: FACEIT_S10_POOL.includes(name) })),
);

const HERO_LIST: Record<Role, string[]> = {
  T: ["D.Mon", "D.Va", "Domina", "Doomfist", "Hazard", "Junker Queen", "Mauga", "Orisa", "Ramattra", "Reinhardt", "Roadhog", "Sigma", "Winston", "Wrecking Ball", "Zarya"],
  D: ["Anran", "Ashe", "Bastion", "Cassidy", "Echo", "Emre", "Freja", "Genji", "Hanzo", "Junkrat", "Mei", "Pharah", "Reaper", "Shion", "Sierra", "Sojourn", "Soldier: 76", "Symmetra", "Torbjörn", "Tracer", "Vendetta", "Venture", "Widowmaker"],
  S: ["Ana", "Baptiste", "Brigitte", "Doctrine", "Illari", "Jetpack Cat", "Juno", "Kiriko", "Lifeweaver", "Lúcio", "Mercy", "Mizuki", "Moira", "Sombra", "Wuyang", "Zenyatta"],
};

const HEROES: HeroDef[] = (Object.keys(HERO_LIST) as Role[]).flatMap((role) =>
  HERO_LIST[role].map((name) => ({ name, role })),
);

/** Team colors: no green, yellow or red (results) and no orange (their side). */
export const TEAM_SWATCHES = ["#0ea5e9", "#2563eb", "#4f46e5", "#7c3aed", "#c026d3", "#ec4899", "#64748b"];
export const TAG_SWATCHES = ["#3f3f46", "#4f46e5", "#0369a1", "#0f766e", "#15803d", "#a16207", "#c2410c", "#be123c", "#7c3aed"];

export function defaultConfig(): Config {
  return {
    version: 1,
    theme: "system",
    modes: MODES.map((m) => ({ ...m })),
    maps: MAPS.map((m) => ({ ...m, points: [...m.points] })),
    heroes: HEROES.map((h) => ({ ...h })),
    roleIcons: {},
    tags: [
      { name: "Scrim", color: "#0d9488" },
      { name: "OWCS Open", color: "#4f46e5" },
      { name: "Frost League", color: "#0369a1" },
    ],
    patches: [],
    legend: { green: 60, yellow: 50, minGames: 3 },
    worth: {
      lowPct: { on: true, pct: 25, min: 3 },
      streak: { on: true, n: 3 },
      dropping: { on: false, days: 30, drop: 20 },
      problemHero: { on: false, pct: 40, min: 3 },
    },
    backupsKept: 30,
    sidebarOpen: false,
    mapArtTiles: false,
    playerPct: false,
  };
}
