import { Fragment, memo, useEffect, useMemo } from "react";
import { FilterBar } from "../components/FilterBar";
import { monthName } from "../components/pickers";
import { Button, Card, Empty, Kbd, PageHead, SidePanel, useNarrow } from "../components/ui";
import { gamesOf, startSeries } from "../lib/entry";
import { emptyRec, fmtRec, newestFirst, seriesPasses, seriesScore } from "../lib/stats";
import { openSeries, useKeepScroll, useListKeys, usePageState, type LogSel } from "../lib/pageState";
import { Background, useTeam } from "../lib/store";
import type { Series } from "../lib/types";
import { SeriesEditor } from "./SeriesEditor";
import { SeriesBlock } from "./LogLayouts";
import { SeriesView } from "./SeriesView";

export function LogPage() {
  const { data, cfg, update } = useTeam();
  // A series still being entered opens by itself the first time.
  const live = data.series.find((s) => s.live);
  const [picked, setPicked] = usePageState<LogSel>("log.sel", live ? { id: live.id, edit: true } : null);
  const sel = picked && data.series.some((s) => s.id === picked.id) ? picked.id : null;
  const editing = !!picked?.edit;
  const setSel = (id: string | null, edit = false) => setPicked(id ? { id, edit } : null);
  const start = (type: "Scrim" | "Match") => openSeries(startSeries(update, data, cfg, type), true);

  return (
    <>
      <PageHead
        title="Log"
        right={
          <>
            <Button onClick={() => start("Scrim")} title="Ctrl+N">New scrim</Button>
            <Button variant="primary" onClick={() => start("Match")} title="Ctrl+M">New match</Button>
          </>
        }
      />
      <FilterBar legend={false} />
      <div className="flex min-h-0 flex-1">
        <Background><SeriesList sel={sel} editing={editing} setPicked={setPicked} /></Background>
        <SidePanel open={!!sel} width={580}>
          <Card className="min-h-0 flex-1 overflow-hidden">
            {sel && (editing
              ? <SeriesEditor seriesId={sel} onClose={() => setSel(null)} onDone={() => setSel(sel)} />
              : <SeriesView seriesId={sel} onEdit={() => setSel(sel, true)} onClose={() => setSel(null)} />)}
          </Card>
        </SidePanel>
      </div>
    </>
  );
}

/** Every series, newest first. Draws in the background, so entering a map next to it stays instant. */
const SeriesList = memo(function SeriesList({ sel, editing, setPicked }: { sel: string | null; editing: boolean; setPicked: (v: LogSel) => void }) {
  const { data, cfg, filter } = useTeam();
  const setSel = (id: string | null) => setPicked(id ? { id, edit: false } : null);
  const [reveal, setReveal] = usePageState<string | null>("log.reveal", null);
  const known = data.series.some((s) => s.id === reveal);
  const scroll = useKeepScroll<HTMLDivElement>("log");
  useEffect(() => {
    if (!reveal || !known) return; // a new series shows up a moment after the editor
    const t = setTimeout(() => {
      const rows = document.querySelectorAll(`[data-item="${CSS.escape(reveal)}"]`);
      rows[rows.length - 1]?.scrollIntoView({ block: "center" });
      setReveal(null);
    }, 0);
    return () => clearTimeout(t);
  }, [reveal, known, setReveal]);

  // The open series always stays listed, even when the filters would hide it.
  const sorted = useMemo(
    () => newestFirst(data.series.filter((s) => s.id === sel || seriesPasses(s, filter, cfg))),
    [data.series, filter, cfg, sel],
  );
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

  // Tiles switch to short names by the room the list really has (also mid-animation).
  const [listRef, narrow] = useNarrow<HTMLDivElement>(1000);
  const toggle = (id: string) => setSel(sel === id ? null : id);
  const shown = new Set(sorted.map((s) => s.id));
  const nMaps = data.games.filter((g) => g.map && shown.has(g.seriesId)).length;
  useListKeys({
    ids: sorted.map((s) => s.id), sel, arrows: !(sel && editing), onSelect: (id) => setSel(id),
    // From the editor, Esc goes back to the read-only view first.
    onEsc: () => (editing ? setSel(sel) : setSel(null)),
  });
  const block = (s: Series, key: string) => <SeriesBlock key={key} s={s} sel={sel === s.id} narrow={narrow} onClick={() => toggle(s.id)} />;

  return (
    <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div ref={(el) => { listRef.current = el; scroll.current = el; }} className="scroll-y min-h-0 flex-1">
        {favorites.length > 0 && (
          <>
            <SepDiv label="Favorites" right={`${favorites.length} series`} />
            {favorites.map((s) => block(s, `f${s.id}`))}
          </>
        )}
        {months.map((m) => {
          const rec = emptyRec();
          for (const s of m.list) { const r = seriesScore(gamesOf(data, s.id)).res; if (r) { rec.n++; rec[r === "W" ? "w" : r === "L" ? "l" : "d"]++; } }
          return (
            <Fragment key={m.key}>
              <SepDiv label={monthName(m.key)} right={rec.n ? `${fmtRec(rec)} series` : ""} />
              {m.list.map((s) => block(s, s.id))}
            </Fragment>
          );
        })}
        {!sorted.length && data.series.length > 0 && <Empty className="h-28">No series match these filters</Empty>}
        {!data.series.length && (
          <div className="flex h-28 items-center justify-center gap-1 text-faint">No series yet. Start one with <Kbd>Ctrl</Kbd> <Kbd>N</Kbd></div>
        )}
      </div>
      <div className="flex h-10 shrink-0 items-center justify-between border-t border-line px-4 text-[12px] text-sub">
        <span>{sorted.length < data.series.length ? `${sorted.length} of ${data.series.length}` : data.series.length} series</span>
        <span>{nMaps} maps</span>
      </div>
    </Card>
  );
});

function SepDiv({ label, right }: { label: string; right: string }) {
  return (
    <div className="sticky top-0 z-[1] flex h-9 items-center justify-between border-b border-line bg-bg px-4 text-[12px] font-semibold text-fg2">
      <span>{label}</span>
      <span className="font-normal text-sub">{right}</span>
    </div>
  );
}
