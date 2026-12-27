import { fmtDate } from "../components/pickers";
import { gamesOf } from "./entry";
import { scoreShort } from "./score";
import { seriesScore } from "./stats";
import type { Config, Series, TeamData } from "./types";

/** A series as text for Discord: title line, then one line per map. */
export function seriesSummary(d: TeamData, cfg: Config, s: Series): string {
  const games = gamesOf(d, s.id);
  const sc = seriesScore(games);
  const score = sc.res ? ` · ${sc.res} ${sc.w}–${sc.l}${sc.d ? `–${sc.d}` : ""}` : "";
  const event = s.type === "Match" ? s.tournament || "Match" : "Scrim";
  const lines = games.filter((g) => g.map).map((g, i) => {
    const mode = cfg.maps.find((m) => m.name === g.map)?.mode;
    const text = scoreShort(g, cfg.modes.find((m) => m.name === mode)?.scoring ?? "control");
    return `${i + 1}. ${g.map}: ${[g.result ? { W: "Win", L: "Loss", D: "Draw" }[g.result] : "No result", text].filter(Boolean).join(", ")}${g.replay ? ` (\`${g.replay}\`)` : ""}`;
  });
  return [`**${d.teamName} vs ${s.opponent || "?"}**${score}`, `${event} · ${fmtDate(s.date)}`, ...lines].join("\n");
}
