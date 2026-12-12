import { Ban, CalendarDays, Plus, Trash2, Wand2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Portrait, RoleIcon, useMapDef, useMode } from "../components/art";
import { ComboInput, DatePicker, HeroPicker, MapPicker } from "../components/pickers";
import { Button, cx, Input, InputCopy, Kbd, Label, Popover, Seg, Select, TINT } from "../components/ui";
import { shortMap } from "../lib/defaults";
import { blankGame, deleteGame, deleteSeries, gamesOf } from "../lib/entry";
import { canDraw, deriveResult, payloadSummary } from "../lib/score";
import { fillComp, seriesScore, today } from "../lib/stats";
import { useTeam } from "../lib/store";
import type { Attack, Game, Result, Role, Scoring, Series, Slot, TeamData } from "../lib/types";
import { SLOT_ROLES } from "../lib/types";
import { ReviewFlag } from "../components/ReviewFlag";

type Picker = { side: "ours" | "theirs"; i: number; k: number } | { ban: "ourBan" | "theirBan" } | null;

export function SeriesEditor({ seriesId, onClose, onDone }: { seriesId: string; onClose: () => void; onDone?: () => void }) {
  const { data, cfg, setCfg, update } = useTeam();
  const s = data.series.find((x) => x.id === seriesId);
  const games = useMemo(() => gamesOf(data, seriesId), [data, seriesId]);
  const [tab, setTab] = useState(0);
  const [confirmDel, setConfirmDel] = useState(false);
  const [newTour, setNewTour] = useState<string | null>(null);

  useEffect(() => { setTab(0); setConfirmDel(false); }, [seriesId]);
  useEffect(() => { if (tab >= games.length && games.length) setTab(games.length - 1); }, [games.length, tab]);

  const g = games[Math.min(tab, games.length - 1)];
  const mapDef = useMapDef(g?.map ?? "");
  const mode = useMode(mapDef?.mode ?? "");
  const scoring: Scoring = mode?.scoring ?? "control";

  const editGame = (fn: (g: Game, d: TeamData) => void) => {
    if (!g) return;
    update((d) => { const x = d.games.find((y) => y.id === g.id); if (x) fn(x, d); });
  };
  /** Score edits also set the result when the score decides it. */
  const editScore = (fn: (g: Game) => void) => editGame((x, d) => {
    fn(x);
    const def = cfg.maps.find((m) => m.name === x.map);
    const sc = cfg.modes.find((m) => m.name === def?.mode)?.scoring;
    if (sc) { const r = deriveResult(x, sc); if (r) x.result = r; }
    void d;
  });
  const editSeries = (fn: (x: Series) => void) => update((d) => { const x = d.series.find((y) => y.id === seriesId); if (x) fn(x); });

  const addMap = () => {
    const last = games[games.length - 1];
    update((d) => {
      const ours = last ? last.ours.map((x) => ({ player: x.player, heroes: x.heroes.slice(0, 1) })) : SLOT_ROLES.map(() => ({ player: "", heroes: [] }));
      d.games.push(blankGame(seriesId, games.length + 1, ours));
    });
    setTab(games.length);
  };
  const saveMap = () => { if (tab < games.length - 1) setTab(tab + 1); else addMap(); };

  // Keys: W / L / D set the result, Enter saves the map, ← → switch maps.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [role=dialog]") || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector(".z-50")) return; // a picker is open
      const k = e.key.toLowerCase();
      if (k === "w" || k === "l" || (k === "d" && canDraw(scoring))) { e.preventDefault(); editGame((x) => (x.result = k.toUpperCase() as Result)); }
      else if (e.key === "Enter") { e.preventDefault(); saveMap(); }
      else if (e.key === "ArrowRight" && tab < games.length - 1) setTab(tab + 1);
      else if (e.key === "ArrowLeft" && tab > 0) setTab(tab - 1);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  if (!s) return null;
  const score = seriesScore(games);
  const played = score.w + score.l + score.d;
  const isMatch = s.type === "Match";
  const tournaments = cfg.tags.map((t) => t.name).filter((t) => t !== "Scrim");
  const opponents = [...new Set([...data.partners.map((p) => p.name), ...data.series.map((x) => x.opponent)].filter(Boolean))].sort();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-line px-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="m-0 truncate text-[15px] font-semibold">{s.type} vs {s.opponent || "…"}</h2>
            {s.live && <span className="rounded-full border border-[color:var(--match)] px-2 text-[11px] font-medium text-[color:var(--match)]">Live</span>}
          </div>
          <p className="m-0 mt-0.5 text-[12px] text-sub">{played ? `${score.w}–${score.l}${score.d ? `–${score.d}` : ""} after ${played} map${played > 1 ? "s" : ""}` : "No maps scored yet"}</p>
        </div>
        <div className="flex items-center gap-1">
          {onDone && !confirmDel && <Button size="sm" onClick={onDone} title="Back to the read-only view">Done</Button>}
          {confirmDel ? (
            <>
              <Button size="sm" variant="danger" onClick={() => { update((d) => deleteSeries(d, seriesId)); onClose(); }}>Delete series</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDel(false)}>Keep</Button>
            </>
          ) : (
            <Button size="icon-sm" variant="ghost" title="Delete series" onClick={() => setConfirmDel(true)}><Trash2 size={15} /></Button>
          )}
          <Button size="icon-sm" variant="ghost" title="Close" onClick={onClose}><X size={16} /></Button>
        </div>
      </div>

      <div className="scroll-y min-h-0 flex-1 px-4 py-4">
        <div className="flex flex-col gap-4">
          {/* Series fields */}
          <div className="grid grid-cols-[124px_136px_minmax(0,1fr)_minmax(0,1fr)] items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <Seg
                value={s.type}
                onChange={(v) => editSeries((x) => { x.type = v; if (v === "Match" && !x.tournament) x.tournament = tournaments[0] ?? ""; })}
                options={[{ value: "Scrim", label: "Scrim" }, { value: "Match", label: "Match" }]}
                className="w-full"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Date</Label>
              <DatePicker value={s.date || today()} onChange={(d) => editSeries((x) => (x.date = d))} icon={<CalendarDays size={14} className="text-sub" />} />
            </div>
            <div className={cx("flex flex-col gap-1.5", !isMatch && "col-span-2")}>
              <Label>Opponent</Label>
              <ComboInput value={s.opponent} options={opponents} placeholder="Team name" autoFocus={!s.opponent} onChange={(v) => editSeries((x) => (x.opponent = v))} />
            </div>
            {isMatch && (
              <div className="flex flex-col gap-1.5">
                <Label>Tournament</Label>
                {newTour === null ? (
                  <Select
                    value={s.tournament}
                    onChange={(e) => { if (e.target.value === "__new") setNewTour(""); else editSeries((x) => (x.tournament = e.target.value)); }}
                  >
                    {!s.tournament && <option value="">Pick one</option>}
                    {tournaments.map((t) => <option key={t} value={t}>{t}</option>)}
                    {s.tournament && !tournaments.includes(s.tournament) && <option value={s.tournament}>{s.tournament}</option>}
                    <option value="__new">+ New tournament…</option>
                  </Select>
                ) : (
                  <form
                    className="flex gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = newTour.trim();
                      if (n) {
                        if (!cfg.tags.some((t) => t.name === n)) setCfg((c) => ({ ...c, tags: [...c.tags, { name: n, color: "#7c3aed" }] }));
                        editSeries((x) => (x.tournament = n));
                      }
                      setNewTour(null);
                    }}
                  >
                    <Input autoFocus value={newTour} placeholder="Tournament" onChange={(e) => setNewTour(e.target.value)} onBlur={() => setNewTour(null)} />
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Map tabs */}
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(games.length + 1, 7)}, minmax(0, 1fr))` }}>
            {games.map((x, i) => <MapTab key={x.id} g={x} i={i} active={i === tab} onClick={() => setTab(i)} />)}
            <button
              type="button"
              onClick={addMap}
              className="flex h-[58px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line text-[12px] text-sub hover:bg-muted hover:text-fg"
            >
              <Plus size={16} />Add map
            </button>
          </div>

          {g && (
            <div className="flex flex-col gap-4 rounded-[10px] border border-line p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <MapPicker key={g.id} value={g.map} autoOpen={!g.map && (tab > 0 || !!s.opponent)} onPick={(m) => editGame((x) => { if (x.map !== m) { x.map = m; x.points = []; } })} />
                  <FillCompSlot g={g} editGame={editGame} />
                </div>
                <div className="flex items-center gap-1.5">
                  {(canDraw(scoring) ? (["W", "L", "D"] as const) : (["W", "L"] as const)).map((r) => (
                    <ResultBtn key={r} r={r} on={g.result === r} onClick={() => editGame((x) => (x.result = x.result === r ? "" : r))} />
                  ))}
                  <Button size="icon-sm" variant="ghost" title="Remove this map" onClick={() => update((d) => deleteGame(d, g.id))}><Trash2 size={14} /></Button>
                </div>
              </div>

              {g.map && <ScoreEntry g={g} scoring={scoring} points={mapDef?.points ?? []} edit={editScore} />}

              <div className="grid grid-cols-2 gap-4">
                <Lineup side="ours" g={g} editGame={editGame} />
                <Lineup side="theirs" g={g} editGame={editGame} />
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4">
                <div className="flex items-center gap-4">
                  <BanSlot label="Us" hero={g.ourBan} onPick={(h) => editGame((x) => (x.ourBan = h))} />
                  <BanSlot label="Them" hero={g.theirBan} onPick={(h) => editGame((x) => (x.theirBan = h))} />
                </div>
                <div className="flex items-center gap-2">
                  <Label className="w-12 shrink-0">Replay</Label>
                  <InputCopy value={g.replay} placeholder="Code" onChange={(v) => editGame((x) => (x.replay = v.toUpperCase().trim()))} className="flex-1" inputClassName="font-mono" title="Copy replay code" />
                </div>
              </div>

              <ReviewFlag g={g} />
            </div>
          )}
        </div>
      </div>

      <div className="flex h-[60px] shrink-0 items-center justify-between gap-3 border-t border-line px-4">
        <span className="flex items-center gap-2 text-[12px] text-sub">
          <Kbd>W</Kbd><Kbd>L</Kbd>{canDraw(scoring) && <Kbd>D</Kbd>} result · <Kbd>←</Kbd><Kbd>→</Kbd> maps
        </span>
        <div className="flex gap-2">
          <Button onClick={() => { editSeries((x) => (x.live = false)); onClose(); }}>Finish series</Button>
          <Button variant="primary" onClick={saveMap}>Save map <Kbd>Enter</Kbd></Button>
        </div>
      </div>
    </div>
  );
}

function MapTab({ g, i, active, onClick }: { g: Game; i: number; active: boolean; onClick: () => void }) {
  const def = useMapDef(g.map);
  const mode = useMode(def?.mode ?? "");
  const c = mode?.color ?? "#a1a1aa";
  const bar = active ? "var(--primary)" : g.result === "W" ? "var(--good)" : g.result === "L" ? "var(--bad)" : g.result === "D" ? "var(--faint)" : "var(--line)";
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx("flex h-[58px] flex-col gap-1 rounded-lg border bg-card p-1 text-left", active ? "border-primary" : "border-line hover:bg-muted")}
    >
      <span
        className="flex h-[26px] w-full items-center justify-center truncate rounded-[5px] border px-1 text-[11px] font-semibold"
        style={{ background: `${c}1f`, color: c, borderColor: `${c}55` }}
        title={g.map}
      >
        <span className="truncate">{g.map ? shortMap(g.map, def) : "Map"}</span>
      </span>
      <span className="truncate px-0.5 text-[11px] text-sub">{i + 1} · {active ? "Editing" : g.result || "–"}</span>
      <span className="h-[3px] rounded" style={{ background: bar }} />
    </button>
  );
}

function ResultBtn({ r, on, onClick }: { r: Result; on: boolean; onClick: () => void }) {
  const label = { W: "Win", L: "Loss", D: "Draw" }[r];
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "h-[34px] min-w-[56px] rounded-md border px-3 text-[13px] font-semibold",
        !on && "border-line bg-card text-sub hover:bg-muted",
        on && r === "W" && "border-good bg-good-bg text-good",
        on && r === "L" && "border-bad bg-bad-bg text-bad",
        on && r === "D" && "border-sub bg-muted text-fg",
      )}
    >
      {label}
    </button>
  );
}

const CHIP_OFF = "border-line bg-card text-sub hover:bg-muted";
const CHIP_GOOD = "border-good bg-good-bg text-good";
const CHIP_BAD = "border-bad bg-bad-bg text-bad";

function WL({ value, onChange, fill }: { value: "W" | "L" | ""; onChange: (v: "W" | "L" | "") => void; fill?: boolean }) {
  return (
    <div className={cx("flex gap-1", fill && "[&>button]:flex-1")}>
      {(["W", "L"] as const).map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => onChange(value === r ? "" : r)}
          className={cx(
            "h-[28px] min-w-[36px] rounded-md border text-[12px] font-semibold",
            value !== r && CHIP_OFF,
            value === r && r === "W" && CHIP_GOOD,
            value === r && r === "L" && CHIP_BAD,
          )}
        >
          {r}
        </button>
      ))}
    </div>
  );
}

const numOrNull = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 10) / 10);

function ScoreEntry({ g, scoring, points, edit }: { g: Game; scoring: Scoring; points: string[]; edit: (fn: (g: Game) => void) => void }) {
  if (scoring === "control" || scoring === "flashpoint") {
    // Every point of the map is listed; mark each one played as W or L. Unmarked points were not played
    // and stay out of the read-only views. Marking order is kept (Flashpoint capture order).
    const all = [...points, ...g.points.map((p) => p.point).filter((p) => p && !points.includes(p))];
    const resultOf = (pt: string) => g.points.find((p) => p.point === pt)?.result ?? "";
    const setPoint = (pt: string, result: "W" | "L" | "") => edit((x) => {
      const i = x.points.findIndex((p) => p.point === pt);
      if (!result) { if (i >= 0) x.points.splice(i, 1); }
      else if (i >= 0) x.points[i] = { ...x.points[i], result };
      else x.points.push({ point: pt, result });
      x.points = x.points.filter((p) => p.point);
    });
    if (!all.length) return <span className="text-[12px] text-faint">Add point names for this map in Settings → Maps & modes</span>;
    return (
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.max(all.length, 3)}, minmax(0, 1fr))` }}>
        {all.map((pt) => {
          const r = resultOf(pt);
          return (
            <div key={pt} className={cx("flex min-w-0 flex-col gap-1.5 rounded-lg border p-1.5", r ? "border-line" : "border-dashed border-line")}>
              <span className={cx("truncate text-center text-[12px] font-medium", !r && "text-sub")} title={pt}>{pt}</span>
              <WL value={r} onChange={(v) => setPoint(pt, v)} fill />
            </div>
          );
        })}
      </div>
    );
  }
  if (scoring === "push") {
    const side = (label: "Us" | "Them", m: number | null, full: boolean, setM: (v: number | null) => void, setFull: (b: boolean) => void, on: string) => (
      <div className={cx("flex flex-col gap-1.5 rounded-lg border p-2.5", label === "Us" ? TINT.us : TINT.them)}>
        <Label>Meters</Label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <Input type="number" step="0.1" min="0" value={full ? "" : m ?? ""} disabled={full} placeholder={full ? "Full push" : "0.0"} onChange={(e) => setM(numOrNull(e.target.value))} />
          <button
            type="button"
            onClick={() => setFull(!full)}
            className={cx("h-[34px] rounded-md border px-3 text-[12px] font-semibold", full ? on : CHIP_OFF)}
          >
            Full push
          </button>
        </div>
      </div>
    );
    return (
      <div className="grid grid-cols-2 gap-4">
        {side("Us", g.pushUs, g.pushUsFull, (v) => edit((x) => (x.pushUs = v)), (b) => edit((x) => (x.pushUsFull = b)), CHIP_GOOD)}
        {side("Them", g.pushThem, g.pushThemFull, (v) => edit((x) => (x.pushThem = v)), (b) => edit((x) => (x.pushThemFull = b)), CHIP_BAD)}
      </div>
    );
  }
  const sum = payloadSummary(g);
  const attack = (label: "Us" | "Them", a: Attack, set: (fn: (a: Attack) => void) => void, on: string) => (
    <div className={cx("flex flex-col gap-2 rounded-lg border p-2.5", label === "Us" ? TINT.us : TINT.them)}>
      <div className="flex items-center gap-2">
        <span className="w-[64px] shrink-0 text-[12px] text-sub">Captured</span>
        <div className="flex gap-1">
          {["A", "B", "C"].map((c, i) => (
            <button
              key={c}
              type="button"
              onClick={() => set((x) => { x.caps = x.caps === i + 1 ? i : i + 1; if (x.caps >= 3) x.meters = null; })}
              className={cx("h-[28px] w-[36px] rounded-md border text-[12px] font-semibold", a.caps > i ? on : CHIP_OFF)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-[64px] shrink-0 text-[12px] text-sub">Meters</span>
        <Input type="number" min="0" step="1" disabled={a.caps >= 3} value={a.meters ?? ""} placeholder={a.caps >= 3 ? "–" : "past last point"} onChange={(e) => set((x) => (x.meters = numOrNull(e.target.value)))} className="h-[30px]" />
      </div>
      <div className="flex items-center gap-2">
        <span className="w-[64px] shrink-0 text-[12px] text-sub">Time left</span>
        <Input value={a.time} disabled={a.caps < 3} placeholder={a.caps < 3 ? "–" : "0:00"} onChange={(e) => set((x) => (x.time = e.target.value.replace(/[^\d:]/g, "")))} className="h-[30px]" />
      </div>
    </div>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-4">
        {attack("Us", g.us, (fn) => edit((x) => fn(x.us)), CHIP_GOOD)}
        {attack("Them", g.them, (fn) => edit((x) => fn(x.them)), CHIP_BAD)}
      </div>
      {(g.ot ?? []).map((r, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <div className="flex h-6 items-center justify-between">
            <span className="text-[12px] font-semibold text-fg2">Overtime{g.ot.length > 1 ? ` ${i + 1}` : ""}</span>
            {i === g.ot.length - 1 && (
              <Button size="icon-sm" variant="ghost" title="Remove this overtime round" onClick={() => edit((x) => { x.ot.splice(i, 1); })}><X size={14} /></Button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {attack("Us", r.us, (fn) => edit((x) => fn(x.ot[i].us)), CHIP_GOOD)}
            {attack("Them", r.them, (fn) => edit((x) => fn(x.ot[i].them)), CHIP_BAD)}
          </div>
        </div>
      ))}
      {(() => {
        const last = g.ot?.length ? g.ot[g.ot.length - 1] : g;
        return last.us.caps >= 3 && last.them.caps >= 3 ? (
          <Button size="sm" className="self-start" title="Both teams finished: add the round played with the banked time"
            onClick={() => edit((x) => { x.ot = [...(x.ot ?? []), { us: { caps: 0, meters: null, time: "" }, them: { caps: 0, meters: null, time: "" } }]; })}>
            <Plus size={13} />Overtime round
          </Button>
        ) : null;
      })()}
      <div className="h-4 text-[12px] font-medium text-sub">
        {sum.res && <>{sum.pre}<span className="text-us">{sum.us}</span> vs <span className="text-them">{sum.them}</span></>}
      </div>
    </div>
  );
}

/** Fills our five starting heroes from a named comp; each hero lands on the player who usually plays it. */
function FillCompSlot({ g, editGame }: { g: Game; editGame: (fn: (g: Game) => void) => void }) {
  const { data, cfg } = useTeam();
  const [open, setOpen] = useState(false);
  if (!data.comps.length) return null;
  const roleOf = new Map(cfg.heroes.map((h) => [h.name, h.role]));
  const fill = (heroes: string[]) => {
    const spread = fillComp(heroes, g.ours, roleOf, data.games.filter((x) => x.id !== g.id));
    editGame((x) => x.ours.forEach((s, i) => { if (spread[i]) s.heroes = [spread[i]]; }));
    setOpen(false);
  };
  return (
    <span className="relative">
      <Button size="sm" variant="outline" className="gap-1.5" title="Fill our 5 starting heroes from a named comp" onClick={() => setOpen(!open)}>
        <Wand2 size={13} />Fill comp
      </Button>
      <Popover open={open} onClose={() => setOpen(false)} className="top-10 left-0 w-[280px]">
        <div className="scroll-y flex max-h-[300px] flex-col gap-1">
          {data.comps.map((c) => (
            <button key={c.id} type="button" onClick={() => fill(c.heroes)} className="flex flex-col gap-1 rounded-md px-2 py-1.5 text-left hover:bg-muted">
              <span className="truncate text-[13px] font-medium">{c.name || "Unnamed comp"}</span>
              <span className="flex gap-1">{c.heroes.map((h) => <Portrait key={h} hero={h} size={24} />)}</span>
            </button>
          ))}
        </div>
      </Popover>
    </span>
  );
}

function Lineup({ side, g, editGame }: { side: "ours" | "theirs"; g: Game; editGame: (fn: (g: Game) => void) => void }) {
  const { data } = useTeam();
  const [picker, setPicker] = useState<Picker>(null);
  const slots: Slot[] = g[side];
  const taken = slots.flatMap((s) => s.heroes);
  const setSlot = (i: number, fn: (s: Slot) => void) => editGame((x) => fn(x[side][i]));
  // A player's 5 most-started heroes, for the "Usually plays" row.
  const usualOf = (player: string) => {
    if (!player) return [];
    const n = new Map<string, number>();
    for (const x of data.games) for (const sl of x.ours) if (sl.player === player && sl.heroes[0]) n.set(sl.heroes[0], (n.get(sl.heroes[0]) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([h]) => h);
  };
  return (
    <div className={cx("flex flex-col gap-1.5 rounded-lg border p-2", side === "ours" ? TINT.us : TINT.them)}>
      {SLOT_ROLES.map((role: Role, i) => {
        const s = slots[i];
        const roster = data.players.filter((p) => p.active || p.name === s.player);
        return (
          <div key={i} className="relative flex h-[34px] items-center gap-2">
            <RoleIcon role={role} />
            {side === "ours" && (
              <select
                aria-label="Player"
                value={s.player}
                onChange={(e) => setSlot(i, (x) => (x.player = e.target.value))}
                className="h-[28px] w-[104px] shrink-0 truncate rounded-md border border-transparent bg-transparent px-1 text-[13px] hover:border-line"
              >
                <option value="">Player</option>
                {roster.filter((p) => p.role === role).map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                <optgroup label="Other roles">
                  {roster.filter((p) => p.role !== role).map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
                </optgroup>
              </select>
            )}
            <div className="flex gap-1">
              {[0, 1, 2].map((k) => {
                const hero = s.heroes[k];
                if (!hero && k !== s.heroes.length) return null;
                const open = picker !== null && "side" in picker && picker.i === i && picker.k === k;
                return (
                  <span key={k} className="relative">
                    {hero ? (
                      <button type="button" title={k === 0 ? `${hero} (start)` : `${hero} (swap)`} onClick={() => setPicker(open ? null : { side, i, k })} className="block rounded-md">
                        <Portrait hero={hero} size={30} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label="Add hero"
                        onClick={() => setPicker(open ? null : { side, i, k })}
                        className="flex h-[30px] w-[30px] items-center justify-center rounded-md border border-dashed border-line text-[16px] text-faint hover:bg-muted"
                      >
                        +
                      </button>
                    )}
                    {open && (
                      <HeroPicker
                        open
                        role={role}
                        usual={side === "ours" ? usualOf(s.player) : []}
                        exclude={taken.filter((h) => h !== hero)}
                        onClose={() => setPicker(null)}
                        onPick={(h) => setSlot(i, (x) => { x.heroes[k] = h; x.heroes = x.heroes.filter(Boolean).slice(0, 3); })}
                        onRemove={hero ? () => setSlot(i, (x) => { x.heroes.splice(k, 1); }) : undefined}
                        className={cx("top-9", side === "theirs" ? "right-0" : "left-0")}
                      />
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function BanSlot({ label, hero, onPick }: { label: "Us" | "Them"; hero: string; onPick: (h: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cx("relative flex items-center gap-2 rounded-lg border py-1 pr-1 pl-2", label === "Us" ? TINT.us : TINT.them)}>
      <Ban size={14} className="shrink-0 text-sub" />
      {hero ? (
        <button type="button" title={hero} onClick={() => setOpen(!open)} className="rounded-md"><Portrait hero={hero} size={30} /></button>
      ) : (
        <button type="button" aria-label={`${label} ban`} onClick={() => setOpen(!open)} className="flex h-[30px] w-[30px] items-center justify-center rounded-md border border-dashed border-line text-[16px] text-faint hover:bg-muted">+</button>
      )}
      {open && <HeroPicker open onClose={() => setOpen(false)} onPick={onPick} onRemove={hero ? () => onPick("") : undefined} className="bottom-10 left-0" />}
    </div>
  );
}
