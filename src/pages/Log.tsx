import { Star } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { MapPill } from "../components/art";
import { fmtDate, monthName } from "../components/pickers";
import { Button, Card, cx, Kbd, PageHead, ResultChip, Seg, SidePanel, TagChip, useWidth } from "../components/ui";
import { addSeries, gamesOf } from "../lib/entry";
import { emptyRec, fmtRec, seriesScore } from "../lib/stats";
import { useTeam } from "../lib/store";
import type { Series } from "../lib/types";
import { SeriesEditor } from "./SeriesEditor";
import { SeriesBlock, SeriesGroup } from "./LogLayouts";
import { SeriesView } from "./SeriesView";

export function LogPage() {
  const { data, cfg, update } = useTeam();
  const [sel, setSelRaw] = useState<string | null>(() => data.series.find((s) => s.live)?.id ?? null);
  const [editing, setEditing] = useState(() => !!data.series.find((s) => s.live));
  const setSel = (id: string | null, edit = false) => { setSelRaw(id); setEditing(edit); };
  // MOCKUP: layout switch for comparing options (removed once one is picked).
  const [layout, setLayoutRaw] = useState<"A" | "B" | "now">(() => (localStorage.getItem("mockLogLayout") as "A" | "B" | "now") || "A");
  const setLayout = (v: "A" | "B" | "now") => { localStorage.setItem("mockLogLayout", v); setLayoutRaw(v); };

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
    setTimeout(() => setSel(id, true), 0);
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

  const [listRef, listW] = useWidth<HTMLDivElement>();
  // Switch layout by the room the list really has, so columns never get cut mid-animation.
  const compact = listW > 0 && listW < 1060;
  const toggle = (id: string) => setSel(sel === id ? null : id);
  const nMaps = data.games.filter((g) => g.map).length;

  return (
    <>
      <PageHead
        title="Match log"
        right={
          <>
            <Seg value={layout} onChange={setLayout} options={[{ value: "A", label: "Mock A" }, { value: "B", label: "Mock B" }, { value: "now", label: "Current" }]} />
            <Button onClick={() => start("Scrim")} title="Ctrl+N">New scrim</Button>
            <Button variant="primary" onClick={() => start("Match")} title="Ctrl+M">New match</Button>
          </>
        }
      />
      <div className="flex min-h-0 flex-1">
        <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div ref={listRef} className="scroll-y min-h-0 flex-1">
            {layout !== "now" ? (
              <div className="flex flex-col">
                {favorites.length > 0 && (
                  <>
                    <SepDiv label="Favorites" right={`${favorites.length} series`} />
                    {favorites.map((s) => layout === "A"
                      ? <SeriesBlock key={`f${s.id}`} s={s} sel={sel === s.id} narrow={listW < 1000} onClick={() => toggle(s.id)} />
                      : <SeriesGroup key={`f${s.id}`} s={s} sel={sel === s.id} narrow={listW < 900} onClick={() => toggle(s.id)} />)}
                  </>
                )}
                {months.map((m) => {
                  const rec = emptyRec();
                  for (const s of m.list) { const r = seriesScore(gamesOf(data, s.id)).res; if (r) { rec.n++; rec[r === "W" ? "w" : r === "L" ? "l" : "d"]++; } }
                  return (
                    <Fragment key={m.key}>
                      <SepDiv label={monthName(m.key)} right={`${fmtRec(rec)} series`} />
                      {m.list.map((s) => layout === "A"
                        ? <SeriesBlock key={s.id} s={s} sel={sel === s.id} narrow={listW < 1000} onClick={() => toggle(s.id)} />
                        : <SeriesGroup key={s.id} s={s} sel={sel === s.id} narrow={listW < 900} onClick={() => toggle(s.id)} />)}
                    </Fragment>
                  );
                })}
              </div>
            ) : (
            <table className="t">
              {compact ? (
                <colgroup>
                  <col style={{ width: 40 }} />
                  <col style={{ width: 150 }} />
                  <col />
                  <col style={{ width: 92 }} />
                </colgroup>
              ) : (
                <colgroup>
                  <col style={{ width: 44 }} />
                  <col style={{ width: 76 }} />
                  <col style={{ width: 128 }} />
                  <col />
                  <col style={{ width: 500 }} />
                  <col style={{ width: 92 }} />
                  <col style={{ width: 70 }} />
                </colgroup>
              )}
              <thead>
                {compact
                  ? <tr><th /><th>Series</th><th>Maps</th><th>Result</th></tr>
                  : <tr><th /><th>Date</th><th>Event</th><th>Opponent</th><th>Maps</th><th>Series</th><th className="c">Review</th></tr>}
              </thead>
              <tbody>
                {favorites.length > 0 && (
                  <>
                    <Sep label="Favorites" right={`${favorites.length} series`} span={compact ? 4 : 7} />
                    {favorites.map((s) => <Row key={`f${s.id}`} s={s} sel={sel === s.id} onClick={() => toggle(s.id)} compact={compact} />)}
                  </>
                )}
                {months.map((m) => {
                  const rec = emptyRec();
                  for (const s of m.list) { const r = seriesScore(gamesOf(data, s.id)).res; if (r) { rec.n++; rec[r === "W" ? "w" : r === "L" ? "l" : "d"]++; } }
                  return (
                    <Fragment key={m.key}>
                      <Sep label={monthName(m.key)} right={`${fmtRec(rec)} series`} span={compact ? 4 : 7} />
                      {m.list.map((s) => <Row key={s.id} s={s} sel={sel === s.id} onClick={() => toggle(s.id)} compact={compact} />)}
                    </Fragment>
                  );
                })}
                {!sorted.length && (
                  <tr><td colSpan={compact ? 4 : 7} className="!h-28 text-center text-faint">No series yet. Start one with <Kbd>Ctrl</Kbd> <Kbd>N</Kbd></td></tr>
                )}
              </tbody>
            </table>
            )}
          </div>
          <div className="flex h-10 shrink-0 items-center justify-between border-t border-line px-4 text-[12px] text-sub">
            <span>{data.series.length} series</span>
            <span>{nMaps} maps</span>
          </div>
        </Card>
        <SidePanel open={!!sel} width={580}>
          <Card className="min-h-0 flex-1 overflow-hidden">
            {sel && (editing
              ? <SeriesEditor seriesId={sel} onClose={() => setSel(null)} onDone={() => setEditing(false)} />
              : <SeriesView seriesId={sel} onEdit={() => setEditing(true)} onClose={() => setSel(null)} />)}
          </Card>
        </SidePanel>
      </div>
    </>
  );
}

function SepDiv({ label, right }: { label: string; right: string }) {
  return (
    <div className="sticky top-0 z-[1] flex h-9 items-center justify-between border-b border-line bg-bg px-4 text-[12px] font-semibold text-fg2">
      <span>{label}</span>
      <span className="font-normal text-sub">{right}</span>
    </div>
  );
}

function Sep({ label, right, span }: { label: string; right: string; span: number }) {
  return (
    <tr>
      <td colSpan={span} className="!h-9 bg-bg/60 !text-[12px] font-semibold text-fg2">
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
  const tag = s.type === "Match" ? s.tournament || "Match" : "Scrim";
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
      {compact ? (
        <td>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-medium">{s.opponent || <span className="text-faint">No opponent</span>}</span>
            <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-sub">
              <TagDot name={tag} />
              <span className="truncate">{fmtDate(s.date, false)}{reviews ? ` · ${reviews} to review` : ""}</span>
            </span>
          </span>
        </td>
      ) : (
        <>
          <td className="text-fg2">{fmtDate(s.date, false)}</td>
          <td><TagChip name={tag} /></td>
          <td className="truncate font-medium">{s.opponent || <span className="text-faint">No opponent</span>}</td>
        </>
      )}
      <td>
        <span className={cx("flex items-center overflow-hidden", compact ? "gap-[3px]" : "gap-1")}>
          {games.map((g) => <MapPill key={g.id} map={g.map} result={g.result} icon={!compact} tight={compact} />)}
        </span>
      </td>
      <td>
        {s.live
          ? <ResultChip res="live" text={`Live ${sc.w}–${sc.l}${sc.d ? `–${sc.d}` : ""}`} />
          : sc.res ? <ResultChip res={sc.res} text={`${sc.res} ${sc.w}–${sc.l}${sc.d ? `–${sc.d}` : ""}`} /> : <ResultChip res="" text="–" />}
      </td>
      {!compact && <td className="c text-sub">{reviews || "–"}</td>}
    </tr>
  );
}

function TagDot({ name }: { name: string }) {
  const { cfg } = useTeam();
  const color = cfg.tags.find((t) => t.name === name)?.color ?? "#71717a";
  return <span title={name} className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />;
}
