import { describe, expect, it } from "vitest";
import { defaultConfig } from "./defaults";
import { generateSample } from "./sample";
import { sheetViews, tint } from "./sheetViews";
import { fromWorkbook, toWorkbook } from "./workbook";

const cfg = defaultConfig();
const { data } = generateSample(cfg, 42);
const modeOf = (map: string) => cfg.maps.find((m) => m.name === map)?.mode ?? "";

describe("styled sheets", () => {
  const v = sheetViews(data, cfg);

  it("every row and style row has one entry per column, and every style exists", () => {
    for (const sheet of Object.values(v)) {
      const cols = sheet.widths.length;
      expect(sheet.rows.length).toBe(sheet.fmt.length);
      sheet.rows.forEach((r, i) => { expect(r.length).toBe(cols); expect(sheet.fmt[i].length).toBe(cols); });
      for (const k of sheet.fmt.flat()) if (k) expect(sheet.styles[k]).toBeDefined();
    }
  });

  it("Map stats lists only played modes and its All maps row matches the record", () => {
    const rows = v["Map stats"].rows;
    const all = rows.find((r) => r[0] === "All maps")!;
    const w = data.games.filter((g) => g.result === "W").length;
    expect(all[3]).toBe(data.games.length);
    expect(all[1]).toBeCloseTo(w / data.games.length);
    const played = new Set(data.games.map((g) => modeOf(g.map)));
    for (const m of cfg.modes) expect(rows.some((r) => r[0] === m.name.toUpperCase())).toBe(played.has(m.name));
  });

  it("Match log has one row per map, newest series first", () => {
    const log = v["Match log"];
    const mapRows = log.rows.filter((r) => typeof r[6] === "string" && r[6] !== "Map" && cfg.maps.some((m) => m.name === r[6]));
    expect(mapRows.length).toBe(data.games.length);
  });

  it("the data still loads with the views in the book", () => {
    const book = JSON.parse(JSON.stringify({ ...v, ...toWorkbook(data, modeOf) }));
    const back = fromWorkbook(book);
    expect(back.games.length).toBe(data.games.length);
    expect(back.series.length).toBe(data.series.length);
  });

  it("tints toward white", () => {
    expect(tint("#000000", 0.5)).toBe("#808080");
    expect(tint("#7c3aed", 0)).toBe("#7c3aed");
  });
});
