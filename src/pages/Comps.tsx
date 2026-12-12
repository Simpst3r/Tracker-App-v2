import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Portrait } from "../components/art";
import { AgainstHead, ModeBoard } from "../components/Board";
import { FilterBar } from "../components/FilterBar";
import { HeroPicker } from "../components/pickers";
import { Button, Card, CardHead, cx, Empty, NOTHING, Input, PageHead, Pct, RecText, TopGroup, WLBar } from "../components/ui";
import { applyFilter, byPct, compMatches, groupRec, lineupKey, ourStart, record, theirStart, triosOf, views, type Rec, type View } from "../lib/stats";
import { useTeam } from "../lib/store";
import { SLOT_ROLES } from "../lib/types";
import { uid } from "../lib/workbook";

type Entry = { key: string; name: string; heroes: string[]; rec: Rec; list: View[]; compId?: string };

export function CompsPage() {
  const { data, cfg, filter, update } = useTeam();
  const vs = useMemo(() => applyFilter(views(data, cfg), filter, cfg), [data, cfg, filter]);
  const [sel, setSel] = useState<string | null>(null);

  const named: Entry[] = data.comps.map((c) => {
    const list = vs.filter((v) => compMatches(c.heroes, v.g));
    return { key: c.id, compId: c.id, name: c.name, heroes: c.heroes, rec: record(list), list };
  }).sort(byPct);

  const other: Entry[] = useMemo(() => {
    const groups = new Map<string, View[]>();
    for (const v of vs) {
      const s = ourStart(v.g);
      if (s.length !== 5 || data.comps.some((c) => compMatches(c.heroes, v.g))) continue;
      const k = lineupKey(s);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(v);
    }
    return [...groups.entries()].filter(([, l]) => l.length >= 2)
      .map(([k, list]) => ({ key: k, name: "", heroes: k.split(" · "), rec: record(list), list })).sort(byPct);
  }, [vs, data.comps]);

  const entries = [...named, ...other];
  const cur = entries.find((e) => e.key === sel) ?? entries[0];
  const roleOrder = (heroes: string[]) => {
    const r = new Map(cfg.heroes.map((h) => [h.name, h.role]));
    const rank = { T: 0, D: 1, S: 2 } as const;
    return [...heroes].sort((a, b) => rank[r.get(a) ?? "D"] - rank[r.get(b) ?? "D"]);
  };

  const newComp = (heroes: string[] = []) => {
    const id = uid();
    update((d) => d.comps.push({ id, name: heroes.length ? "New comp" : "New comp", heroes: roleOrder(heroes) }));
    setSel(id);
  };

  return (
    <>
      <PageHead title="Team comps" />
      <FilterBar />
      <div className="grid min-h-0 flex-1 grid-cols-[340px_minmax(0,1fr)] gap-4">
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <CardHead title="Comps" sub="Match when all 5 start" right={<Button size="sm" onClick={() => newComp()}><Plus size={14} />New comp</Button>} />
          <div className="scroll-y flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3">
            <TopGroup recs={named.map((e) => e.rec)}>{named.map((e) => <CompRow key={e.key} e={e} active={cur?.key === e.key} onClick={() => setSel(e.key)} />)}</TopGroup>
            {!named.length && <Empty className="h-16">No named comps yet</Empty>}
            {other.length > 0 && <div className="mt-2 flex h-6 items-center px-1 text-[12px] font-medium text-sub">Other lineups · 2+ maps</div>}
            <TopGroup recs={other.map((e) => e.rec)}>{other.map((e) => <CompRow key={e.key} e={e} active={cur?.key === e.key} onClick={() => setSel(e.key)} />)}</TopGroup>
          </div>
        </Card>
        <Card className="flex min-h-0 flex-col overflow-hidden">
          {cur ? <Detail key={cur.key} e={cur} onName={(heroes) => newComp(heroes)} /> : <Empty className="flex-1">Play some maps or add a comp</Empty>}
        </Card>
      </div>
    </>
  );
}

function CompRow({ e, active, onClick }: { e: Entry; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={cx("flex h-[74px] shrink-0 flex-col justify-center gap-1.5 rounded-lg border px-3 text-left", active ? "border-primary" : "border-line hover:bg-muted")}>
      <span className="flex items-center justify-between gap-2">
        <span className={cx("truncate font-medium", !e.name && "text-sub")}>{e.name || "Unnamed lineup"}</span>
        <Pct rec={e.rec} />
      </span>
      <span className="flex items-center gap-2">
        <span className="flex gap-1">{e.heroes.map((h) => <Portrait key={h} hero={h} size={22} />)}</span>
        <span className="flex-1"><WLBar rec={e.rec} /></span>
        <RecText rec={e.rec} className="text-[11px]" />
      </span>
    </button>
  );
}

function Detail({ e, onName }: { e: Entry; onName: (heroes: string[]) => void }) {
  const { update } = useTeam();
  const [pick, setPick] = useState<number | null>(null);
  const [map, setMap] = useState<string | null>(null);
  const onMap = map && e.list.some((v) => v.g.map === map) ? map : null;
  const against = onMap ? e.list.filter((v) => v.g.map === onMap) : e.list;
  const editComp = (fn: (c: { name: string; heroes: string[] }) => void) => update((d) => { const c = d.comps.find((x) => x.id === e.compId); if (c) fn(c); });
  const lineups = [...groupRec(against, (v) => (theirStart(v.g).length === 5 ? lineupKey(theirStart(v.g)) : null)).entries()]
    .map(([k, rec]) => ({ heroes: k.split(" · "), rec })).sort(byPct).slice(0, 8);
  const trios = [...groupRec(against, (v) => triosOf(theirStart(v.g))).entries()]
    .filter(([, r]) => r.n >= 2).map(([k, rec]) => ({ heroes: k.split(" · "), rec })).sort(byPct).slice(0, 8);

  return (
    <>
      <div className="flex h-[76px] shrink-0 items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex gap-1">
            {e.compId
              ? SLOT_ROLES.map((_, i) => (
                <span key={i} className="relative">
                  <button type="button" onClick={() => setPick(pick === i ? null : i)} aria-label="Change hero">
                    {e.heroes[i] ? <Portrait hero={e.heroes[i]} size={36} /> : <span className="flex h-9 w-9 items-center justify-center rounded-md border border-dashed border-line text-faint">+</span>}
                  </button>
                  {pick === i && (
                    <HeroPicker
                      open
                      onClose={() => setPick(null)}
                      exclude={e.heroes.filter((_, k) => k !== i)}
                      onPick={(h) => editComp((c) => { c.heroes[i] = h; c.heroes = c.heroes.filter(Boolean); })}
                      onRemove={e.heroes[i] ? () => editComp((c) => { c.heroes.splice(i, 1); }) : undefined}
                      className="top-11 left-0"
                    />
                  )}
                </span>
              ))
              : e.heroes.map((h) => <Portrait key={h} hero={h} size={36} />)}
          </div>
          <div className="min-w-0">
            {e.compId
              ? <Input value={e.name} onChange={(ev) => editComp((c) => (c.name = ev.target.value))} className="h-[30px] w-[220px] border-transparent px-1 text-[16px] font-semibold hover:border-line" />
              : <h2 className="m-0 text-[16px] font-semibold text-sub">Unnamed lineup</h2>}
            <p className="m-0 flex items-center gap-1 px-1 text-[13px] text-sub"><RecText rec={e.rec} /> · <Pct rec={e.rec} /></p>
          </div>
        </div>
        {e.compId
          ? <Button size="icon-sm" variant="ghost" title="Delete comp" onClick={() => update((d) => { d.comps = d.comps.filter((c) => c.id !== e.compId); })}><Trash2 size={15} /></Button>
          : <Button size="sm" onClick={() => onName(e.heroes)}>Name this comp</Button>}
      </div>
      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-5 px-4 pb-4">
        <div className="flex flex-col gap-2">
          <span className="text-[12px] text-sub">By map · best first</span>
          <ModeBoard vs={e.list} sel={onMap} onPick={setMap} />
        </div>
        <AgainstHead title="Against" map={onMap} onClear={() => setMap(null)} />
        <div className="-mt-3 grid grid-cols-2 gap-4">
          <Groups title="Vs lineups" rows={lineups} />
          <Groups title="Vs trios · 2+ maps" rows={trios} />
        </div>
      </div>
    </>
  );
}

function Groups({ title, rows }: { title: string; rows: { heroes: string[]; rec: Rec }[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-[12px] text-sub">{title}</span>
      <TopGroup recs={rows.map((r) => r.rec)}>
      {rows.length ? rows.map((r) => (
        <div key={r.heroes.join()} className="grid h-10 grid-cols-[minmax(0,1fr)_auto_44px] items-center gap-2 rounded-lg border border-line px-2.5">
          <span className="flex gap-1">{r.heroes.map((h) => <Portrait key={h} hero={h} size={24} />)}</span>
          <RecText rec={r.rec} className="text-[12px]" />
          <Pct rec={r.rec} className="text-right" />
        </div>
      )) : <Empty className="h-12 text-[12px]">{NOTHING}</Empty>}
      </TopGroup>
    </div>
  );
}
