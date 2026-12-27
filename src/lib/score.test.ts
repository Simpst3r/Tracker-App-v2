import { describe, expect, it } from "vitest";
import { blankGame } from "./entry";
import { applyScore, capFirst, deriveResult, needsOvertime, reachShort, scoreShort } from "./score";
import { objectives } from "./stats";
import type { Attack, Game, Series } from "./types";
import { emptySlots, fromWorkbook, toWorkbook } from "./workbook";

const atk = (caps: number, meters: number | null = null, time = "", pct: number | null = null): Attack => ({ caps, meters, time, pct });
const game = (p: Partial<Game>): Game => ({ ...blankGame("s", 1, emptySlots()), ...p });
const payload = (us: Attack, them: Attack, ot: Game["ot"] = []) => deriveResult(game({ us, them, ot }), "payload");

describe("Escort and Hybrid", () => {
  it("more points wins", () => {
    expect(payload(atk(2, 3), atk(1, 90))).toBe("W");
    expect(payload(atk(1, 90), atk(3, null, "0:10"))).toBe("L");
  });
  it("same points: farther wins, even by a little", () => {
    expect(payload(atk(1, 45.3), atk(1, 45.2))).toBe("W");
    expect(payload(atk(2), atk(2, 1))).toBe("L");
    expect(payload(atk(0, 20), atk(0, 45))).toBe("L");
  });
  it("same rounded distance is left to the coach, no movement at all is a draw", () => {
    expect(payload(atk(1, 45), atk(1, 45))).toBe("");
    expect(payload(atk(2), atk(2))).toBe("");
    expect(payload(atk(0, 0), atk(0, 0))).toBe("D");
    expect(payload(atk(0), atk(0))).toBe("");
  });
  it("Hybrid without A goes by capture %, and under the first tick is a draw", () => {
    expect(payload(atk(0, null, "", 66), atk(0, null, "", 40))).toBe("W");
    expect(payload(atk(0, null, "", 10), atk(0, null, "", 32))).toBe("D");
    expect(payload(atk(0, null, "", 33), atk(0, null, "", 10))).toBe("W");
    expect(payload(atk(0, null, "", 99), atk(1))).toBe("L");
    expect(capFirst({ name: "Hybrid", scoring: "payload" })).toBe(true);
    expect(capFirst({ name: "Escort", scoring: "payload" })).toBe(false);
  });
  it("both finishing needs an extra round, time left never decides it", () => {
    const g = game({ us: atk(3, null, "2:00"), them: atk(3, null, "0:30") });
    expect(deriveResult(g, "payload")).toBe("");
    expect(needsOvertime(g)).toBe(true);
    expect(payload(g.us, g.them, [{ us: atk(1, 5), them: atk(1, 30) }])).toBe("L");
    expect(payload(g.us, g.them, [{ us: atk(3, null, "0:05"), them: atk(3) }, { us: atk(0, 9), them: atk(0, 4) }])).toBe("W");
  });
  it("maps with only a result stay out of the point stats", () => {
    const v = (g: Game) => ({ g, s: {} as Series, mode: "Escort", date: "2026-12-01" });
    expect(objectives([v(game({ result: "L" }))], "payload", [])).toEqual([]);
    const both = objectives([v(game({ result: "L" })), v(game({ result: "W", us: atk(2, 5), them: atk(1, 5) }))], "payload", []);
    expect(both[0]).toMatchObject({ group: "Attack", label: "A", sub: "1/1" });
  });
});

describe("Push, Control, Flashpoint", () => {
  it("Push: farther wins, a full push wins outright", () => {
    expect(deriveResult(game({ pushUs: 50.1, pushThem: 50 }), "push")).toBe("W");
    expect(deriveResult(game({ pushUsFull: true }), "push")).toBe("W");
    expect(deriveResult(game({ pushThemFull: true, pushUs: 90 }), "push")).toBe("L");
    expect(deriveResult(game({ pushUs: 50, pushThem: 50 }), "push")).toBe("");
  });
  it("Control is first to 2, Flashpoint first to 3", () => {
    const pts = (s: string) => game({ points: [...s].map((r, i) => ({ point: `P${i}`, result: r as "W" | "L" })) });
    expect(deriveResult(pts("WL"), "control")).toBe("");
    expect(deriveResult(pts("WLL"), "control")).toBe("L");
    expect(deriveResult(pts("WWLL"), "flashpoint")).toBe("");
    expect(deriveResult(pts("WWLLW"), "flashpoint")).toBe("W");
  });
});

describe("entering a score", () => {
  it("follows the numbers while typing, but keeps a hand-picked result", () => {
    const g = game({ us: atk(1, 45), them: atk(1) });
    applyScore(g, "payload", (x) => (x.them.meters = 4));
    expect(g.result).toBe("W");
    applyScore(g, "payload", (x) => (x.them.meters = 45));
    expect(g.result).toBe("");
    g.result = "L";
    applyScore(g, "payload", (x) => (x.us.time = ""));
    expect(g.result).toBe("L");
  });
  it("short text", () => {
    expect(reachShort(atk(0, 45))).toBe("0+45");
    expect(reachShort(atk(0, null, "", 60))).toBe("A 60%");
    expect(scoreShort(game({ us: atk(3, null, "1:12"), them: atk(2, 9) }), "payload", true)).toBe("1:12 · B+9");
  });
  it("A % and the team's event survive a save", () => {
    const g = game({ us: atk(0, null, "", 66), them: atk(3, null, "1:00"), ot: [{ us: atk(0, null, "", 0), them: atk(1, 5) }] });
    const d = { teamName: "T", event: "League", shortName: "X", shortEvent: "", players: [], series: [], games: [g], reviews: [], partners: [], comps: [] };
    const back = fromWorkbook(toWorkbook(d, () => "Hybrid"));
    expect(back.games[0].us).toEqual(g.us);
    expect(back.games[0].ot).toEqual(g.ot);
    expect(back).toMatchObject({ event: "League", shortName: "X" });
  });
});
