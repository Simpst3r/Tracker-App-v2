import { Trash2 } from "lucide-react";
import { useState } from "react";
import { MapBanner, MapTag, RoleIcon } from "../components/art";
import { LineupDetail, ReplayCode, ScoreDetail } from "../components/ScoreDetail";
import { fmtDate } from "../components/pickers";
import { Button, Card, cx, Label, PageHead, PanelHead, ResultChip, Seg, Select, SidePanel, TagChip } from "../components/ui";
import { scoreLine } from "../lib/score";
import { today } from "../lib/stats";
import { openSeries, useKeepScroll, useListKeys, usePageState } from "../lib/pageState";
import { useTeam } from "../lib/store";
import type { Priority, Review } from "../lib/types";
import { uid } from "../lib/workbook";

const PRI_CLS: Record<Priority, string> = {
  High: "border-bad-line bg-bad-bg text-bad",
  Medium: "border-mid-line bg-mid-bg text-mid",
  Low: "border-line bg-muted text-fg2",
};
const PRI_RANK: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

export function ReviewPage() {
  const { data } = useTeam();
  const [tab, setTab] = usePageState<"open" | "done">("review.tab", "open");
  const [sel, setSel] = usePageState<string | null>("review.sel", null);
  const scroll = useKeepScroll<HTMLDivElement>("review");
  const gameById = new Map(data.games.map((g) => [g.id, g]));
  const seriesById = new Map(data.series.map((s) => [s.id, s]));
  const rows = data.reviews.filter((r) => r.done === (tab === "done") && gameById.has(r.gameId)).map((r) => {
    const g = gameById.get(r.gameId)!;
    return { r, g, s: seriesById.get(g.seriesId)! };
  }).filter((x) => x.s).sort((a, b) => PRI_RANK[a.r.priority] - PRI_RANK[b.r.priority] || b.s.date.localeCompare(a.s.date));
  const open = data.reviews.filter((r) => !r.done).length;
  useListKeys({ ids: rows.map((x) => x.r.id), sel, onSelect: setSel, onEsc: () => setSel(null) });
  const cur = data.reviews.find((r) => r.id === sel);

  return (
    <>
      <PageHead
        title="Review"
        right={<Seg value={tab} onChange={(v) => { setTab(v); setSel(null); }} options={[{ value: "open", label: `Open · ${open}` }, { value: "done", label: `Done · ${data.reviews.length - open}` }]} />}
      />
      <div className="flex min-h-0 flex-1">
        <Card className="flex max-h-full min-h-0 flex-1 flex-col self-start overflow-hidden">
          <div ref={scroll} className="scroll-fit min-h-0">
            <table className="t">
              <colgroup><col style={{ width: 96 }} /><col /><col style={{ width: 130 }} /><col style={{ width: "18%" }} /><col style={{ width: 80 }} /><col style={{ width: 120 }} /><col style={{ width: 66 }} /></colgroup>
              <thead><tr><th>Priority</th><th>Map</th><th>Event</th><th>Team</th><th>Date</th><th>For</th><th className="c">Notes</th></tr></thead>
              <tbody>
                {rows.map(({ r, g, s }) => (
                  <tr key={r.id} data-item={r.id} className={cx("click", sel === r.id && "sel")} onClick={() => setSel(sel === r.id ? null : r.id)}>
                    <td><span className={cx("inline-flex h-[22px] items-center rounded-full border px-2 text-[11px] font-medium", PRI_CLS[r.priority])}>{r.priority}</span></td>
                    <td><MapTag map={g.map || "No map"} /></td>
                    <td><TagChip name={s.type === "Match" ? s.tournament || "Match" : "Scrim"} /></td>
                    <td className="font-medium">{s.opponent || "–"}</td>
                    <td className="text-fg2">{fmtDate(s.date, false)}</td>
                    <td className="text-fg2"><ForWho name={r.forWho} /></td>
                    <td className="c text-sub">{r.notes.length || "–"}</td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={7} className="!h-24 text-center text-faint">{tab === "open" ? "Nothing to review. Flag a map from the Log." : "Nothing done yet"}</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
        <SidePanel open={!!cur} width={440}>
          {cur && <Panel key={cur.id} r={cur} onClose={() => setSel(null)} />}
        </SidePanel>
      </div>
    </>
  );
}

function ForWho({ name }: { name: string }) {
  const { data } = useTeam();
  const p = data.players.find((x) => x.name === name);
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {p ? <RoleIcon role={p.role} size={14} /> : null}
      <span className="truncate">{name}</span>
    </span>
  );
}

/** Half-typed notes, kept per map so one never shows up on another. */
const drafts = new Map<string, string>();

function Panel({ r, onClose }: { r: Review; onClose: () => void }) {
  const { data, cfg, update, remove } = useTeam();
  const g = data.games.find((x) => x.id === r.gameId)!;
  const s = data.series.find((x) => x.id === g.seriesId)!;
  const def = cfg.maps.find((m) => m.name === g.map);
  const scoring = cfg.modes.find((m) => m.name === def?.mode)?.scoring ?? "control";
  const people = ["Coach", ...data.players.filter((p) => p.active).map((p) => p.name)];
  const [by, setBy] = useState("Coach");
  const [text, setTextRaw] = useState(drafts.get(r.id) ?? "");
  const setText = (t: string) => { setTextRaw(t); if (t) drafts.set(r.id, t); else drafts.delete(r.id); };
  const edit = (fn: (x: Review) => void) => update((d) => { const x = d.reviews.find((y) => y.id === r.id); if (x) fn(x); });
  const addNote = () => {
    if (!text.trim()) return;
    edit((x) => x.notes.push({ id: uid(), by, date: today(), text: text.trim() }));
    setText("");
  };
  const score = scoreLine(g, scoring);

  return (
    <Card className="flex max-h-full min-h-0 flex-col overflow-hidden">
      <PanelHead
        title={g.map || "No map"}
        sub={<span className="truncate">{[s.type === "Match" ? s.tournament || "Match" : "Scrim", s.opponent, fmtDate(s.date)].filter(Boolean).join(" · ")}</span>}
        onClose={onClose}
        banner={(x) => <MapBanner map={g.map} className="shrink-0">{x}</MapBanner>}
        right={<Button size="sm" className="!border-white/35 !bg-black/40 !text-white hover:!bg-black/60" title="See the whole series in the Log" onClick={() => openSeries(s.id)}>Open series</Button>}
      />
      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-4 py-4 pr-1.5 pl-4">
        <div className="flex items-center gap-2">
          <ResultChip res={g.result} text={g.result ? { W: "Win", L: "Loss", D: "Draw" }[g.result] : "–"} />
          {score && (scoring === "control" || scoring === "flashpoint") && <span className="truncate font-medium text-fg2">{score}</span>}
          <Select value={r.priority} onChange={(e) => edit((x) => (x.priority = e.target.value as Priority))} className="ml-auto h-[28px] w-[100px]">
            <option>High</option><option>Medium</option><option>Low</option>
          </Select>
        </div>
        <ScoreDetail g={g} scoring={scoring} />
        <LineupDetail g={g} />
        <div className="flex h-[34px] items-center">
          <ReplayCode code={g.replay} className="!h-[30px] !gap-1.5 !px-2.5 !text-[14px] !font-semibold" />
        </div>
        <div className="flex h-[30px] items-center gap-2 text-[12px] text-sub">
          <span>Requested by</span>
          <Select value={r.requestedBy} onChange={(e) => edit((x) => (x.requestedBy = e.target.value))} className="h-[28px] w-[110px]">
            {[...new Set([...people, r.requestedBy])].map((p) => <option key={p}>{p}</option>)}
          </Select>
          <span>for</span>
          <Select value={r.forWho} onChange={(e) => edit((x) => (x.forWho = e.target.value))} className="h-[28px] w-[110px]">
            {[...new Set(["Team", ...people.slice(1), r.forWho])].map((p) => <option key={p}>{p}</option>)}
          </Select>
        </div>
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <Label title>Notes · {r.notes.length}</Label>
          {r.notes.map((n) => (
            <div key={n.id} className="group flex flex-col gap-1 rounded-lg border border-line p-2.5">
              <div className="flex items-center gap-2 text-[12px]">
                <span className="font-medium">{n.by}</span>
                <span className="text-faint">{fmtDate(n.date, false)}</span>
                <button type="button" aria-label="Delete note" onClick={() => remove("Deleted note", (d) => { const x = d.reviews.find((y) => y.id === r.id); if (x) x.notes = x.notes.filter((y) => y.id !== n.id); })} className="ml-auto text-faint opacity-0 group-hover:opacity-100 hover:text-bad"><Trash2 size={13} /></button>
              </div>
              <p className="m-0 text-[13px] whitespace-pre-wrap text-fg2">{n.text}</p>
            </div>
          ))}
          {!r.notes.length && <span className="text-[12px] text-faint">No notes yet</span>}
          <div className="flex flex-col gap-2">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); addNote(); } }}
              rows={3}
              placeholder="Timestamp, what to watch, what to fix"
              className="w-full resize-none rounded-md border border-line bg-card p-2.5 text-[13px] placeholder:text-faint"
            />
            <div className="flex items-center gap-2">
              <Select value={by} onChange={(e) => setBy(e.target.value)} className="h-[30px] w-[110px]">
                {people.map((p) => <option key={p}>{p}</option>)}
              </Select>
              <Button size="sm" onClick={addNote} disabled={!text.trim()}>Add note</Button>
            </div>
          </div>
        </div>
      </div>
      <div className="flex h-[56px] shrink-0 items-center justify-between border-t border-line px-4">
        <Button size="sm" variant="ghost" onClick={() => { remove(`Removed ${g.map} from Review`, (d) => { d.reviews = d.reviews.filter((x) => x.id !== r.id); }); onClose(); }}>Remove</Button>
        <Button variant="primary" onClick={() => { edit((x) => (x.done = !x.done)); onClose(); }}>{r.done ? "Reopen" : "Mark done"}</Button>
      </div>
    </Card>
  );
}
