import { CalendarDays, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Portrait, RoleIcon, useMapDef, useMode } from "../components/art";
import { DatePicker, HeroPicker, MapPicker } from "../components/pickers";
import { Button, cx, Input, InputCopy, Kbd, Label, Seg, Select } from "../components/ui";
import { shortMap } from "../lib/defaults";
import { blankGame, deleteGame, deleteSeries, gamesOf } from "../lib/entry";
import { canDraw, CONTROL_WIN, deriveResult, FLASH_WIN, payloadSummary, pointRows } from "../lib/score";
import { seriesScore, today } from "../lib/stats";
import { useTeam } from "../lib/store";
import type { Attack, Game, Priority, Result, Role, Scoring, Series, Slot, TeamData } from "../lib/types";
import { SLOT_ROLES } from "../lib/types";
import { uid } from "../lib/workbook";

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
              <Input list="opponents" value={s.opponent} placeholder="Team name" autoFocus={!s.opponent} onChange={(e) => editSeries((x) => (x.opponent = e.target.value))} />
              <datalist id="opponents">{opponents.map((o) => <option key={o} value={o} />)}</datalist>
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
                <div className="flex items-center gap-3">
                  <MapPicker key={g.id} value={g.map} autoOpen={!g.map && (tab > 0 || !!s.opponent)} onPick={(m) => editGame((x) => { if (x.map !== m) { x.map = m; x.points = []; } })} />
                  {mapDef && <span className="text-[12px] text-sub">{mapDef.mode}</span>}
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
                  <BanSlot label="Our ban" hero={g.ourBan} onPick={(h) => editGame((x) => (x.ourBan = h))} />
                  <BanSlot label="Their ban" hero={g.theirBan} onPick={(h) => editGame((x) => (x.theirBan = h))} />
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
    const n = pointRows(g, scoring);
    const rows = Array.from({ length: n }, (_, i) => g.points[i] ?? { point: scoring === "control" ? points[i % Math.max(points.length, 1)] ?? "" : "", result: "" as const });
    const setRow = (i: number, patch: Partial<Game["points"][number]>) => edit((x) => {
      const list = Array.from({ length: Math.max(x.points.length, i + 1) }, (_, k) => x.points[k] ?? rows[k] ?? { point: "", result: "" as const });
      list[i] = { ...list[i], ...patch };
      x.points = list;
      x.points = x.points.slice(0, pointRows(x, scoring));
    });
    const cols = scoring === "control" ? CONTROL_WIN * 2 - 1 : FLASH_WIN * 2 - 1;
    return (
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {rows.map((p, i) => (
          <div key={i} className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-line p-1.5">
            <span className="text-[11px] font-medium text-sub">{scoring === "control" ? "Round" : "Point"} {i + 1}</span>
            <Select value={p.point} onChange={(e) => setRow(i, { point: e.target.value })} className="h-[28px] w-full appearance-none !px-1 text-center text-[12px]" title={p.point || undefined}>
              {scoring === "flashpoint" && <option value="">Point</option>}
              {points.map((pt) => <option key={pt} value={pt}>{pt}</option>)}
              {p.point && !points.includes(p.point) && <option value={p.point}>{p.point}</option>}
            </Select>
            <WL value={p.result} onChange={(v) => setRow(i, { result: v, point: p.point || rows[i].point })} fill />
          </div>
        ))}
      </div>
    );
  }
  if (scoring === "push") {
    const side = (label: string, m: number | null, full: boolean, setM: (v: number | null) => void, setFull: (b: boolean) => void, on: string) => (
      <div className="flex flex-col gap-1.5">
        <Label>{label} (m)</Label>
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
  const attack = (label: string, a: Attack, set: (fn: (a: Attack) => void) => void, on: string) => (
    <div className="flex flex-col gap-2 rounded-lg border border-line p-2.5">
      <span className="text-[12px] font-medium text-sub">{label}</span>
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
      <div className={cx("h-4 text-[12px] font-medium", sum.res === "W" ? "text-good" : sum.res === "L" ? "text-bad" : "text-sub")}>{sum.res ? sum.text : ""}</div>
    </div>
  );
}

function Lineup({ side, g, editGame }: { side: "ours" | "theirs"; g: Game; editGame: (fn: (g: Game) => void) => void }) {
  const { data } = useTeam();
  const [picker, setPicker] = useState<Picker>(null);
  const slots: Slot[] = g[side];
  const taken = slots.flatMap((s) => s.heroes);
  const setSlot = (i: number, fn: (s: Slot) => void) => editGame((x) => fn(x[side][i]));
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{side === "ours" ? "Us" : "Them"}</Label>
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
                      <button type="button" title={k === 0 ? `${hero} (start)` : `${hero} (swap)`} onClick={() => setPicker({ side, i, k })} className="block rounded-md">
                        <Portrait hero={hero} size={30} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label="Add hero"
                        onClick={() => setPicker({ side, i, k })}
                        className="flex h-[30px] w-[30px] items-center justify-center rounded-md border border-dashed border-line text-[16px] text-faint hover:bg-muted"
                      >
                        +
                      </button>
                    )}
                    {open && (
                      <HeroPicker
                        open
                        role={role}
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

function BanSlot({ label, hero, onPick }: { label: string; hero: string; onPick: (h: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative flex items-center gap-2">
      <Label className="shrink-0">{label}</Label>
      {hero ? (
        <button type="button" title={hero} onClick={() => setOpen(true)} className="rounded-md"><Portrait hero={hero} size={30} /></button>
      ) : (
        <button type="button" aria-label={label} onClick={() => setOpen(true)} className="flex h-[30px] w-[30px] items-center justify-center rounded-md border border-dashed border-line text-[16px] text-faint hover:bg-muted">+</button>
      )}
      {open && <HeroPicker open onClose={() => setOpen(false)} onPick={onPick} onRemove={hero ? () => onPick("") : undefined} className="bottom-10 left-0" />}
    </div>
  );
}

function ReviewFlag({ g }: { g: Game }) {
  const { data, update } = useTeam();
  const r = data.reviews.find((x) => x.gameId === g.id);
  const people = ["Coach", ...data.players.filter((p) => p.active).map((p) => p.name)];
  const setPri = (p: Priority) => update((d) => {
    const ex = d.reviews.find((x) => x.gameId === g.id);
    if (ex && ex.priority === p && ex.notes.length === 0) d.reviews = d.reviews.filter((x) => x !== ex);
    else if (ex) ex.priority = p;
    else d.reviews.push({ id: uid(), gameId: g.id, priority: p, requestedBy: "Coach", forWho: "Team", done: false, created: today(), notes: [] });
  });
  const edit = (fn: (x: NonNullable<typeof r>) => void) => update((d) => { const x = d.reviews.find((y) => y.gameId === g.id); if (x) fn(x); });
  return (
    <div className="flex h-[34px] items-center gap-3">
      <Label className="w-12 shrink-0">Review</Label>
      <div className="flex gap-1">
        {(["High", "Medium", "Low"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPri(p)}
            className={cx(
              "h-[28px] rounded-md border px-2.5 text-[12px] font-medium",
              r?.priority === p
                ? p === "High" ? "border-bad bg-bad-bg text-bad" : p === "Medium" ? "border-mid bg-mid-bg text-mid" : "border-sub bg-muted text-fg"
                : "border-line bg-card text-sub hover:bg-muted",
            )}
          >
            {p}
          </button>
        ))}
      </div>
      {r && (
        <>
          <Select aria-label="Requested by" value={r.requestedBy} onChange={(e) => edit((x) => (x.requestedBy = e.target.value))} className="h-[28px] w-[120px]">
            {[...new Set([...people, r.requestedBy])].map((p) => <option key={p} value={p}>By {p}</option>)}
          </Select>
          <Select aria-label="For" value={r.forWho} onChange={(e) => edit((x) => (x.forWho = e.target.value))} className="h-[28px] w-[120px]">
            {[...new Set(["Team", ...people.slice(1), r.forWho])].map((p) => <option key={p} value={p}>For {p}</option>)}
          </Select>
        </>
      )}
    </div>
  );
}
