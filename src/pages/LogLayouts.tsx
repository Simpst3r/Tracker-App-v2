import { Star } from "lucide-react";
import { ModeIcon, useMapDef } from "../components/art";
import { fmtDate } from "../components/pickers";
import { ReplayCode, useScoring } from "../components/ScoreDetail";
import { cx, ResultChip, TagChip } from "../components/ui";
import { shortMap } from "../lib/defaults";
import { gamesOf } from "../lib/entry";
import { scoreShort as scoreLine } from "../lib/score";
import { seriesScore } from "../lib/stats";
import { useTeam } from "../lib/store";
import type { Game, Series } from "../lib/types";

export const COLS = 6; // tiles per series row; scrims go up to 6 maps

export function FavStar({ s }: { s: Series }) {
  const { update } = useTeam();
  return (
    <button
      type="button"
      aria-label={s.favorite ? "Unfavorite" : "Favorite"}
      onClick={(e) => { e.stopPropagation(); update((d) => { const x = d.series.find((y) => y.id === s.id); if (x) x.favorite = !x.favorite; }); }}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-muted"
    >
      <Star size={15} className={s.favorite ? "fill-amber-400 text-amber-400" : "text-faint"} />
    </button>
  );
}

export function SeriesResult({ s }: { s: Series }) {
  const { data } = useTeam();
  const sc = seriesScore(gamesOf(data, s.id));
  const t = `${sc.w}–${sc.l}${sc.d ? `–${sc.d}` : ""}`;
  return s.live ? <ResultChip res="live" text={`Live ${t}`} /> : sc.res ? <ResultChip res={sc.res} text={`${sc.res} ${t}`} /> : <ResultChip res="" text="–" />;
}

const BAR: Record<string, string> = { W: "var(--good)", L: "var(--bad)", D: "var(--faint)" };

/* ---------- Option A: one block per series, a tile per map ---------- */

export function SeriesBlock({ s, sel, narrow, onClick }: { s: Series; sel: boolean; narrow: boolean; onClick: () => void }) {
  const { data } = useTeam();
  const games = gamesOf(data, s.id);
  const reviews = data.reviews.filter((r) => !r.done && games.some((g) => g.id === r.gameId)).length;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      className={cx("flex cursor-pointer flex-col gap-2 border-b border-line-soft px-4 py-2.5", sel ? "bg-muted" : "hover:bg-line-soft")}
    >
      <div className="flex h-6 items-center gap-3">
        <FavStar s={s} />
        <span className="w-[52px] shrink-0 text-fg2">{fmtDate(s.date, false)}</span>
        <TagChip name={s.type === "Match" ? s.tournament || "Match" : "Scrim"} />
        <span className="min-w-0 flex-1 truncate font-semibold">{s.opponent || <span className="font-normal text-faint">No opponent</span>}</span>
        {reviews > 0 && <span className="text-[12px] text-sub">{reviews} to review</span>}
        <SeriesResult s={s} />
      </div>
      <div className="grid gap-1.5 pl-9" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
        {games.map((g) => <MapTile key={g.id} g={g} narrow={narrow} />)}
      </div>
    </div>
  );
}

function MapTile({ g, narrow }: { g: Game; narrow: boolean }) {
  const def = useMapDef(g.map);
  const scoring = useScoring(g.map);
  const score = scoreLine(g, scoring);
  return (
    <div className={cx("relative flex h-[46px] min-w-0 flex-col justify-center gap-0.5 overflow-hidden rounded-md border border-line bg-card pr-1.5", narrow ? "pl-2" : "pl-2.5")} title={`${g.map} · ${g.result || "–"}${score ? ` · ${score}` : ""}`}>
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: BAR[g.result] ?? "var(--line)" }} />
      <span className="flex min-w-0 items-center gap-1.5">
        {def && !narrow && <ModeIcon mode={def.mode} size={15} solid />}
        <span className="truncate text-[12px] font-medium">{g.map ? (narrow ? shortMap(g.map, def) : g.map) : "No map"}</span>
        <span className={cx("ml-auto shrink-0 text-[11px] font-semibold", g.result === "W" ? "text-good" : g.result === "L" ? "text-bad" : "text-sub")}>{g.result || "–"}</span>
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="min-w-0 flex-1 truncate text-[11px] text-sub">{score || "–"}</span>
        {!narrow && g.replay && <ReplayCode code={g.replay} className="!h-[18px] !px-1 !text-[10px]" />}
      </span>
    </div>
  );
}

/* ---------- Option B: series header row, then one row per map ---------- */

export function SeriesGroup({ s, sel, narrow, onClick }: { s: Series; sel: boolean; narrow: boolean; onClick: () => void }) {
  const { data } = useTeam();
  const games = gamesOf(data, s.id);
  const reviews = data.reviews.filter((r) => !r.done && games.some((g) => g.id === r.gameId)).length;
  return (
    <div role="button" tabIndex={0} onClick={onClick} className={cx("cursor-pointer border-b border-line-soft py-1.5", sel ? "bg-muted" : "hover:bg-line-soft")}>
      <div className="flex h-8 items-center gap-3 px-4">
        <FavStar s={s} />
        <span className="w-[52px] shrink-0 text-fg2">{fmtDate(s.date, false)}</span>
        <TagChip name={s.type === "Match" ? s.tournament || "Match" : "Scrim"} />
        <span className="min-w-0 flex-1 truncate font-semibold">{s.opponent || <span className="font-normal text-faint">No opponent</span>}</span>
        {reviews > 0 && <span className="text-[12px] text-sub">{reviews} to review</span>}
        <SeriesResult s={s} />
      </div>
      {games.map((g, i) => <MapLine key={g.id} g={g} i={i} narrow={narrow} />)}
    </div>
  );
}

function MapLine({ g, i, narrow }: { g: Game; i: number; narrow: boolean }) {
  const def = useMapDef(g.map);
  const scoring = useScoring(g.map);
  const score = scoreLine(g, scoring);
  return (
    <div className={cx("grid h-[28px] items-center gap-3 pr-4 pl-[52px] text-[12px]", narrow ? "grid-cols-[18px_minmax(0,150px)_28px_minmax(0,1fr)]" : "grid-cols-[18px_minmax(0,200px)_28px_minmax(0,260px)_auto]")}>
      <span className="text-right text-faint">{i + 1}</span>
      <span className="flex min-w-0 items-center gap-1.5">
        {def && <ModeIcon mode={def.mode} size={15} solid />}
        <span className="truncate font-medium">{g.map || "No map"}</span>
      </span>
      <span className={cx("inline-flex h-[20px] w-[24px] items-center justify-center rounded border text-[11px] font-semibold",
        g.result === "W" ? "border-good-line bg-good-bg text-good" : g.result === "L" ? "border-bad-line bg-bad-bg text-bad" : "border-line bg-muted text-sub")}
      >
        {g.result || "–"}
      </span>
      <span className="truncate text-sub">{score || "–"}</span>
      {!narrow && <span>{g.replay ? <ReplayCode code={g.replay} className="!h-[20px]" /> : null}</span>}
    </div>
  );
}
