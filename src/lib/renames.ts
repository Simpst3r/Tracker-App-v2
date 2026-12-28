import type { Config, TeamData } from "./types";

type Kind = "maps" | "heroes" | "tags";

/** Remembers a rename for the team files that are not open right now. */
export function noteRename(c: Config, kind: Kind, old: string, next: string): Config {
  const list = { ...(c.renames?.[kind] ?? {}), [old]: next };
  delete list[next]; // the name is in use again
  return { ...c, renames: { ...c.renames, [kind]: list } };
}

/** Brings a team file up to the current names. A name that still exists in Settings is left alone. */
export function applyRenames(d: TeamData, c: Config): TeamData {
  const fixer = (kind: Kind) => {
    const list = c.renames?.[kind] ?? {}, now = new Set(c[kind].map((x) => x.name));
    return (name: string) => {
      let n = name;
      for (let i = 0; i < 20 && list[n] !== undefined && !now.has(n); i++) n = list[n];
      return n;
    };
  };
  const map = fixer("maps"), hero = fixer("heroes"), tag = fixer("tags");
  for (const s of d.series) s.tournament = tag(s.tournament);
  for (const g of d.games) {
    g.map = map(g.map);
    g.ourBan = hero(g.ourBan);
    g.theirBan = hero(g.theirBan);
    for (const s of [...g.ours, ...g.theirs]) s.heroes = s.heroes.map(hero);
  }
  for (const x of d.comps) { x.heroes = x.heroes.map(hero); x.swaps = (x.swaps ?? []).map((l) => l.map(hero)); }
  return d;
}
