import { useMemo } from "react";
import { useTeam } from "../lib/store";
import { cx, DATA_HI, DATA_LO, dataColor, Input, Select } from "./ui";

export function FilterBar({ showWorth = false, showType = true }: { showWorth?: boolean; showType?: boolean }) {
  const { cfg, data, filter: f, setFilter } = useTeam();
  const opponents = useMemo(() => [...new Set(data.series.map((s) => s.opponent).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [data.series]);
  const tournaments = useMemo(() => {
    const used = new Set(data.series.filter((s) => s.type === "Match").map((s) => s.tournament).filter(Boolean));
    const known = cfg.tags.map((t) => t.name).filter((t) => t !== "Scrim");
    return [...new Set([...known.filter((k) => used.has(k)), ...used])];
  }, [data.series, cfg.tags]);

  const seg = (on: boolean) => cx("h-full rounded-md px-3 text-[13px] whitespace-nowrap", on ? "bg-card font-medium text-fg shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "text-sub hover:text-fg");
  const L = cfg.legend;

  return (
    <div className="flex h-[34px] shrink-0 items-center gap-2">
      {showType && (
        <div className="inline-flex h-[34px] shrink-0 gap-0.5 rounded-lg bg-muted p-[3px]">
          <button type="button" className={seg(f.type === "all")} onClick={() => setFilter({ ...f, type: "all", tournament: "" })}>All</button>
          <button type="button" className={seg(f.type === "Scrim")} onClick={() => setFilter({ ...f, type: "Scrim", tournament: "" })}>Scrims</button>
          <select
            aria-label="Matches"
            className={cx(seg(f.type === "Match"), "appearance-none border-0 bg-transparent pr-6", f.type === "Match" && "bg-card")}
            style={{ backgroundImage: "linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%)", backgroundPosition: "calc(100% - 13px) 50%, calc(100% - 9px) 50%", backgroundSize: "4px 4px", backgroundRepeat: "no-repeat" }}
            value={f.type === "Match" ? `m:${f.tournament}` : ""}
            onChange={(e) => setFilter({ ...f, type: "Match", tournament: e.target.value.slice(2) })}
            onMouseDown={() => { if (f.type !== "Match") setFilter({ ...f, type: "Match", tournament: "" }); }}
          >
            {f.type !== "Match" && <option value="" hidden>Matches</option>}
            <option value="m:">Matches</option>
            {tournaments.map((t) => <option key={t} value={`m:${t}`}>{t}</option>)}
          </select>
        </div>
      )}
      <Select aria-label="Opponent" value={f.opponent} onChange={(e) => setFilter({ ...f, opponent: e.target.value })} className="w-[160px]">
        <option value="">Any opponent</option>
        {opponents.map((o) => <option key={o} value={o}>{o}</option>)}
      </Select>
      <Select aria-label="Dates" value={f.range} onChange={(e) => setFilter({ ...f, range: e.target.value as typeof f.range })} className="w-[150px]">
        <option value="all">All time</option>
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option>
        <option value="patch" disabled={!cfg.patches.length}>Since last patch</option>
        <option value="custom">Custom range…</option>
      </Select>
      {f.range === "custom" && (
        <>
          <Input type="date" aria-label="From" value={f.from} onChange={(e) => setFilter({ ...f, from: e.target.value })} className="w-[136px]" />
          <Input type="date" aria-label="To" value={f.to} onChange={(e) => setFilter({ ...f, to: e.target.value })} className="w-[136px]" />
        </>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-4 text-[12px] text-sub">
        <Sw cls="bg-[var(--tile-good)] border-good-line" label={`${L.green}%+`} />
        <Sw cls="bg-[var(--tile-mid)] border-mid-line" label={`${L.yellow}–${L.green - 1}%`} />
        <Sw cls="bg-[var(--tile-bad)] border-bad-line" label={`Under ${L.yellow}%`} />
        {showWorth && (
          <span className="flex items-center gap-1.5">
            <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-bad text-[9px] font-bold text-white">!</span>Worth a look
          </span>
        )}
        <span className="flex items-center gap-2 text-sub" title="How much data a tile is based on">
          <span style={dataColor(DATA_LO)}>{DATA_LO}</span>
          <span className="h-[6px] w-12 rounded-full" style={{ background: "linear-gradient(to right, var(--data-lo), var(--data-hi))", boxShadow: "inset 0 0 0 1px var(--line)" }} />
          <span style={dataColor(DATA_HI)}>{DATA_HI}+</span>
          <span className="text-faint">played</span>
        </span>
        <span className="text-faint">Faded = under {L.minGames}</span>
      </div>
    </div>
  );
}

function Sw({ cls, label }: { cls: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cx("h-3 w-3 rounded-[3px] border", cls)} />
      {label}
    </span>
  );
}
