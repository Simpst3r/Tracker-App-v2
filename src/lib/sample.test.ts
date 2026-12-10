import { describe, expect, it } from "vitest";
import { defaultConfig } from "./defaults";
import { generateSample } from "./sample";
import { deriveResult } from "./score";
import { fromWorkbook, toWorkbook } from "./workbook";
import type { Scoring } from "./types";

const cfg = defaultConfig();
const scoringOf = (map: string) => {
  const mode = cfg.maps.find((m) => m.name === map)!.mode;
  return cfg.modes.find((m) => m.name === mode)!.scoring as Scoring;
};

describe("sample data", () => {
  const { data } = generateSample(cfg, 42);

  it("follows the weekly cadence", () => {
    const scrims = data.series.filter((s) => s.type === "Scrim");
    const matches = data.series.filter((s) => s.type === "Match");
    expect(scrims.length).toBeGreaterThanOrEqual(24);
    expect(matches.length).toBeGreaterThanOrEqual(24);
    for (const s of scrims) {
      const n = data.games.filter((g) => g.seriesId === s.id).length;
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(6);
    }
    for (const s of matches) {
      const gs = data.games.filter((g) => g.seriesId === s.id);
      const w = gs.filter((g) => g.result === "W").length, l = gs.filter((g) => g.result === "L").length;
      expect(Math.max(w, l)).toBe(3);
      expect(gs.length).toBeLessThanOrEqual(5);
      expect(gs.every((g) => g.result !== "D")).toBe(true);
    }
  });

  it("only produces valid scorelines", () => {
    for (const g of data.games) {
      const sc = scoringOf(g.map);
      if (sc === "control" || sc === "flashpoint") {
        expect(g.result).not.toBe("D");
        const w = g.points.filter((p) => p.result === "W").length;
        const l = g.points.filter((p) => p.result === "L").length;
        const need = sc === "control" ? 2 : 3;
        expect(Math.max(w, l)).toBe(need);
        expect(Math.min(w, l)).toBeLessThan(need);
        // The last point played decides the map.
        expect(g.points[g.points.length - 1].result).toBe(g.result);
      }
      expect(deriveResult(g, sc)).toBe(g.result);
    }
  });

  it("keeps banned heroes out of both lineups and avoids exact mirrors", () => {
    let mirrors = 0;
    for (const g of data.games) {
      const all = [...g.ours, ...g.theirs].flatMap((s) => s.heroes);
      if (g.ourBan) expect(all).not.toContain(g.ourBan);
      if (g.theirBan) expect(all).not.toContain(g.theirBan);
      const a = g.ours.map((s) => s.heroes[0]).sort().join(), b = g.theirs.map((s) => s.heroes[0]).sort().join();
      if (a === b) mirrors++;
    }
    expect(mirrors / data.games.length).toBeLessThan(0.02);
  });

  it("uses up to 3 heroes per player and 5 per side", () => {
    for (const g of data.games) {
      expect(g.ours).toHaveLength(5);
      expect(g.theirs).toHaveLength(5);
      for (const s of [...g.ours, ...g.theirs]) {
        expect(s.heroes.length).toBeGreaterThanOrEqual(1);
        expect(s.heroes.length).toBeLessThanOrEqual(3);
      }
    }
  });

  it("survives a spreadsheet round trip", () => {
    const modeOf = (m: string) => cfg.maps.find((x) => x.name === m)?.mode ?? "";
    const back = fromWorkbook(JSON.parse(JSON.stringify(toWorkbook(data, modeOf))));
    expect(back.series).toEqual(data.series);
    expect(back.games).toEqual(data.games);
    expect(back.players).toEqual(data.players);
    expect(back.reviews).toEqual(data.reviews);
    expect(back.partners).toEqual(data.partners);
    expect(back.comps).toEqual(data.comps);
    expect(back.teamName).toBe(data.teamName);
  });
});
