/* Sample team generator. Follows the real cadence (2 scrims + 2 matches a week)
   and Overwatch scoring: Control best of 3 (no draws), Flashpoint first to 3
   (no draws), Push meters per side, Escort/Hybrid checkpoints + meters + time bank. */
import type { Attack, Config, Game, Partner, Patch, PointRound, Review, Role, Series, Slot, TeamData, Comp, Player } from "./types";
import { SLOT_ROLES } from "./types";
import { addDays, today } from "./stats";
import { uid } from "./workbook";
import { FACEIT_S10_POOL } from "./defaults";
import { capFirst } from "./score";

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ROSTER: [string, Role, string[]][] = [
  ["Brick", "T", ["Reinhardt", "Winston", "Sigma", "Domina", "Hazard"]],
  ["Halo", "T", ["D.Va", "Winston", "Ramattra", "Hazard", "Sigma"]],
  ["Vesper", "D", ["Tracer", "Emre", "Genji", "Cassidy", "Sierra", "Ashe"]],
  ["Kito", "D", ["Sojourn", "Ashe", "Cassidy", "Widowmaker", "Freja"]],
  ["Ryn", "D", ["Genji", "Tracer", "Shion", "Anran", "Vendetta"]],
  ["Mako", "D", ["Mei", "Junkrat", "Echo", "Soldier: 76", "Cassidy", "Reaper"]],
  ["Pax", "S", ["Lúcio", "Juno", "Wuyang", "Brigitte", "Sombra"]],
  ["Lumen", "S", ["Kiriko", "Ana", "Mizuki", "Baptiste"]],
  ["Sable", "S", ["Ana", "Baptiste", "Zenyatta", "Illari"]],
];

const ARCHETYPES: [string, string[]][] = [
  ["Winston dive", ["Winston", "Tracer", "Genji", "Lúcio", "Kiriko"]],
  ["Rein brawl", ["Reinhardt", "Cassidy", "Mei", "Lúcio", "Kiriko"]],
  ["Sigma poke", ["Sigma", "Ashe", "Sojourn", "Baptiste", "Ana"]],
  ["Domina rush", ["Domina", "Junkrat", "Sojourn", "Juno", "Mizuki"]],
  ["Hazard dive", ["Hazard", "Tracer", "Shion", "Wuyang", "Kiriko"]],
];
const ENEMY_ARCH: string[][] = [
  ["Winston", "Echo", "Venture", "Brigitte", "Kiriko"],
  ["D.Va", "Tracer", "Sierra", "Sombra", "Kiriko"],
  ["Sigma", "Ashe", "Widowmaker", "Baptiste", "Ana"],
  ["Domina", "Sojourn", "Anran", "Juno", "Mizuki"],
  ["Junker Queen", "Reaper", "Mei", "Lúcio", "Brigitte"],
  ["Hazard", "Freja", "Emre", "Wuyang", "Kiriko"],
  ["D.Mon", "Junkrat", "Shion", "Doctrine", "Ana"],
];
const BANNABLE = ["Sombra", "Ana", "Hazard", "Widowmaker", "Tracer", "Domina", "Kiriko", "Mei", "Lúcio", "Sojourn", "Wuyang", "Cassidy", "Reinhardt"];

const PARTNERS: [string, Partner["rating"], string][] = [
  ["Nightjar", "Good", "Masters"], ["Cobalt Rush", "Good", "Expert"], ["Polar Vortex", "Okay", "Expert"],
  ["Static Bloom", "Good", "Masters"], ["Lanternfish", "Okay", "Advanced"], ["Ember Six", "Bad", "Expert"],
  ["Red Kite", "Okay", "Advanced"], ["Halcyon", "Good", "Masters"],
];
const MATCH_TEAMS = ["Cobalt Rush", "Static Bloom", "Ember Six", "Lanternfish", "Red Kite", "Gilded Owls", "Night Shift", "Vanta", "Polar Vortex", "Stormbreak"];
const TAG_NAMES = ["Ash", "Bolt", "Cirrus", "Dune", "Echo", "Flint", "Gale", "Hex", "Iris", "Jinx", "Koda", "Lux", "Moth", "Nova", "Onyx", "Pike", "Quill", "Rook", "Sage", "Tide"];

export interface SampleResult { data: TeamData; patches: Patch[] }

export function generateSample(cfg: Config, seed = Date.now()): SampleResult {
  const r = rng(seed);
  const pick = <T,>(a: T[]): T => a[Math.floor(r() * a.length)];
  const chance = (p: number) => r() < p;
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  const heroNames = new Set(cfg.heroes.map((h) => h.name));
  const roleOf = new Map(cfg.heroes.map((h) => [h.name, h.role]));
  const valid = (h: string) => heroNames.has(h);
  // Sample series use the FACEIT League Season 10 pool; fall back to "In pool" maps if those names aren't set up.
  const s10 = cfg.maps.filter((m) => FACEIT_S10_POOL.includes(m.name));
  const pool = s10.length >= 10 ? s10 : cfg.maps.filter((m) => m.inPool);
  const modeOf = new Map(cfg.modes.map((m) => [m.name, m]));
  const scoringOf = (map: string) => modeOf.get(cfg.maps.find((m) => m.name === map)?.mode ?? "")?.scoring ?? "control";
  const mapStrength = new Map(pool.map((m) => [m.name, (r() - 0.5) * 0.45]));
  const oppStrength = new Map([...PARTNERS.map((p) => p[0]), ...MATCH_TEAMS].map((t) => [t, (r() - 0.5) * 0.3]));
  const archStrength = new Map(ARCHETYPES.map(([n]) => [n, (r() - 0.5) * 0.25]));

  const players: Player[] = ROSTER.map(([name, role]) => ({ id: uid(), name, role, active: true }));
  const byRole = (role: Role) => ROSTER.filter((p) => p[1] === role);

  const end = today();
  const start = addDays(end, -90);
  const series: Series[] = [];
  const games: Game[] = [];
  const tagNames = cfg.tags.map((t) => t.name).filter((t) => t !== "Scrim");
  const tournaments = tagNames.length ? tagNames.slice(0, 2) : ["OWCS Open"];

  const lineup = (): { ours: Slot[]; arch: string } => {
    const [arch, base] = pick(ARCHETYPES);
    // Rein brawl sometimes runs Sojourn or Reaper instead of Cassidy (matches the sample comp's swaps).
    const comp = arch === "Rein brawl" && chance(0.35) ? base.map((h) => (h === "Cassidy" ? pick(["Sojourn", "Reaper"]) : h)) : base;
    const usedPlayers = new Set<string>();
    const used = new Set<string>();
    const strict = chance(0.75);
    const ours = SLOT_ROLES.map((role, i) => {
      // Who plays this slot: someone with the comp hero when we run the comp.
      const want = comp.filter((h) => roleOf.get(h) === role && !used.has(h));
      const free = byRole(role).filter((p) => !usedPlayers.has(p[0]));
      const able = strict ? free.filter((p) => want.some((h) => p[2].includes(h))) : [];
      const tank = role === "T" && !able.length ? (chance(0.7) ? free[0] : free[1] ?? free[0]) : null;
      const person = tank ?? (able.length ? pick(able) : pick(free));
      usedPlayers.add(person[0]);
      const heroes = person[2];
      const own = want.find((h) => heroes.includes(h));
      let first = strict && own ? own : pick(heroes.filter((h) => !used.has(h))) ?? heroes[0];
      if (used.has(first)) first = heroes.find((h) => !used.has(h)) ?? first;
      used.add(first);
      const list = [first];
      if (chance(0.22)) { const x = pick(heroes.filter((h) => !used.has(h))); if (x) { list.push(x); used.add(x); } }
      if (list.length === 2 && chance(0.15)) { const x = pick(heroes.filter((h) => !used.has(h))); if (x) { list.push(x); used.add(x); } }
      void i;
      return { player: person[0], heroes: list.filter(valid) };
    });
    return { ours, arch };
  };

  const enemy = (): Slot[] => {
    const comp = pick(ENEMY_ARCH);
    const used = new Set<string>();
    return SLOT_ROLES.map((role) => {
      const own = comp.find((h) => roleOf.get(h) === role && !used.has(h));
      const first = own && chance(0.85) ? own : pick(cfg.heroes.filter((h) => h.role === role && !used.has(h.name))).name;
      used.add(first);
      const list = [first];
      if (chance(0.2)) { const s = pick(cfg.heroes.filter((h) => h.role === role && !used.has(h.name))).name; used.add(s); list.push(s); }
      return { player: "", heroes: list.filter(valid) };
    });
  };

  const attack = (caps: number, meters: number | null, time = ""): Attack => ({ caps, meters, time, pct: null });
  /** Hybrid attacks that never took A have a capture % instead of meters. */
  const onPoint = (map: string, w: Attack, l: Attack) => {
    if (!capFirst(modeOf.get(cfg.maps.find((m) => m.name === map)?.mode ?? ""))) return;
    if (w.caps === 0) { w.meters = null; w.pct = int(50, 99); }
    if (l.caps === 0) { l.meters = null; l.pct = w.caps === 0 ? int(0, w.pct! - 1) : int(0, 99); }
  };
  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const scoreGame = (g: Game, map: string, res: "W" | "L" | "D", points: string[]) => {
    const sc = scoringOf(map);
    if (sc === "control") {
      const loserWins = chance(0.4) ? 1 : 0;
      const seq: ("W" | "L")[] = [];
      const win = res === "W" ? "W" : "L", lose = res === "W" ? "L" : "W";
      for (let i = 0; i < loserWins; i++) seq.push(lose);
      seq.push(win);
      const shuffled = shuffle(seq);
      shuffled.push(win);
      g.points = shuffled.map((x, i) => ({ point: points[i % Math.max(points.length, 1)] ?? `Round ${i + 1}`, result: x }));
    } else if (sc === "flashpoint") {
      const loser = int(0, 2);
      const win = res === "W" ? "W" : "L", lose = res === "W" ? "L" : "W";
      const seq = shuffle([...Array(2).fill(win), ...Array(loser).fill(lose)]);
      seq.push(win);
      const order = shuffle(points.length ? points : ["Point 1", "Point 2", "Point 3", "Point 4", "Point 5"]);
      g.points = seq.map((x, i): PointRound => ({ point: order[i % order.length], result: x }));
    } else if (sc === "push") {
      const a = Math.round((20 + r() * 80) * 10) / 10;
      const b = Math.round(Math.max(0, a - (1 + r() * 35)) * 10) / 10;
      if (res === "D") { g.pushUs = 0; g.pushThem = 0; return; }
      const full = chance(0.2);
      if (res === "W") { g.pushUsFull = full; g.pushUs = full ? null : a; g.pushThem = b; }
      else { g.pushThemFull = full; g.pushThem = full ? null : a; g.pushUs = b; }
    } else {
      if (res === "D") {
        // The only clear-cut draw: neither attack got anywhere.
        g.us = attack(0, 0); g.them = attack(0, 0);
        if (capFirst(modeOf.get(cfg.maps.find((m) => m.name === map)?.mode ?? ""))) for (const a of [g.us, g.them]) { a.meters = null; a.pct = int(0, 32); }
        return;
      }
      const winnerFinishes = chance(0.6);
      let w: Attack, l: Attack;
      if (winnerFinishes) {
        const loserFinishes = chance(0.35);
        if (loserFinishes) {
          const tl = int(40, 200);
          w = attack(3, null, mmss(tl)); l = attack(3, null, mmss(Math.max(0, tl - int(10, 90))));
        } else {
          w = attack(3, null, mmss(int(0, 150))); l = attack(int(0, 2), int(0, 90));
        }
      } else {
        const c = int(0, 2);
        const lc = chance(0.5) ? c : Math.max(0, c - 1);
        const wm = int(5, 95);
        w = attack(c, wm); l = attack(lc, lc === c ? Math.max(0, wm - int(1, 40)) : int(0, 90));
      }
      let otW: Attack | null = null, otL: Attack | null = null;
      if (w.caps >= 3 && l.caps >= 3) {
        // Both finished: an overtime round with the banked time decides it.
        otW = attack(int(0, 2), int(5, 60));
        otL = chance(0.5) ? attack(otW.caps, Math.max(0, otW.meters! - int(1, 30))) : attack(Math.max(0, otW.caps - 1), otW.caps ? int(0, 80) : 0);
        if (otL.caps === otW.caps && otL.meters! >= otW.meters!) otL.meters = Math.max(0, otW.meters! - 1);
        if (otW.meters === 0 && otL.meters === 0 && otW.caps === otL.caps) otW.meters = 5;
      }
      onPoint(map, w, l);
      if (otW && otL) onPoint(map, otW, otL);
      if (res === "W") { g.us = w; g.them = l; } else { g.us = l; g.them = w; }
      if (otW && otL) g.ot = [res === "W" ? { us: otW, them: otL } : { us: otL, them: otW }];
    }
  };

  const makeGame = (s: Series, order: number, map: string, progress: number): Game => {
    const { ours, arch } = lineup();
    const theirs = enemy();
    let p = (s.type === "Scrim" ? 0.55 : 0.5) + (mapStrength.get(map) ?? 0) - (oppStrength.get(s.opponent) ?? 0)
      + (archStrength.get(arch) ?? 0) + progress * 0.12;
    p = Math.min(0.9, Math.max(0.1, p));
    const drawable = ["payload", "push"].includes(scoringOf(map));
    const res: "W" | "L" | "D" = drawable && s.type === "Scrim" && chance(0.05) ? "D" : chance(p) ? "W" : "L";
    const ourHeroes = new Set(ours.flatMap((x) => x.heroes));
    const theirHeroes = new Set(theirs.flatMap((x) => x.heroes));
    const g: Game = {
      id: uid(), seriesId: s.id, order, map, result: res, points: [],
      us: attack(0, null), them: attack(0, null), ot: [], pushUs: null, pushThem: null, pushUsFull: false, pushThemFull: false,
      ourBan: "", theirBan: "",
      ours, theirs, replay: chance(0.7) ? Array.from({ length: 6 }, () => "ABCDEFGHJKMNPQRSTVWXYZ0123456789"[int(0, 31)]).join("") : "",
    };
    // A banned hero is out for both teams, so neither lineup can have it.
    const free = BANNABLE.filter((h) => valid(h) && !ourHeroes.has(h) && !theirHeroes.has(h));
    g.ourBan = pick(free) ?? "";
    g.theirBan = pick(free.filter((h) => h !== g.ourBan)) ?? "";
    scoreGame(g, map, res, cfg.maps.find((m) => m.name === map)?.points ?? []);
    return g;
  };

  /** Play one series the way it's played: map 1 is Control, then the loser of each map picks the next
   * mode from those not played yet. Once 5 maps are in, every mode opens up again. Maps never repeat. */
  const playSeries = (s: Series, progress: number, done: (gs: Game[]) => boolean, noDraws: boolean) => {
    const modes = [...new Set(pool.map((m) => m.mode))];
    const out: Game[] = [];
    const used = new Set<string>();
    let mode = modes.includes("Control") ? "Control" : modes[0];
    while (!done(out)) {
      const choices = pool.filter((m) => m.mode === mode && !used.has(m.name));
      // Now and then a scrim tries a map outside the pool.
      const extra = s.type === "Scrim" && chance(0.02) ? cfg.maps.filter((x) => x.mode === mode && !pool.includes(x) && !used.has(x.name)) : [];
      const m = extra.length ? pick(extra) : choices.length ? pick(choices) : pick(pool.filter((x) => !used.has(x.name)));
      if (!m) break;
      used.add(m.name);
      const g = makeGame(s, out.length + 1, m.name, progress);
      if (noDraws && g.result === "D") { g.result = "W"; scoreGame(g, m.name, "W", m.points); }
      out.push(g);
      const played = new Set(out.map((x) => cfg.maps.find((p) => p.name === x.map)?.mode));
      const open = out.length >= 5 ? modes.filter((x) => x !== m.mode) : modes.filter((x) => !played.has(x));
      const left = open.filter((x) => pool.some((p) => p.mode === x && !used.has(p.name)));
      // The loser picks. When we lost, lean toward our better modes; when they lost, toward our worse ones.
      const ourEdge = (x: string) => {
        const ms = pool.filter((p) => p.mode === x && !used.has(p.name));
        return ms.reduce((t, p) => t + (mapStrength.get(p.name) ?? 0), 0) / Math.max(1, ms.length);
      };
      const ranked = [...left].sort((a, b) => ourEdge(b) - ourEdge(a));
      const lean = chance(0.6);
      mode = !ranked.length ? pick(modes) : !lean ? pick(ranked) : g.result === "L" ? ranked[0] : ranked[ranked.length - 1];
    }
    games.push(...out);
  };

  let d = start;
  while (d <= end) {
    const dow = new Date(d + "T12:00:00").getDay();
    const progress = (new Date(d).getTime() - new Date(start).getTime()) / (90 * 864e5);
    if (dow === 2 || dow === 4) {
      const s: Series = { id: uid(), date: d, type: "Scrim", tournament: "", opponent: pick(PARTNERS)[0], favorite: false, live: false, note: "" };
      series.push(s);
      const n = chance(0.35) ? 6 : int(4, 6);
      playSeries(s, progress, (gs) => gs.length >= n, false);
    }
    if (dow === 6 || dow === 0) {
      const t = dow === 6 ? tournaments[0] : tournaments[1] ?? tournaments[0];
      const s: Series = { id: uid(), date: d, type: "Match", tournament: t, opponent: pick(MATCH_TEAMS), favorite: false, live: false, note: "" };
      series.push(s);
      const first3 = (gs: Game[]) => gs.filter((g) => g.result === "W").length >= 3 || gs.filter((g) => g.result === "L").length >= 3;
      playSeries(s, progress, first3, true);
    }
    d = addDays(d, 1);
  }
  shuffle(series).slice(0, 2).forEach((s) => (s.favorite = true));

  const partners: Partner[] = PARTNERS.map(([name, rating, skill]) => ({
    id: uid(), name, rating, skill, discords: [`${name.toLowerCase().replace(/\s+/g, "")}_mgr`],
    note: rating === "Bad" ? "Often late, leaves early." : rating === "Good" ? "Reliable, good comms." : "",
    ...(() => {
      const names = shuffle(TAG_NAMES).slice(0, 5);
      return {
        players: SLOT_ROLES.map((role, i) => ({ name: names[i], role })),
        tags: [`${names[0]}#${int(1000, 99999)}`],
      };
    })(),
  }));

  const losses = games.filter((g) => g.result === "L");
  const reviews: Review[] = shuffle(losses).slice(0, 14).map((g, i) => {
    const sr = series.find((s) => s.id === g.seriesId)!;
    const done = sr.date < addDays(end, -21) && chance(0.8);
    const by = chance(0.5) ? "Coach" : pick(ROSTER)[0];
    return {
      id: uid(), gameId: g.id, priority: i % 4 === 0 ? "High" : i % 3 === 0 ? "Low" : "Medium",
      requestedBy: by, forWho: chance(0.6) ? "Team" : pick(ROSTER)[0], done, created: sr.date,
      notes: done || chance(0.4)
        ? [{ id: uid(), by: "Coach", date: addDays(sr.date, 1), text: pick(["Late rotations on second point.", "Staggered into choke after first fight.", "Lost every first pick; check sightlines.", "Ult tracking off in overtime.", "Dive target calls unclear."]) }]
        : [],
    };
  });

  // Rein brawl also runs with Sojourn or Reaper in place of Cassidy (example swaps).
  const SAMPLE_SWAPS: Record<string, string[]> = { Cassidy: ["Sojourn", "Reaper"] };
  const comps: Comp[] = ARCHETYPES.slice(0, 4).map(([name, heroes]) => {
    const hs = heroes.filter(valid);
    return { id: uid(), name, heroes: hs, swaps: hs.map((h) => (name === "Rein brawl" ? (SAMPLE_SWAPS[h] ?? []).filter(valid) : [])) };
  });

  const patches: Patch[] = [
    { date: addDays(end, -70), label: "Season patch" },
    { date: addDays(end, -28), label: "Mid-season" },
  ];

  return {
    data: { teamName: "Sample Team", event: "", shortName: "", shortEvent: "", players, series, games, reviews, partners, comps },
    patches,
  };
}
