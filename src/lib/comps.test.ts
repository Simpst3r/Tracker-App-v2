import { describe, expect, it } from "vitest";
import { compMatches, fillComp } from "./stats";
import type { Game, Role } from "./types";

const game = (ours: [string, string][]) => ({ id: "g", ours: ours.map(([player, h]) => ({ player, heroes: [h] })) }) as unknown as Game;
const roleOf = new Map<string, Role>([["Reinhardt", "T"], ["Cassidy", "D"], ["Mei", "D"], ["Sojourn", "D"], ["Reaper", "D"], ["Lúcio", "S"], ["Kiriko", "S"]]);
const rein = ["Reinhardt", "Cassidy", "Mei", "Lúcio", "Kiriko"];

describe("comp swaps", () => {
  it("matches the core five", () => {
    expect(compMatches(rein, game([["a", "Reinhardt"], ["b", "Cassidy"], ["c", "Mei"], ["d", "Lúcio"], ["e", "Kiriko"]]))).toBe(true);
  });
  it("matches when a swap stands in", () => {
    const g = game([["a", "Reinhardt"], ["b", "Sojourn"], ["c", "Mei"], ["d", "Lúcio"], ["e", "Kiriko"]]);
    expect(compMatches(rein, g)).toBe(false);
    expect(compMatches(rein, g, [[], ["Sojourn", "Reaper"], [], [], []])).toBe(true);
  });
  it("does not let one hero fill two slots", () => {
    const g = game([["a", "Reinhardt"], ["b", "Sojourn"], ["c", "Reaper"], ["d", "Lúcio"], ["e", "Kiriko"]]);
    expect(compMatches(rein, g, [[], ["Sojourn"], ["Sojourn"], [], []])).toBe(false);
  });
});

describe("fill comp", () => {
  it("puts each hero on the player who usually plays it", () => {
    const rows = game([["Brick", ""], ["Vesper", ""], ["Mako", ""], ["Pax", ""], ["Lumen", ""]]).ours;
    const history = [game([["Brick", "Reinhardt"], ["Vesper", "Mei"], ["Mako", "Cassidy"], ["Pax", "Kiriko"], ["Lumen", "Lúcio"]])];
    expect(fillComp(rein, rows, roleOf, history)).toEqual(["Reinhardt", "Mei", "Cassidy", "Kiriko", "Lúcio"]);
  });
  it("keeps the comp order with no history", () => {
    const rows = game([["", ""], ["", ""], ["", ""], ["", ""], ["", ""]]).ours;
    expect(fillComp(rein, rows, roleOf, [])).toEqual(rein);
  });
});
