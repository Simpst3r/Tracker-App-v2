import { Pencil, X } from "lucide-react";
import { MapBanner, ModeIcon, Portrait, useMapDef } from "../components/art";
import { fmtDate } from "../components/pickers";
import { LineupDetail, ReplayCode, ScoreDetail, useScoring } from "../components/ScoreDetail";
import { Button, ResultChip, TagChip } from "../components/ui";
import { gamesOf } from "../lib/entry";
import { scoreShort as scoreLine } from "../lib/score";
import { useTeam } from "../lib/store";
import type { Game } from "../lib/types";
import { SeriesResult } from "./LogLayouts";

/** Read-only look at a whole series. Edit switches to the editor. */
export function SeriesView({ seriesId, onEdit, onClose }: { seriesId: string; onEdit: () => void; onClose: () => void }) {
  const { data } = useTeam();
  const s = data.series.find((x) => x.id === seriesId);
  if (!s) return null;
  const games = gamesOf(data, s.id);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <div className="flex min-w-0 flex-col">
          <h2 className="m-0 truncate text-[15px] font-semibold">{s.type} vs {s.opponent || "…"}</h2>
          <span className="flex items-center gap-2 text-[12px] text-sub">
            {fmtDate(s.date)} · <TagChip name={s.type === "Match" ? s.tournament || "Match" : "Scrim"} />
          </span>
        </div>
        <div className="flex items-center gap-2">
          <SeriesResult s={s} />
          <Button size="sm" onClick={onEdit} title="Edit this series"><Pencil size={13} />Edit</Button>
          <Button size="icon-sm" variant="ghost" title="Close" onClick={onClose}><X size={16} /></Button>
        </div>
      </div>
      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-3 p-4">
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
    <div className="shrink-0 overflow-hidden rounded-[10px] border border-line">
      <MapBanner map={g.map} className="h-[44px]">
        <div className="flex h-full items-center gap-2 px-3 text-white">
          <span className="w-4 text-[12px] opacity-70">{i + 1}</span>
          {def && <ModeIcon mode={def.mode} size={18} solid />}
          <span className="truncate text-[14px] font-semibold">{g.map || "No map"}</span>
          <span className="ml-auto flex items-center gap-2">
            {score && <span className="text-[12px] opacity-90">{score}</span>}
            <ResultChip res={g.result} text={g.result ? { W: "Win", L: "Loss", D: "Draw" }[g.result] : "–"} />
          </span>
        </div>
      </MapBanner>
      <div className="flex flex-col gap-3 p-3">
        <ScoreDetail g={g} scoring={scoring} />
        <LineupDetail g={g} />
        <div className="flex h-[26px] items-center gap-4 text-[12px] text-sub">
          <span className="flex items-center gap-1.5">Our ban {g.ourBan ? <Portrait hero={g.ourBan} size={22} /> : "–"}</span>
          <span className="flex items-center gap-1.5">Their ban {g.theirBan ? <Portrait hero={g.theirBan} size={22} /> : "–"}</span>
          <span className="ml-auto flex items-center gap-1.5">Replay <ReplayCode code={g.replay} /></span>
        </div>
      </div>
    </div>
  );
}
