import { Star } from "lucide-react";
import { ModeIcon, useMapDef, useTileArt } from "../components/art";
import { fmtDate } from "../components/pickers";
import { ReplayCode, ScoreText, useScoring } from "../components/ScoreDetail";
import { cx, resTile, ResultChip, StarMark, TagChip } from "../components/ui";
import { shortMap } from "../lib/defaults";
import { gamesOf } from "../lib/entry";
import { playedOt, scoreShort as scoreLine } from "../lib/score";
import { seriesScore } from "../lib/stats";
import { useTeam } from "../lib/store";
import type { Game, Series } from "../lib/types";

export const COLS = 6; // tiles per series row; scrims go up to 6 maps

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// A plain lookup: asking the browser to format each date took longer than drawing the rest of the row.
const weekday = (iso: string) => (/^\d{4}-\d\d-\d\d$/.test(iso) ? DAYS[new Date(iso + "T12:00:00").getDay()] ?? "" : "");

export function FavStar({ s }: { s: Series }) {
  const { update } = useTeam();
  return (
    <button
      type="button"
      aria-label={s.favorite ? "Unfavorite" : "Favorite"}
      onClick={(e) => { e.stopPropagation(); update((d) => { const x = d.series.find((y) => y.id === s.id); if (x) x.favorite = !x.favorite; }); }}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-muted"
    >
      {s.favorite ? <StarMark size={17} /> : <Star size={15} className="text-faint" />}
    </button>
  );
}

export function SeriesResult({ s }: { s: Series }) {
  const { data } = useTeam();
  const sc = seriesScore(gamesOf(data, s.id));
  const t = `${sc.w}–${sc.l}${sc.d ? `–${sc.d}` : ""}`;
  return s.live ? <ResultChip res="live" text={`Live ${t}`} /> : sc.res ? <ResultChip res={sc.res} text={`${sc.res} ${t}`} /> : <ResultChip res="" text="–" />;
}

/* ---------- One block per series, a tile per map ---------- */

export function SeriesBlock({ s, sel, narrow, onClick }: { s: Series; sel: boolean; narrow: boolean; onClick: () => void }) {
  const { data } = useTeam();
  const games = gamesOf(data, s.id);
  const reviews = data.reviews.filter((r) => !r.done && games.some((g) => g.id === r.gameId)).length;
  return (
    <div
      role="button"
      data-item={s.id}
      tabIndex={0}
      onClick={onClick}
      // Rows scrolled out of view are skipped by layout and paint, so opening the panel only redraws what is visible.
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 99px" }}
      className={cx("flex cursor-pointer flex-col gap-2 border-b border-line-soft px-4 py-2.5", sel ? "bg-muted" : "hover:bg-line-soft")}
    >
      <div className="flex h-6 items-center gap-3">
        <FavStar s={s} />
        <span className="flex w-[84px] shrink-0 items-baseline gap-1.5">
          <span className="text-[14px] font-semibold">{fmtDate(s.date, false)}</span>
          <span className="text-[11px] text-sub">{weekday(s.date)}</span>
        </span>
        <span className="flex w-[104px] shrink-0"><TagChip name={s.type === "Match" ? s.tournament || "Match" : "Scrim"}/></span>
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{s.opponent || <span className="font-normal text-faint">No opponent</span>}</span>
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
  const R = { W: "text-good", L: "text-bad", D: "text-fg2", "": "text-sub" }[g.result];
  const art = useTileArt(g.map);
  return (
    <div style={art.style} className={cx("relative flex h-[46px] min-w-0 flex-col justify-center gap-0.5 overflow-hidden rounded-lg border", narrow ? "px-1.5" : "px-2", resTile(g.result), art.className)} title={`${g.map} · ${g.result || "–"}${score ? ` · ${score}` : ""}`}>
      <span className={cx("flex min-w-0 items-center", narrow ? "gap-1" : "gap-1.5")}>
        {def && <ModeIcon mode={def.mode} size={narrow ? 12 : 15} solid />}
        <span className="truncate text-[12px] font-medium">{g.map ? (narrow ? shortMap(g.map, def) : g.map) : "No map"}</span>
        {/* With the series panel open, the colored outline carries the result so the map name keeps its room. */}
        {!narrow && <span className={cx("ml-auto shrink-0 text-[11px] font-semibold", R)}>{g.result || "–"}</span>}
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className={cx("min-w-0 flex-1 truncate text-[11px] text-sub", narrow && playedOt(g).length > 0 && "tracking-[-0.65px]")}><ScoreText g={g} scoring={scoring} onArt={art.on} tight={narrow} /></span>
        {!narrow && g.replay && <ReplayCode code={g.replay} onArt={art.on} className="!h-[18px] !px-1 !text-[10px]" />}
      </span>
    </div>
  );
}

