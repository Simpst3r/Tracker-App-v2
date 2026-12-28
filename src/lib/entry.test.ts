import { describe, expect, it } from "vitest";
import { defaultConfig } from "./defaults";
import { blankGame, missingOf, replayCode, untouched } from "./entry";
import { generateSample } from "./sample";
import { find, searchItems } from "./search";
import { fromWorkbook, toWorkbook } from "./workbook";

const slots = (n: number) => Array.from({ length: 5 }, (_, i) => ({ player: `P${i}`, heroes: i < n ? [`H${i}`] : [] }));

describe("map entry", () => {
  it("lists what a map still needs", () => {
    const g = blankGame("s", 1, slots(5));
    expect(untouched(g)).toBe(true);
    expect(missingOf(g)).toEqual(["map", "result", "their lineup", "bans"]);
    Object.assign(g, { map: "Busan", result: "W", theirs: slots(4), ourBan: "Ana" });
    expect(untouched(g)).toBe(false);
    expect(missingOf(g)).toEqual(["their lineup", "their ban"]);
    Object.assign(g, { theirs: slots(5), theirBan: "Mei" });
    expect(missingOf(g)).toEqual([]);
  });
  it("only takes text that looks like a replay code", () => {
    expect(replayCode(" jnk4vk\n")).toBe("JNK4VK");
    for (const t of ["", "ABC12", "ABCDEFG", "AB 12C", "1:20.5"]) expect(replayCode(t)).toBe("");
  });
});

describe("quick search", () => {
  const cfg = defaultConfig();
  const { data } = generateSample(cfg, 7);
  const items = searchItems(data, cfg);
  it("finds maps without accents, teams and replay codes", () => {
    const map = items.find((x) => x.label === "Paraíso" || x.label === "Esperança")!;
    expect(find(items, map.label === "Paraíso" ? "paraiso" : "esperanca")[0].id).toBe(map.id);
    const g = data.games.find((x) => x.replay)!;
    expect(find(items, g.replay.toLowerCase())[0]).toMatchObject({ kind: "replay", id: g.seriesId });
    expect(find(items, data.series[0].opponent).some((x) => x.kind === "team")).toBe(true);
    expect(find(items, "zzzzqq")).toEqual([]);
  });
  it("keeps the team color in the file", () => {
    expect(fromWorkbook(toWorkbook({ ...data, color: "#0ea5e9" }, () => "Hybrid")).color).toBe("#0ea5e9");
    expect(fromWorkbook(toWorkbook({ ...data, color: "blue" }, () => "Hybrid")).color).toBe("");
  });
});
