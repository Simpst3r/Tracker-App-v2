import type { Config, TeamData } from "./types";

/* Deleting is instant and can be undone. Undo puts back only what the delete touched,
   so anything entered in the meantime stays. */
type Row = { id: string };
const LISTS = ["players", "series", "games", "reviews", "partners", "comps"] as const;

/** Returns a function that puts back every row that `after` lost or changed compared with `before`. */
export function undoData(before: TeamData, after: TeamData): (d: TeamData) => void {
  const touched = LISTS.map((k) => {
    const left = new Map((after[k] as Row[]).map((x) => [x.id, JSON.stringify(x)]));
    return { k, rows: (before[k] as Row[]).map((row, at) => ({ row, at })).filter(({ row }) => left.get(row.id) !== JSON.stringify(row)) };
  });
  return (d) => {
    for (const { k, rows } of touched) {
      const list = d[k] as Row[];
      for (const { row, at } of rows) {
        const i = list.findIndex((x) => x.id === row.id);
        if (i >= 0) list[i] = structuredClone(row);
        else list.splice(Math.min(at, list.length), 0, structuredClone(row));
      }
    }
  };
}

/** Same for settings: puts back the lists the delete changed. */
export function undoConfig(before: Config, after: Config): (c: Config) => Config {
  const changed = (Object.keys(before) as (keyof Config)[]).filter((k) => before[k] !== after[k]);
  return (c) => ({ ...c, ...Object.fromEntries(changed.map((k) => [k, before[k]])) });
}
