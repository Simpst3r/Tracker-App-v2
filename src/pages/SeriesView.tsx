import { Pencil } from "lucide-react";
import { MapBanner, ModeIcon, useMapDef } from "../components/art";
import { ReviewFlag } from "../components/ReviewFlag";
import { fmtDate } from "../components/pickers";
import { LineupDetail, ReplayCode, ScoreDetail, ScoreText, useScoring } from "../components/ScoreDetail";
import { Button, CopyButton, cx, PanelHead, resTile, ResultChip, TagChip } from "../components/ui";
import { gamesOf } from "../lib/entry";
import { scoreShort as scoreLine } from "../lib/score";
import { useTeam } from "../lib/store";
import { seriesSummary } from "../lib/summary";
import type { Game } from "../lib/types";
import { SeriesResult } from "./LogLayouts";

/** Read-only look at a whole series. Edit switches to the editor. */
export function SeriesView({ seriesId, onEdit, onClose }: { seriesId: string; onEdit: () => void; onClose: () => void }) {
  const { data, cfg } = useTeam();
  const s = data.series.find((x) => x.id === seriesId);
  if (!s) return null;
  const games = gamesOf(data, s.id);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHead
        title={`${s.type} vs ${s.opponent || "…"}`}
        sub={<><span>{fmtDate(s.date)}</span><TagChip name={s.type === "Match" ? s.tournament || "Match" : "Scrim"} /></>}
        onClose={onClose}
        right={
          <>
            <SeriesResult s={s} />
            <CopyButton text={seriesSummary(data, cfg, s)} label="Copy summary" title="Copy as text, ready to paste into Discord" />
            <Button size="sm" onClick={onEdit} title="Edit this series"><Pencil size={13} />Edit</Button>
          </>
        }
      />
      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-3 py-4 pr-1.5 pl-4">
        {games.map((g, i) => <MapCard key={g.id} g={g} i={i} />)}
        {!games.length && <span className="text-faint">No maps yet</span>}
      </div>
    </div>
  );
}

function MapCard({ g, i }: { g: Game; i: number }) {
  const def = useMapDef(g.map);
  const scoring = useScoring(g.map);
  const score = scoreLine(g, scoring);
  return (
    <div className={cx("shrink-0 overflow-hidden rounded-[10px] border", resTile(g.result), "!bg-card")}>
      <MapBanner map={g.map} className="h-[44px]">
        <div className="flex h-full items-center gap-2 px-3 text-white">
          <span className="w-4 text-[12px] opacity-70">{i + 1}</span>
          {def && <ModeIcon mode={def.mode} size={18} solid />}
          <span className="truncate text-[14px] font-semibold">{g.map || "No map"}</span>
          <span className="ml-auto flex items-center gap-2">
            {score && <span className="truncate text-[12px]"><ScoreText g={g} scoring={scoring} onArt /></span>}
            <ReplayCode code={g.replay} onArt className="!h-[28px] !gap-1.5 !px-2 !text-[13px]" />
            <ResultChip res={g.result} text={g.result ? { W: "Win", L: "Loss", D: "Draw" }[g.result] : "–"} />
          </span>
        </div>
      </MapBanner>
      <div className="flex flex-col gap-3 p-3">
        <ScoreDetail g={g} scoring={scoring} />
        <LineupDetail g={g} />
        <ReviewFlag g={g} />
      </div>
    </div>
  );
}
