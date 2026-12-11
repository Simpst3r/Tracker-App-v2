import { Fragment, useEffect, useMemo, useState } from "react";
import { monthName } from "../components/pickers";
import { Button, Card, Kbd, PageHead, SidePanel, useWidth } from "../components/ui";
import { addSeries, gamesOf } from "../lib/entry";
import { emptyRec, fmtRec, seriesScore } from "../lib/stats";
import { useTeam } from "../lib/store";
import type { Series } from "../lib/types";
import { SeriesEditor } from "./SeriesEditor";
import { SeriesBlock } from "./LogLayouts";
import { SeriesView } from "./SeriesView";

export function LogPage() {
  const { data, cfg, update } = useTeam();
  const [sel, setSelRaw] = useState<string | null>(() => data.series.find((s) => s.live)?.id ?? null);
  const [editing, setEditing] = useState(() => !!data.series.find((s) => s.live));
  const setSel = (id: string | null, edit = false) => { setSelRaw(id); setEditing(edit); };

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
  // Tiles switch to short names by the room the list really has (also mid-animation).
  const narrow = listW > 0 && listW < 1000;
  const toggle = (id: string) => setSel(sel === id ? null : id);
  const nMaps = data.games.filter((g) => g.map).length;
  const block = (s: Series, key: string) => <SeriesBlock key={key} s={s} sel={sel === s.id} narrow={narrow} onClick={() => toggle(s.id)} />;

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
      <div className="flex min-h-0 flex-1">
        <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div ref={listRef} className="scroll-y min-h-0 flex-1">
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
                  <SepDiv label={monthName(m.key)} right={`${fmtRec(rec)} series`} />
                  {m.list.map((s) => block(s, s.id))}
                </Fragment>
              );
            })}
            {!sorted.length && (
              <div className="flex h-28 items-center justify-center gap-1 text-faint">No series yet. Start one with <Kbd>Ctrl</Kbd> <Kbd>N</Kbd></div>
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
