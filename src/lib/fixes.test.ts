import { describe, expect, it } from "vitest";
import { defaultConfig } from "./defaults";
import { blankGame, changeMap } from "./entry";
import { applyRenames, noteRename } from "./renames";
import { generateSample } from "./sample";
import { deriveResult, playedOt, scoreShort } from "./score";
import { compMatches, compSpots, defaultFilter, enemyHeroes, groupRec, newestFirst, rangeEnd, rangeStart, topCut, triosOf, views, worthFlags } from "./stats";
import type { Role, Series } from "./types";
import { emptySlots } from "./workbook";

const cfg = defaultConfig();
const inMode = (mode: string) => cfg.maps.filter((m) => m.mode === mode).map((m) => m.name);

describe("most-played star", () => {
  const stars = (ns: number[]) => ns.filter((n) => n >= topCut(ns, 3));
  it("marks the top 2, or 1 in a short list", () => {
    expect(stars([10, 8, 5, 4])).toEqual([10, 8]);
    expect(stars([10, 8, 5])).toEqual([10]);
    expect(stars([10, 8])).toEqual([10]);
  });
  it("never marks low counts, lone rows or ties that say nothing", () => {
    expect(stars([2, 1, 1, 1])).toEqual([]);
    expect(stars([9, 2, 1, 1])).toEqual([9]);
    expect(stars([9])).toEqual([]);
    expect(stars([3, 3, 3, 3])).toEqual([]);
    expect(stars([9, 5, 5, 1])).toEqual([9]);
    expect(stars([7, 7, 5, 1])).toEqual([7, 7]);
    expect(stars([7, 7, 5])).toEqual([]);
  });
});

describe("maps without a result", () => {
  const { data } = generateSample(cfg, 7);
  const vs = views(data, cfg);
  it("never show as 0–0 and do not hide a losing streak", () => {
    const map = vs[0].g.map;
    const lost = [1, 2, 3].map((order) => ({ ...vs[0], g: { ...vs[0].g, order, result: "L" as const } }));
    const open = { ...vs[0], g: { ...vs[0].g, result: "" as const } };
    expect(groupRec([open], (v) => v.g.map).has(map)).toBe(false);
    expect(worthFlags([...lost, open], cfg.worth).some((f) => f.rule === "Losing streak")).toBe(true);
  });
});

describe("dates", () => {
  it("puts the series entered last first on the same day", () => {
    const s = (id: string, date: string) => ({ id, date }) as Series;
    expect(newestFirst([s("a", "2026-12-01"), s("b", "2026-12-02"), s("c", "2026-12-02")]).map((x) => x.id)).toEqual(["c", "b", "a"]);
  });
  it("ignores a year that is still being typed", () => {
    const f = { ...defaultFilter(), range: "custom" as const, from: "0202-12-01", to: "0002-12-01" };
    expect([rangeStart(f, cfg), rangeEnd(f)]).toEqual(["", ""]);
  });
});

describe("changing the map", () => {
  it("drops the old mode's score and a draw the new mode can't have", () => {
    const g = { ...blankGame("s", 1, emptySlots()), map: inMode("Escort")[0], result: "D" as const };
    g.us = { caps: 2, meters: 10, time: "", pct: null };
    changeMap(g, inMode("Control")[0], cfg);
    expect([g.us.caps, g.us.meters, g.result]).toEqual([0, null, ""]);
  });
  it("keeps the score within a mode", () => {
    const [a, b] = inMode("Push");
    const g = { ...blankGame("s", 1, emptySlots()), map: a, pushUs: 50, result: "W" as const };
    changeMap(g, b, cfg);
    expect([g.map, g.pushUs, g.result]).toEqual([b, 50, "W"]);
  });
});

it("overtime left over from a corrected score no longer counts", () => {
  const at = (caps: number, meters: number | null = null) => ({ caps, meters, time: "", pct: null });
  const g = { ...blankGame("s", 1, emptySlots()), us: at(3), them: at(2, 5), ot: [{ us: at(0, 1), them: at(1, 2) }] };
  expect(playedOt(g)).toEqual([]);
  expect(deriveResult(g, "payload")).toBe("W");
  expect(scoreShort(g, "payload")).not.toContain("OT");
  expect(playedOt({ ...g, them: at(3) })).toHaveLength(1);
});

it("a rename reaches team files saved before it", () => {
  const { data } = generateSample(cfg, 3);
  const old = data.games[0].map;
  let c = { ...cfg, maps: cfg.maps.map((m) => (m.name === old ? { ...m, name: "B" } : m)) };
  c = noteRename(c, "maps", old, "A");
  c = noteRename(c, "maps", "A", "B");
  expect(applyRenames(structuredClone(data), c).games[0].map).toBe("B");
  // The old name is a real map again: leave it alone.
  expect(applyRenames(structuredClone(data), { ...c, maps: cfg.maps }).games[0].map).toBe(old);
});

it("comp heroes stand in the spot of their role whatever order they were picked in", () => {
  const roles = new Map<string, Role>([["Ana", "S"], ["Mei", "D"], ["Sigma", "T"]]);
  expect(compSpots(["Ana"], roles)).toEqual([-1, -1, -1, 0, -1]);
  expect(compSpots(["Ana", "Mei", "Sigma"], roles)).toEqual([2, 1, -1, 0, -1]);
});

describe("two players on the same hero", () => {
  const slots = (hs: string[][]) => hs.map((heroes, i) => ({ player: `P${i}`, heroes }));
  const g = { ...blankGame("s", 1, slots([["Winston"], ["Tracer"], ["Tracer"], ["Ana"], ["Lúcio"]])), theirs: slots([["Orisa"], ["Ashe"], ["Mei", "Ashe"], ["Ana"], ["Kiriko"]]), result: "W" as const };
  it("matches a comp only when each of its slots has its own start", () => {
    expect(compMatches(["Winston", "Tracer", "Genji", "Ana", "Lúcio"], g)).toBe(false);
    expect(compMatches(["Winston", "Tracer", "Tracer", "Ana", "Lúcio"], g)).toBe(true);
    expect(compMatches(["Winston", "Genji", "Echo", "Ana", "Lúcio"], g, [[], ["Tracer"], ["Tracer"], [], []])).toBe(true);
    const one = { ...g, ours: slots([["Winston"], ["Tracer"], ["Echo"], ["Ana"], ["Lúcio"]]) };
    expect(compMatches(["Winston", "Tracer", "Tracer", "Ana", "Lúcio"], one)).toBe(false);
  });
  it("counts a shared hero once per map", () => {
    expect(enemyHeroes(g).filter((h) => h === "Ashe")).toHaveLength(1);
    expect(triosOf(["A", "A", "B", "C"])).toEqual(["A · B · C"]);
  });
});
