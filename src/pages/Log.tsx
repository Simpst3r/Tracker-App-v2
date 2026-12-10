import { Star } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { MapChip } from "../components/art";
import { fmtDate, monthName } from "../components/pickers";
import { Button, Card, cx, Kbd, PageHead, ResultChip, TagChip } from "../components/ui";
import { addSeries, gamesOf } from "../lib/entry";
import { emptyRec, fmtRec, seriesScore } from "../lib/stats";
import { useTeam } from "../lib/store";
import type { Series } from "../lib/types";
import { SeriesEditor } from "./SeriesEditor";

export function LogPage() {
  const { data, cfg, update } = useTeam();
  const [sel, setSel] = useState<string | null>(() => data.series.find((s) => s.live)?.id ?? null);

  const sorted = useMemo(() => [...data.series].sort((a, b) => b.date.localeCompare(a.date)), [data.series]);
  const favorites = sorted.filter((s) => s.favorite);
  const months = useMemo(() => {
    const out: { key: string; list: Series[] }[] = [];
    for (const s of sorted) {
      const k = s.date.slice(0, 7);
      if (out[out.length - 1]?.key !== k) out.push({ key: k, list: [] });
      out[out.length - 1].list.push(s);
    }
    return out;
  }, [sorted]);

  const start = (type: "Scrim" | "Match") => {
    let id = "";
    const lastTour = sorted.find((s) => s.type === "Match")?.tournament ?? cfg.tags.find((t) => t.name !== "Scrim")?.name ?? "";
    update((d) => { id = addSeries(d, type, lastTour).id; });
    setTimeout(() => setSel(id), 0);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey || e.shiftKey) return;
      if (e.key.toLowerCase() === "n") { e.preventDefault(); start("Scrim"); }
      if (e.key.toLowerCase() === "m") { e.preventDefault(); start("Match"); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const nMaps = data.games.filter((g) => g.map).length;

  return (
    <>
      <PageHead
        title="Match log"
        right={
          <>
            <Button onClick={() => start("Scrim")} title="Ctrl+N">New scrim</Button>
            <Button variant="primary" onClick={() => start("Match")} title="Ctrl+M">New match</Button>
          </>
        }
      />
      <div className={cx("grid min-h-0 flex-1 gap-4", sel ? "grid-cols-[minmax(0,1fr)_minmax(600px,46%)]" : "grid-cols-1")}>
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <div className="scroll-y min-h-0 flex-1">
            <table className="t">
              <colgroup>
                <col style={{ width: 44 }} />
                <col style={{ width: 76 }} />
                <col style={{ width: 128 }} />
                <col />
                <col style={{ width: sel ? 150 : 250 }} />
                <col style={{ width: 92 }} />
                <col style={{ width: 70 }} />
              </colgroup>
              <thead>
                <tr><th /><th>Date</th><th>Event</th><th>Opponent</th><th>Maps</th><th>Series</th><th className="c">Review</th></tr>
              </thead>
              <tbody>
                {favorites.length > 0 && (
                  <>
                    <Sep label="Favorites" right={`${favorites.length} series`} />
                    {favorites.map((s) => <Row key={`f${s.id}`} s={s} sel={sel === s.id} onClick={() => setSel(s.id)} compact={!!sel} />)}
                  </>
                )}
                {months.map((m) => {
                  const rec = emptyRec();
                  for (const s of m.list) { const r = seriesScore(gamesOf(data, s.id)).res; if (r) { rec.n++; rec[r === "W" ? "w" : r === "L" ? "l" : "d"]++; } }
                  return (
                    <Fragment key={m.key}>
                      <Sep label={monthName(m.key)} right={`${fmtRec(rec)} series`} />
                      {m.list.map((s) => <Row key={s.id} s={s} sel={sel === s.id} onClick={() => setSel(s.id)} compact={!!sel} />)}
                    </Fragment>
                  );
                })}
                {!sorted.length && (
                  <tr><td colSpan={7} className="!h-28 text-center text-faint">No series yet. Start one with <Kbd>Ctrl</Kbd> <Kbd>N</Kbd></td></tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex h-10 shrink-0 items-center justify-between border-t border-line px-4 text-[12px] text-sub">
            <span>{data.series.length} series</span>
            <span>{nMaps} maps</span>
          </div>
        </Card>
        {sel && (
          <Card className="min-h-0 overflow-hidden">
            <SeriesEditor seriesId={sel} onClose={() => setSel(null)} />
          </Card>
        )}
      </div>
    </>
  );
}

function Sep({ label, right }: { label: string; right: string }) {
  return (
    <tr>
      <td colSpan={7} className="!h-9 bg-bg/60 !text-[12px] font-semibold text-fg2">
        <span className="flex items-center justify-between">
          <span>{label}</span>
          <span className="font-normal text-sub">{right}</span>
        </span>
      </td>
    </tr>
  );
}

function Row({ s, sel, onClick, compact }: { s: Series; sel: boolean; onClick: () => void; compact: boolean }) {
  const { data, update } = useTeam();
  const games = gamesOf(data, s.id);
  const sc = seriesScore(games);
  const reviews = data.reviews.filter((r) => !r.done && games.some((g) => g.id === r.gameId)).length;
  const shown = compact ? games.slice(0, 4) : games.slice(0, 7);
  const more = games.length - shown.length;
  return (
    <tr className={cx("click", sel && "sel")} onClick={onClick}>
      <td>
        <button
          type="button"
          aria-label={s.favorite ? "Unfavorite" : "Favorite"}
          onClick={(e) => { e.stopPropagation(); update((d) => { const x = d.series.find((y) => y.id === s.id); if (x) x.favorite = !x.favorite; }); }}
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-muted"
        >
          <Star size={15} className={s.favorite ? "fill-amber-400 text-amber-400" : "text-faint"} />
        </button>
      </td>
      <td className="text-fg2">{fmtDate(s.date, false)}</td>
      <td><TagChip name={s.type === "Match" ? s.tournament || "Match" : "Scrim"} /></td>
      <td className="font-medium">{s.opponent || <span className="text-faint">No opponent</span>}</td>
      <td>
        <span className="flex items-center gap-1">
          {shown.map((g) => <MapChip key={g.id} map={g.map} result={g.result} w={30} h={22} />)}
          {more > 0 && <span className="text-[11px] text-sub">+{more}</span>}
        </span>
      </td>
      <td>
        {s.live
          ? <ResultChip res="live" text={`Live ${sc.w}–${sc.l}${sc.d ? `–${sc.d}` : ""}`} />
          : sc.res ? <ResultChip res={sc.res} text={`${sc.res} ${sc.w}–${sc.l}${sc.d ? `–${sc.d}` : ""}`} /> : <ResultChip res="" text="–" />}
      </td>
      <td className="c text-sub">{reviews || "–"}</td>
    </tr>
  );
}
