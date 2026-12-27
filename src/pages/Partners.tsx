import { Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { initials, RoleIcon } from "../components/art";
import { fmtDate } from "../components/pickers";
import { Button, Card, CopyButton, cx, InputCopy, Empty, NOTHING, Input, Label, PageHead, PanelHead, Pct, RecText, ResultChip, Select, SidePanel, useNarrow } from "../components/ui";
import { gamesOf } from "../lib/entry";
import { emptyRec, add, seriesScore } from "../lib/stats";
import { openSeries, useKeepScroll, useListKeys, usePageState } from "../lib/pageState";
import { useTeam } from "../lib/store";
import type { Partner } from "../lib/types";
import { uid } from "../lib/workbook";

const RATING_CLS: Record<string, string> = {
  Good: "border-good-line bg-good-bg text-good",
  Okay: "border-mid-line bg-mid-bg text-mid",
  Bad: "border-bad-line bg-bad-bg text-bad",
};

export function PartnersPage() {
  const { data, update } = useTeam();
  const [sel, setSel] = usePageState<string | null>("partners.sel", null);
  const scroll = useKeepScroll<HTMLDivElement>("partners");
  const stats = useMemo(() => {
    const m = new Map<string, { scrims: number; maps: ReturnType<typeof emptyRec>; last: string }>();
    for (const s of data.series) {
      if (s.type !== "Scrim") continue;
      const k = s.opponent.toLowerCase();
      if (!m.has(k)) m.set(k, { scrims: 0, maps: emptyRec(), last: "" });
      const x = m.get(k)!;
      x.scrims++;
      if (s.date > x.last) x.last = s.date;
      for (const g of gamesOf(data, s.id)) add(x.maps, g.result);
    }
    return m;
  }, [data]);
  const rank = { Good: 0, Okay: 1, Bad: 2, "": 3 } as const;
  const rows = [...data.partners].sort((a, b) => rank[a.rating] - rank[b.rating] || a.name.localeCompare(b.name));
  const cur = data.partners.find((p) => p.id === sel);
  useListKeys({ ids: rows.map((p) => p.id), sel, onSelect: setSel, onEsc: () => setSel(null) });
  const [listRef, cramped] = useNarrow<HTMLDivElement>(900);
  const wide = !cramped;

  const addTeam = () => {
    const id = uid();
    update((d) => d.partners.push({ id, name: "New team", rating: "", skill: "", discords: [], tags: [], note: "", players: [] }));
    setSel(id);
  };

  return (
    <>
      <PageHead title="Partners" right={<Button variant="primary" onClick={addTeam}><Plus size={14} />Add team</Button>} />
      <div className="flex min-h-0 flex-1">
        <Card className="flex max-h-full min-h-0 flex-1 flex-col self-start overflow-hidden">
          <div ref={(el) => { listRef.current = el; scroll.current = el; }} className="scroll-fit min-h-0">
            <table className="t">
              <colgroup><col style={{ width: 220 }} /><col style={{ width: 90 }} /><col style={{ width: 100 }} /><col style={{ width: 70 }} /><col style={{ width: 150 }} /><col style={{ width: 80 }} /><col /></colgroup>
              <thead><tr><th>Team</th><th>Rating</th><th>Skill</th><th className="n">Scrims</th><th className="n">Maps</th><th>Last</th><th>{wide ? "Note" : ""}</th></tr></thead>
              <tbody>
                {rows.map((p) => {
                  const st = stats.get(p.name.toLowerCase());
                  return (
                    <tr key={p.id} data-item={p.id} className={cx("click", sel === p.id && "sel")} onClick={() => setSel(sel === p.id ? null : p.id)}>
                      <td>
                        <span className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">{initials(p.name)}</span>
                          <span className="truncate font-medium">{p.name}</span>
                        </span>
                      </td>
                      <td>{p.rating ? <span className={cx("inline-flex h-[22px] items-center rounded-full border px-2 text-[11px] font-medium", RATING_CLS[p.rating])}>{p.rating}</span> : <span className="text-faint">–</span>}</td>
                      <td className="text-fg2">{p.skill || "–"}</td>
                      <td className="n">{st?.scrims ?? 0}</td>
                      <td className="n">{st?.maps.n ? <span className="flex justify-end gap-2"><RecText rec={st.maps} noTop /><Pct rec={st.maps} /></span> : <span className="text-faint">–</span>}</td>
                      <td className="text-fg2">{st?.last ? fmtDate(st.last, false) : "–"}</td>
                      <td className="text-sub">{wide ? p.note : ""}</td>
                    </tr>
                  );
                })}
                {!rows.length && <tr><td colSpan={7} className="!h-24 text-center text-faint">No partners yet</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
        <SidePanel open={!!cur} width={400}>
          {cur && <TeamCard key={cur.id} p={cur} onClose={() => setSel(null)} />}
        </SidePanel>
      </div>
    </>
  );
}

function TeamCard({ p, onClose }: { p: Partner; onClose: () => void }) {
  const { data, update, remove, filter, setFilter } = useTeam();
  const [name, setName] = useState(p.name);
  useEffect(() => setName(p.name), [p.name]);
  /** The series follow the new name, so the history stays with the team. */
  const rename = () => {
    const old = p.name, next = name.trim();
    if (!next || next === old || data.partners.some((x) => x.id !== p.id && x.name.toLowerCase() === next.toLowerCase())) { setName(old); return; }
    update((d) => {
      d.partners.find((x) => x.id === p.id)!.name = next;
      for (const s of d.series) if (s.opponent.toLowerCase() === old.toLowerCase()) s.opponent = next;
    });
    if (filter.opponent.toLowerCase() === old.toLowerCase()) setFilter({ ...filter, opponent: next });
  };
  const removeRow = (label: string, fn: (x: Partner) => void) => remove(label, (d) => { const x = d.partners.find((y) => y.id === p.id); if (x) fn(x); });
  const ensure = (x: Partner) => { if (!x.players.length) x.players.push({ name: "", role: "" }); };
  const edit = (fn: (x: Partner) => void) => update((d) => { const x = d.partners.find((y) => y.id === p.id); if (x) fn(x); });
  const recent = data.series.filter((s) => s.type === "Scrim" && s.opponent.toLowerCase() === p.name.toLowerCase())
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return (
    <Card className="flex max-h-full min-h-0 flex-col overflow-hidden">
      <PanelHead
        onClose={onClose}
        title={
          <span className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-[12px] font-semibold">{initials(p.name)}</span>
            <Input aria-label="Team name" value={name} onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => e.key === "Enter" && rename()} className="h-[32px] border-transparent px-1 text-[16px] font-semibold hover:border-line" />
          </span>
        }
      />
      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-4 py-4 pr-1.5 pl-4">
        <div className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
          <Label>Skill</Label>
          <Input value={p.skill} placeholder="e.g. Masters" onChange={(e) => edit((x) => (x.skill = e.target.value))} />
          <Label>Rating</Label>
          <div className="flex items-center gap-2">
            {(["Good", "Okay", "Bad"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => edit((x) => (x.rating = x.rating === r ? "" : r))}
                className={cx("h-[30px] flex-1 rounded-md border text-[13px] font-medium", p.rating === r ? RATING_CLS[r] : "border-line bg-card text-sub hover:bg-muted")}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <StringList label="Discord" values={p.discords} placeholder="Contact" mono={false}
          set={(fn) => edit((x) => fn(x.discords))} drop={(i, v) => removeRow(`Removed ${v}`, (x) => { x.discords.splice(i, 1); })} />
        <StringList label="Battletag" values={p.tags} placeholder="Name#1234" mono copyAll
          set={(fn) => edit((x) => fn(x.tags))} drop={(i, v) => removeRow(`Removed ${v}`, (x) => { x.tags.splice(i, 1); })} />
        <div className="flex flex-col gap-1.5">
          <div className="flex h-7 items-center justify-between">
            <Label>Roster</Label>
            <Button size="sm" variant="ghost" onClick={() => edit((x) => { ensure(x); x.players.push({ name: "", role: "" }); })}><Plus size={13} />Add more</Button>
          </div>
          {(p.players.length ? p.players : [{ name: "", role: "" as const }]).map((pl, i) => (
            <div key={i} className="flex items-center gap-2">
              <RoleIcon role={pl.role} />
              <Input value={pl.name} placeholder="Player" onChange={(e) => edit((x) => { ensure(x); x.players[i].name = e.target.value; })} className="h-[30px] flex-1" />
              <Select value={pl.role} onChange={(e) => edit((x) => { ensure(x); x.players[i].role = e.target.value as typeof pl.role; })} className="h-[30px] w-[118px] shrink-0">
                <option value="">Role</option><option value="T">Tank</option><option value="D">Damage</option><option value="S">Support</option>
              </Select>
              <Button size="icon-sm" variant="ghost" aria-label="Remove player" onClick={() => (pl.name ? removeRow(`Removed ${pl.name}`, (x) => { x.players.splice(i, 1); }) : edit((x) => { x.players.splice(i, 1); }))}><X size={14} /></Button>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Recent</Label>
          {recent.map((s) => {
            const sc = seriesScore(gamesOf(data, s.id));
            return (
              <button key={s.id} type="button" title="Open in the Log" onClick={() => openSeries(s.id)} className="-mx-2 flex h-8 items-center justify-between rounded-md px-2 hover:bg-muted">
                <span className="text-fg2">{fmtDate(s.date)}</span>
                <ResultChip res={sc.res} text={sc.res ? `${sc.res} ${sc.w}–${sc.l}${sc.d ? `–${sc.d}` : ""}` : "–"} />
              </button>
            );
          })}
          {!recent.length && <Empty className="h-10 text-[12px]">{NOTHING}</Empty>}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Notes</Label>
          <textarea
            value={p.note}
            onChange={(e) => edit((x) => (x.note = e.target.value))}
            rows={4}
            className="w-full resize-none rounded-md border border-line bg-card p-2.5 text-[13px]"
          />
        </div>
        <div>
          <Button size="sm" variant="ghost" onClick={() => { remove(`Removed ${p.name}`, (d) => { d.partners = d.partners.filter((x) => x.id !== p.id); }); onClose(); }}><Trash2 size={13} />Remove team</Button>
        </div>
      </div>
    </Card>
  );
}

/** A list of text values that starts with one empty box; each value has copy built in. */
function StringList({ label, values, placeholder, mono, copyAll, set, drop }: {
  label: string; values: string[]; placeholder: string; mono: boolean; copyAll?: boolean; set: (fn: (list: string[]) => void) => void; drop: (i: number, value: string) => void;
}) {
  const shown = values.length ? values : [""];
  const ensure = (list: string[]) => { if (!list.length) list.push(""); };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex h-7 items-center justify-between">
        <Label>{label}</Label>
        <span className="flex items-center gap-1">
          {copyAll && values.filter((x) => x.trim()).length > 1 && <CopyButton text={values.map((x) => x.trim()).filter(Boolean).join("\n")} label="Copy all" title={`Copy every ${label.toLowerCase()}, one per line`} />}
          <Button size="sm" variant="ghost" onClick={() => set((l) => { ensure(l); l.push(""); })}><Plus size={13} />Add more</Button>
        </span>
      </div>
      {shown.map((v, i) => (
        <div key={i} className="flex items-center gap-2">
          <InputCopy value={v} placeholder={placeholder} onChange={(t) => set((l) => { ensure(l); l[i] = t; })} className="flex-1" inputClassName={cx("h-[30px]", mono && "font-mono text-[12px]")} title={`Copy ${label.toLowerCase()}`} />
          {shown.length > 1 && <Button size="icon-sm" variant="ghost" aria-label="Remove" onClick={() => (v.trim() ? drop(i, v) : set((l) => { l.splice(i, 1); }))}><X size={14} /></Button>}
        </div>
      ))}
    </div>
  );
}
