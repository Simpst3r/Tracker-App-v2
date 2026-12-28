import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Portrait } from "../components/art";
import { AgainstHead, ModeBoard } from "../components/Board";
import { FilterBar } from "../components/FilterBar";
import { LineupPicker } from "../components/pickers";
import { Button, Card, CardHead, cx, Empty, NOTHING, Input, onPress, PageHead, Pct, REC_COL, RecText, SectionTitle, SEL_ROW, TopGroup, WLBar } from "../components/ui";
import { applyFilter, byPct, compMatches, compSpots, groupRec, lineupKey, ourStart, record, theirStart, triosOf, views, type Rec, type View } from "../lib/stats";
import { useKeepScroll, useListKeys, usePageState } from "../lib/pageState";
import { useTeam } from "../lib/store";
import { SLOT_ROLES, type Role } from "../lib/types";
import { ROLE_NAMES } from "../lib/defaults";
import { uid } from "../lib/workbook";

type Entry = { all?: boolean; key: string; name: string; heroes: string[]; swaps: string[][]; rec: Rec; list: View[]; compId?: string };

export function CompsPage() {
  const { data, cfg, filter, update } = useTeam();
  const listScroll = useKeepScroll<HTMLDivElement>("comps.list");
  const vs = useMemo(() => applyFilter(views(data, cfg), filter, cfg), [data, cfg, filter]);
  const [sel, setSel] = usePageState<string | null>("comps.sel", null);

  const named: Entry[] = data.comps.map((c) => {
    const list = vs.filter((v) => compMatches(c.heroes, v.g, c.swaps));
    return { key: c.id, compId: c.id, name: c.name, heroes: c.heroes, swaps: c.heroes.map((_, i) => c.swaps?.[i] ?? []), rec: record(list), list };
  }).sort(byPct);

  const other: Entry[] = useMemo(() => {
    const groups = new Map<string, View[]>();
    for (const v of vs) {
      const s = ourStart(v.g);
      if (s.length !== 5 || data.comps.some((c) => compMatches(c.heroes, v.g, c.swaps))) continue;
      const k = lineupKey(s);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(v);
    }
    return [...groups.entries()].filter(([, l]) => record(l).n >= 2)
      .map(([k, list]) => ({ key: k, name: "", heroes: k.split(" · "), swaps: [], rec: record(list), list })).sort(byPct);
  }, [vs, data.comps]);

  const entries = [...named, ...other];
  const all: Entry = { all: true, key: "all", name: "All comps", heroes: [], swaps: [], rec: record(vs), list: vs };
  const cur = entries.find((e) => e.key === sel) ?? all;
  const pick = (key: string) => setSel(cur.key === key ? null : key);
  useListKeys({ ids: entries.map((e) => e.key), sel: cur.all ? null : cur.key, onSelect: setSel, onEsc: () => setSel(null) });
  const roleOrder = (heroes: string[]) => {
    const r = new Map(cfg.heroes.map((h) => [h.name, h.role]));
    const rank = { T: 0, D: 1, S: 2 } as const;
    return [...heroes].sort((a, b) => rank[r.get(a) ?? "D"] - rank[r.get(b) ?? "D"]);
  };

  const newComp = (heroes: string[] = []) => {
    const id = uid();
    update((d) => { const hs = roleOrder(heroes); d.comps.push({ id, name: "New comp", heroes: hs, swaps: hs.map(() => []) }); });
    setSel(id);
  };

  return (
    <>
      <PageHead title="Compositions" />
      <FilterBar />
      <div className="grid min-h-0 flex-1 grid-cols-[340px_minmax(0,1fr)] gap-4">
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <CardHead title="Comps" sub="All 5 start · swaps count" right={<Button size="sm" onClick={() => newComp()}><Plus size={14} />New comp</Button>} />
          <div ref={listScroll} className="scroll-y flex min-h-0 flex-1 flex-col gap-2 pr-0.5 pb-3 pl-3">
            <button
              type="button"
              onClick={() => setSel(null)}
              className={cx("flex h-[46px] shrink-0 items-center gap-3 rounded-lg border px-3 text-left", cur.all ? SEL_ROW : "border-line hover:bg-muted")}
            >
              <span className="flex-1 font-medium">All comps</span>
              <span className="flex flex-col items-end"><Pct rec={all.rec} /><RecText rec={all.rec} className="text-[11px]" /></span>
            </button>
            <TopGroup recs={named.map((e) => e.rec)}>{named.map((e) => <CompRow key={e.key} e={e} active={cur.key === e.key} onClick={() => pick(e.key)} />)}</TopGroup>
            {!named.length && <Empty className="h-16">No named comps yet</Empty>}
            {other.length > 0 && <div className="mt-2 flex h-6 items-center px-1"><SectionTitle title="Other lineups" order="2+ maps" /></div>}
            <TopGroup recs={other.map((e) => e.rec)}>{other.map((e) => <CompRow key={e.key} e={e} active={cur.key === e.key} onClick={() => pick(e.key)} />)}</TopGroup>
          </div>
        </Card>
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <Detail key={cur.key} e={cur} onName={(heroes) => newComp(heroes)} />
        </Card>
      </div>
    </>
  );
}

function CompRow({ e, active, onClick }: { e: Entry; active: boolean; onClick: () => void }) {
  return (
    <button type="button" data-item={e.key} onClick={onClick} className={cx("flex h-[74px] shrink-0 flex-col justify-center gap-1.5 rounded-lg border px-3 text-left", active ? SEL_ROW : "border-line hover:bg-muted")}>
      <span className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className={cx("truncate font-medium", !e.name && "text-sub")}>{e.name || "Unnamed lineup"}</span>
          {e.swaps.flat().length > 0 && (
            <span className="shrink-0 text-[11px] text-sub" title={e.heroes.map((h, i) => (e.swaps[i]?.length ? `${h}: ${e.swaps[i].join(", ")}` : "")).filter(Boolean).join(" · ")}>
              +{e.swaps.flat().length} swap{e.swaps.flat().length > 1 ? "s" : ""}
            </span>
          )}
        </span>
        <Pct rec={e.rec} />
      </span>
      <span className="flex items-center gap-2">
        <span className="flex gap-1">{e.heroes.map((h, i) => <Portrait key={i} hero={h} size={22} />)}</span>
        <span className="flex-1"><WLBar rec={e.rec} /></span>
        <span className={REC_COL}><RecText rec={e.rec} className="text-[11px]" /></span>
      </span>
    </button>
  );
}

function Detail({ e, onName }: { e: Entry; onName: (heroes: string[]) => void }) {
  const { update, remove, cfg } = useTeam();
  const mainScroll = useKeepScroll<HTMLDivElement>(`comps.main.${e.key}`);
  const roleOf = new Map(cfg.heroes.map((h) => [h.name, h.role]));
  const spots = compSpots(e.heroes, roleOf);
  const firstFree = (role: Role) => SLOT_ROLES.findIndex((r, k) => r === role && spots[k] < 0);
  // k = -1 edits the comp hero itself; k >= 0 edits its k-th swap.
  const [pick, setPick] = useState<{ i: number; k: number } | null>(null);
  const [map, setMap] = usePageState<string | null>(`comps.map.${e.key}`, null);
  const onMap = map && e.list.some((v) => v.g.map === map) ? map : null;
  const against = onMap ? e.list.filter((v) => v.g.map === onMap) : e.list;
  const editComp = (fn: (c: { name: string; heroes: string[]; swaps: string[][] }) => void) => update((d) => { const c = d.comps.find((x) => x.id === e.compId); if (c) fn(c); });
  const lineups = [...groupRec(against, (v) => (theirStart(v.g).length === 5 ? lineupKey(theirStart(v.g)) : null)).entries()]
    .map(([k, rec]) => ({ heroes: k.split(" · "), rec })).sort(byPct).slice(0, 8);
  const trios = [...groupRec(against, (v) => triosOf(theirStart(v.g))).entries()]
    .filter(([, r]) => r.n >= 2).map(([k, rec]) => ({ heroes: k.split(" · "), rec })).sort(byPct).slice(0, 8);

  return (
    <>
      <div className="flex h-[88px] shrink-0 items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          {!e.all && <div className={cx("flex items-start", e.compId ? "gap-2" : "gap-1")}>
            {e.compId
              ? SLOT_ROLES.map((slotRole, spot) => {
                const i = spots[spot];
                const core = e.heroes[i];
                const role = (core && roleOf.get(core)) || slotRole;
                const alts = e.swaps[i] ?? [];
                const inComp = [...e.heroes, ...e.swaps.flat()];
                return (
                  <span key={spot} className="relative flex min-w-9 flex-col items-center gap-1">
                    <button type="button" {...onPress(() => { const s = i < 0 ? firstFree(slotRole) : spot; setPick(pick?.i === s && pick.k === -1 ? null : { i: s, k: -1 }); })} aria-label="Change hero" title={core}>
                      {core ? <Portrait hero={core} size={36} /> : <span className="flex h-9 w-9 items-center justify-center rounded-md border border-dashed border-line text-faint">+</span>}
                    </button>
                    {/* Swaps: heroes that can stand in for this one without changing the comp. */}
                    {core && (
                      <span className="flex h-[18px] items-center gap-0.5" title={alts.length ? `Swaps: ${alts.join(", ")}` : "Add a swap"}>
                        {alts.map((h, k) => (
                          <button key={h} type="button" {...onPress(() => setPick(pick?.i === spot && pick.k === k ? null : { i: spot, k }))} aria-label={`Swap ${h}`}>
                            <Portrait hero={h} size={18} />
                          </button>
                        ))}
                        {alts.length < 3 && (
                          <button
                            type="button"
                            aria-label="Add swap"
                            {...onPress(() => setPick(pick?.i === spot && pick.k === alts.length ? null : { i: spot, k: alts.length }))}
                            className="flex h-[18px] w-[18px] items-center justify-center rounded border border-dashed border-line text-[11px] leading-none text-faint hover:bg-muted"
                          >+</button>
                        )}
                      </span>
                    )}
                    {pick?.i === spot && (
                      <LineupPicker
                        open
                        role={role}
                        max={4}
                        title={ROLE_NAMES[role]}
                        heroes={core ? [core, ...alts] : []}
                        exclude={inComp.filter((h) => h !== core && !alts.includes(h))}
                        onClose={() => setPick(null)}
                        onChange={(hs) => {
                          // The rest of the role moves up when a hero is taken out, so the empty spot is the last one filled.
                          if (!hs.length) setPick({ i: SLOT_ROLES.findLastIndex((r, k) => r === slotRole && spots[k] >= 0), k: -1 });
                          editComp((c) => {
                            c.swaps = c.heroes.map((_, x) => c.swaps?.[x] ?? []);
                            if (!hs.length) { if (i >= 0) { c.heroes.splice(i, 1); c.swaps.splice(i, 1); } }
                            else if (i >= 0) { c.heroes[i] = hs[0]; c.swaps[i] = hs.slice(1); }
                            else { c.heroes.push(hs[0]); c.swaps.push(hs.slice(1)); }
                            // Kept in T D D S S order, so the list and the pickers show it the same way.
                            const order = compSpots(c.heroes, roleOf).filter((x) => x >= 0);
                            c.heroes = order.map((x) => c.heroes[x]);
                            c.swaps = order.map((x) => c.swaps[x]);
                          });
                        }}
                        className="top-11 left-0"
                      />
                    )}
                  </span>
                );
              })
              : e.heroes.map((h, i) => <Portrait key={i} hero={h} size={36} />)}
          </div>}
          <div className="min-w-0">
            {e.compId
              ? <Input value={e.name} onChange={(ev) => editComp((c) => (c.name = ev.target.value))} className="-ml-[5px] h-[30px] w-[220px] border-transparent px-1 text-[16px] font-semibold hover:border-line" />
              : <h2 className={cx("m-0 text-[16px] font-semibold", !e.all && "text-sub")}>{e.all ? e.name : "Unnamed lineup"}</h2>}
            <p className="m-0 flex items-center gap-1 text-[13px] text-sub"><RecText rec={e.rec} />{e.rec.n > 0 && " · "}<Pct rec={e.rec} /></p>
          </div>
        </div>
        {e.compId
          ? <Button size="icon-sm" variant="ghost" title="Delete comp" onClick={() => remove(`Deleted ${e.name || "comp"}`, (d) => { d.comps = d.comps.filter((c) => c.id !== e.compId); })}><Trash2 size={15} /></Button>
          : !e.all && <Button size="sm" onClick={() => onName(e.heroes)}>Name this comp</Button>}
      </div>
      <div ref={mainScroll} className="scroll-y flex min-h-0 flex-1 flex-col gap-5 pr-1.5 pb-4 pl-4">
        <div className="flex flex-col gap-2">
          <SectionTitle title="By map" order="best first" />
          <ModeBoard vs={e.list} sel={onMap} onPick={setMap} />
        </div>
        <AgainstHead title="Against" map={onMap} onClear={() => setMap(null)} />
        <div className="-mt-3 grid grid-cols-2 gap-4">
          <Groups title="Vs lineups" order="best first" rows={lineups} />
          <Groups title="Vs trios" order="best first · 2+ maps" rows={trios} />
        </div>
      </div>
    </>
  );
}

function Groups({ title, order, rows }: { title: string; order: string; rows: { heroes: string[]; rec: Rec }[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <SectionTitle title={title} order={order} />
      <TopGroup recs={rows.map((r) => r.rec)}>
      {rows.length ? rows.map((r) => (
        <div key={r.heroes.join()} className="grid h-10 grid-cols-[minmax(0,1fr)_auto_64px] items-center gap-2 rounded-lg border border-line px-2.5">
          <span className="flex gap-1">{r.heroes.map((h, i) => <Portrait key={i} hero={h} size={24} />)}</span>
          <RecText rec={r.rec} className="text-[12px]" />
          <Pct rec={r.rec} className="text-right" />
        </div>
      )) : <Empty className="h-12 text-[12px]">{NOTHING}</Empty>}
      </TopGroup>
    </div>
  );
}
