import { X } from "lucide-react";
import { useMemo } from "react";
import { useTeam } from "../lib/store";
import { defaultFilter } from "../lib/stats";
import { Button, cx, Input, Select, StarMark } from "./ui";

export function FilterBar({ showWorth = false, legend = true }: { showWorth?: boolean; legend?: boolean }) {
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
      {(f.type !== "all" || f.opponent || f.range !== "all") && (
        <Button size="icon-sm" variant="ghost" title="Clear filters" aria-label="Clear filters" onClick={() => setFilter(defaultFilter())}><X size={14} /></Button>
      )}
      {/* Only whole items show: the last ones wrap out of sight when there is less room. */}
      {legend && <div className="flex h-5 min-w-0 flex-1 flex-wrap items-center justify-end gap-x-4 gap-y-4 overflow-hidden text-[12px] leading-5 whitespace-nowrap text-sub opacity-60 transition-opacity duration-150 hover:opacity-100">
        <Sw cls="bg-[var(--tile-good)] border-[color:var(--tile-good-line)]" label={`${L.green}%+`} />
        <Sw cls="bg-[var(--tile-mid)] border-[color:var(--tile-mid-line)]" label={`${L.yellow}–${L.green - 1}%`} />
        <Sw cls="bg-[var(--tile-bad)] border-[color:var(--tile-bad-line)]" label={`Under ${L.yellow}%`} />
        {showWorth && (
          <span className="font-medium text-bad" title="Red text on a map tile says why it is worth a look">Worth a look</span>
        )}
        <span className="flex items-center gap-1" title="The most games played in each list: up to 2, or 1 in a short list"><StarMark size={14} />Most played</span>
        <span>Faded = under {L.minGames}</span>
      </div>}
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
