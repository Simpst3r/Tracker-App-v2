import { describe, expect, it } from "vitest";
import { abbreviate } from "../components/art";
import { defaultConfig } from "./defaults";
import { deleteGame, deleteSeries, gamesOf } from "./entry";
import { generateSample } from "./sample";
import { seriesSummary } from "./summary";
import { undoConfig, undoData } from "./undo";

const cfg = defaultConfig();
const { data } = generateSample(cfg, 7);

describe("undo", () => {
  it("puts back a series with its maps and reviews, and keeps edits made since", () => {
    const s = data.series.find((x) => data.reviews.some((r) => gamesOf(data, x.id).some((g) => g.id === r.gameId)))!;
    const after = structuredClone(data);
    deleteSeries(after, s.id);
    const back = undoData(data, after);
    const other = after.series.find((x) => x.id !== s.id)!;
    other.opponent = "Edited later";
    back(after);
    expect(after.series.map((x) => x.id)).toEqual(data.series.map((x) => x.id));
    expect(after.games.length).toBe(data.games.length);
    expect(after.reviews).toEqual(data.reviews);
    expect(after.series.find((x) => x.id === other.id)!.opponent).toBe("Edited later");
  });
  it("puts a deleted map back in its place", () => {
    const after = structuredClone(data);
    const list = gamesOf(data, data.series[0].id);
    deleteGame(after, list[1].id);
    undoData(data, after)(after);
    expect(gamesOf(after, data.series[0].id)).toEqual(list);
  });
  it("puts back settings lists without touching the rest", () => {
    const after = { ...cfg, heroes: cfg.heroes.slice(1) };
    const c = undoConfig(cfg, after)({ ...after, theme: "dark" });
    expect(c.heroes).toBe(cfg.heroes);
    expect(c.theme).toBe("dark");
  });
});

describe("text", () => {
  it("abbreviates team and event names", () => {
    expect(abbreviate("Esports Team A")).toBe("ETA");
    expect(abbreviate("Faceit League Season 6")).toBe("FLS6");
    expect(abbreviate("FACEIT League Season 10")).toBe("FLS10");
    expect(abbreviate("OWCS Open")).toBe("OWCSO");
    expect(abbreviate("Lanternfish")).toBe("LANT");
    expect(abbreviate("")).toBe("");
  });
  it("summary has a title, a date and one line per map", () => {
    const s = data.series[0];
    const lines = seriesSummary(data, cfg, s).split("\n");
    expect(lines).toHaveLength(2 + gamesOf(data, s.id).length);
    expect(lines[0]).toContain(`**Sample Team vs ${s.opponent}**`);
  });
});
