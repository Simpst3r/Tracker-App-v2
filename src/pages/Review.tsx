import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { MapBanner, MapTag, Portrait, RoleIcon } from "../components/art";
import { LineupDetail, ScoreDetail } from "../components/ScoreDetail";
import { fmtDate } from "../components/pickers";
import { Button, Card, CopyButton, cx, Label, PageHead, ResultChip, Seg, Select, SidePanel, TagChip } from "../components/ui";
import { scoreLine } from "../lib/score";
import { today } from "../lib/stats";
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
  const [tab, setTab] = useState<"open" | "done">("open");
  const [sel, setSel] = useState<string | null>(null);
  const gameById = new Map(data.games.map((g) => [g.id, g]));
  const seriesById = new Map(data.series.map((s) => [s.id, s]));
  const rows = data.reviews.filter((r) => r.done === (tab === "done") && gameById.has(r.gameId)).map((r) => {
    const g = gameById.get(r.gameId)!;
    return { r, g, s: seriesById.get(g.seriesId)! };
  }).filter((x) => x.s).sort((a, b) => PRI_RANK[a.r.priority] - PRI_RANK[b.r.priority] || b.s.date.localeCompare(a.s.date));
  const open = data.reviews.filter((r) => !r.done).length;
  const cur = data.reviews.find((r) => r.id === sel);

  return (
    <>
      <PageHead
        title="Review queue"
        right={<Seg value={tab} onChange={(v) => { setTab(v); setSel(null); }} options={[{ value: "open", label: `Open · ${open}` }, { value: "done", label: `Done · ${data.reviews.length - open}` }]} />}
      />
      <div className="flex min-h-0 flex-1">
        <Card className="flex max-h-full min-h-0 flex-1 flex-col self-start overflow-hidden">
          <div className="scroll-y min-h-0">
            <table className="t">
              <colgroup><col style={{ width: 96 }} /><col /><col style={{ width: 130 }} /><col style={{ width: "18%" }} /><col style={{ width: 80 }} /><col style={{ width: 120 }} /><col style={{ width: 66 }} /></colgroup>
              <thead><tr><th>Priority</th><th>Map</th><th>Event</th><th>Team</th><th>Date</th><th>For</th><th className="c">Notes</th></tr></thead>
              <tbody>
                {rows.map(({ r, g, s }) => (
                  <tr key={r.id} className={cx("click", sel === r.id && "sel")} onClick={() => setSel(sel === r.id ? null : r.id)}>
                    <td><span className={cx("inline-flex h-[22px] items-center rounded-full border px-2 text-[11px] font-medium", PRI_CLS[r.priority])}>{r.priority}</span></td>
                    <td><MapTag map={g.map || "No map"} /></td>
                    <td><TagChip name={s.type === "Match" ? s.tournament || "Match" : "Scrim"} /></td>
                    <td className="font-medium">{s.opponent}</td>
                    <td className="text-fg2">{fmtDate(s.date, false)}</td>
                    <td className="text-fg2"><ForWho name={r.forWho} /></td>
                    <td className="c text-sub">{r.notes.length || "–"}</td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={7} className="!h-24 text-center text-faint">{tab === "open" ? "Nothing to review. Flag a map from the match log." : "Nothing done yet"}</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
        <SidePanel open={!!cur} width={440}>
          {cur && <Panel r={cur} onClose={() => setSel(null)} />}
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

function Panel({ r, onClose }: { r: Review; onClose: () => void }) {
  const { data, cfg, update } = useTeam();
  const g = data.games.find((x) => x.id === r.gameId)!;
  const s = data.series.find((x) => x.id === g.seriesId)!;
  const def = cfg.maps.find((m) => m.name === g.map);
  const scoring = cfg.modes.find((m) => m.name === def?.mode)?.scoring ?? "control";
  const people = ["Coach", ...data.players.filter((p) => p.active).map((p) => p.name)];
  const [by, setBy] = useState("Coach");
  const [text, setText] = useState("");
  const edit = (fn: (x: Review) => void) => update((d) => { const x = d.reviews.find((y) => y.id === r.id); if (x) fn(x); });
  const addNote = () => {
    if (!text.trim()) return;
    edit((x) => x.notes.push({ id: uid(), by, date: today(), text: text.trim() }));
    setText("");
  };
  const score = scoreLine(g, scoring);

  return (
    <Card className="flex max-h-full min-h-0 flex-col overflow-hidden">
      <MapBanner map={g.map} className="h-[88px] shrink-0">
        <div className="flex h-full items-end justify-between p-4 text-white">
          <div className="min-w-0">
            <div className="truncate text-[17px] font-semibold">{g.map}</div>
            <div className="truncate text-[12px] opacity-90">{s.type === "Match" ? s.tournament : "Scrim"} · {s.opponent} · {fmtDate(s.date)}</div>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="mb-auto flex h-7 w-7 items-center justify-center rounded-md bg-black/30 hover:bg-black/50"><X size={15} /></button>
        </div>
      </MapBanner>
      <div className="scroll-y flex min-h-0 flex-1 flex-col gap-4 p-4">
        <div className="flex items-center gap-2">
          <ResultChip res={g.result} text={g.result ? { W: "Win", L: "Loss", D: "Draw" }[g.result] : "–"} />
          {score && (scoring === "control" || scoring === "flashpoint") && <span className="truncate font-medium text-fg2">{score}</span>}
          <Select value={r.priority} onChange={(e) => edit((x) => (x.priority = e.target.value as Priority))} className="ml-auto h-[28px] w-[100px]">
            <option>High</option><option>Medium</option><option>Low</option>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>{scoring === "payload" ? "Checkpoints" : scoring === "push" ? "Push distance" : scoring === "control" ? "Rounds" : "Points"}</Label>
          <ScoreDetail g={g} scoring={scoring} />
        </div>
        <LineupDetail g={g} />
        <div className="grid grid-cols-2 gap-3">
          <span className="flex h-[30px] items-center gap-2 text-[12px] text-sub">Our ban {g.ourBan ? <><Portrait hero={g.ourBan} size={24} /><span className="truncate text-fg2">{g.ourBan}</span></> : "–"}</span>
          <span className="flex h-[30px] items-center gap-2 text-[12px] text-sub">Their ban {g.theirBan ? <><Portrait hero={g.theirBan} size={24} /><span className="truncate text-fg2">{g.theirBan}</span></> : "–"}</span>
        </div>
        <div className="flex h-[34px] items-center gap-2">
          <Label className="w-[44px]">Replay</Label>
          <span className="flex-1 truncate font-mono text-[13px]">{g.replay || <span className="font-sans text-faint">No code</span>}</span>
          <CopyButton text={g.replay} label="Copy" title="Copy replay code" />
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
          <Label>Notes · {r.notes.length}</Label>
          {r.notes.map((n) => (
            <div key={n.id} className="group flex flex-col gap-1 rounded-lg border border-line p-2.5">
              <div className="flex items-center gap-2 text-[12px]">
                <span className="font-medium">{n.by}</span>
                <span className="text-faint">{fmtDate(n.date, false)}</span>
                <button type="button" aria-label="Delete note" onClick={() => edit((x) => { x.notes = x.notes.filter((y) => y.id !== n.id); })} className="ml-auto text-faint opacity-0 group-hover:opacity-100 hover:text-bad"><Trash2 size={13} /></button>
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
        <Button size="sm" variant="ghost" onClick={() => { update((d) => { d.reviews = d.reviews.filter((x) => x.id !== r.id); }); onClose(); }}>Remove</Button>
        <Button variant="primary" onClick={() => { edit((x) => (x.done = !x.done)); onClose(); }}>{r.done ? "Reopen" : "Mark done"}</Button>
      </div>
    </Card>
  );
}
