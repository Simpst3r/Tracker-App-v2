import { Ban, CalendarDays, Copy as CopyIcon, Pencil, Plus, Trash2, Wand2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Portrait, RoleIcon, useMapDef, useMode } from "../components/art";
import { ComboInput, DatePicker, fmtDate, HeroPicker, LineupPicker, MapPicker, PICKER_H, PICKER_W } from "../components/pickers";
import { ROLE_NAMES } from "../lib/defaults";
import { Button, cx, Input, InputCopy, Kbd, Label, PanelHead, Popover, resTile, Seg, SEL_TILE, Select, TagChip, TINT } from "../components/ui";
import { shortMap } from "../lib/defaults";
import { blankAttack, blankGame, deleteGame, deleteSeries, gamesOf, missingOf, replayCode, untouched } from "../lib/entry";
import { applyScore, canDraw, capFirst, needsOvertime, payloadScored, payloadSummary, pointsScore, CONTROL_WIN, FLASH_WIN } from "../lib/score";
import { fillComp, seriesScore, today } from "../lib/stats";
import { useTeam } from "../lib/store";
import type { Attack, Game, Result, Role, Scoring, Series, Slot, TeamData } from "../lib/types";
import { SLOT_ROLES } from "../lib/types";
import { uid } from "../lib/workbook";
import { ReviewFlag } from "../components/ReviewFlag";


export function SeriesEditor({ seriesId, onClose, onDone }: { seriesId: string; onClose: () => void; onDone?: () => void }) {
  const { data, cfg, setCfg, update, remove } = useTeam();
  const s = data.series.find((x) => x.id === seriesId);
  const games = useMemo(() => gamesOf(data, seriesId), [data, seriesId]);
  const [tab, setTab] = useState(0);
  const usBox = useRef<HTMLDivElement>(null);
  const themBox = useRef<HTMLDivElement>(null);
  const [naming, setNaming] = useState(false);
  const [newTour, setNewTour] = useState<string | null>(null);

  // Type, date and opponent fold into the header once a map is picked, so the whole map fits on screen.
  const [fields, setFields] = useState(() => !s?.opponent || (s.type === "Match" && !s.tournament));
  const [flash, setFlash] = useState({ id: "", n: 0 });
  const [ask, setAsk] = useState(false);
  const [pasted, setPasted] = useState(0);

  useEffect(() => { setTab(0); setFields(!s?.opponent || (s.type === "Match" && !s.tournament)); setAsk(false); }, [seriesId]); // eslint-disable-line react-hooks/exhaustive-deps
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
  const editScore = (fn: (g: Game) => void) => editGame((x) => {
    const def = cfg.maps.find((m) => m.name === x.map);
    applyScore(x, cfg.modes.find((m) => m.name === def?.mode)?.scoring, fn);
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
  const foldFields = () => { if (s?.opponent && (s.type !== "Match" || s.tournament)) setFields(false); };
  const saveMap = () => {
    if (g?.result) setFlash({ id: g.id, n: flash.n + 1 });
    foldFields();
    if (tab < games.length - 1) setTab(tab + 1); else addMap();
  };
  /** The blank map that Save opened after the last one is dropped, so it never shows up in the log. */
  const finish = () => {
    update((d) => {
      const x = d.series.find((y) => y.id === seriesId);
      if (x) x.live = false;
      const last = gamesOf(d, seriesId).at(-1);
      if (last && last.order > 1 && untouched(last)) deleteGame(d, last.id);
    });
    onClose();
  };
  const gaps = games.map((x, i) => ({ i, x, need: missingOf(x) })).filter(({ i, x, need }) => need.length && !(i > 0 && i === games.length - 1 && untouched(x)));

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

  // Ctrl+V anywhere in the editor puts a replay code on this map. Text boxes keep their own paste, except score boxes.
  useEffect(() => {
    const h = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement;
      if (document.querySelector(".popover") || (t.closest?.("input, textarea, select") && !t.closest("[data-score]"))) return;
      const code = replayCode(e.clipboardData?.getData("text") ?? "");
      if (!code || !g) return;
      e.preventDefault();
      if (g.replay === code) return;
      const put = (d: TeamData) => { const x = d.games.find((y) => y.id === g.id); if (x) x.replay = code; };
      if (g.replay) remove(`Replaced ${g.map || "map"}'s replay code`, put); else update(put);
      setPasted((n) => n + 1);
    };
    window.addEventListener("paste", h);
    return () => window.removeEventListener("paste", h);
  });

  if (!s) return null;
  const score = seriesScore(games);
  const played = score.w + score.l + score.d;
  const isMatch = s.type === "Match";
  const tournaments = cfg.tags.map((t) => t.name).filter((t) => t !== "Scrim");
  // A scrim against a team that is not in Partners yet offers to add it, once its name is typed.
  const newTeam = !isMatch && !naming && s.opponent.trim() && !data.partners.some((p) => p.name.toLowerCase() === s.opponent.trim().toLowerCase());
  const opponents = [...new Set([...data.partners.map((p) => p.name), ...data.series.map((x) => x.opponent)].filter(Boolean))].sort();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHead
        title={
          <span className="flex items-center gap-1.5">
            <h2 className="m-0 truncate text-[16px] leading-tight font-semibold">{s.type} vs {s.opponent || "…"}</h2>
            <Button size="icon-sm" variant="ghost" className="!h-6 !w-6" aria-pressed={fields} title={fields ? "Hide type, date and opponent" : "Edit type, date and opponent"} onClick={() => setFields(!fields)}><Pencil size={13} /></Button>
          </span>
        }
        sub={<>{!fields && <><span className="shrink-0">{fmtDate(s.date)}</span>{isMatch && s.tournament && <TagChip name={s.tournament} />}</>}<span>{played ? `${score.w}–${score.l}${score.d ? `–${score.d}` : ""} after ${played} map${played > 1 ? "s" : ""}` : "No maps scored yet"}</span>{s.live && <span className="rounded-full border border-[color:var(--match)] px-2 text-[11px] font-medium text-[color:var(--match)]">Live</span>}</>}
        onClose={onClose}
        right={
          <>
            {onDone && <Button size="sm" onClick={onDone} title="Back to the read-only view (Esc)">Done</Button>}
            <Button size="icon-sm" variant="ghost" title="Delete series" onClick={() => { remove(`Deleted ${s.type.toLowerCase()} vs ${s.opponent || "no opponent"}`, (d) => deleteSeries(d, seriesId)); onClose(); }}><Trash2 size={15} /></Button>
          </>
        }
      />

      <div className="scroll-y min-h-0 flex-1 py-3 pr-1.5 pl-4">
        <div className="flex flex-col gap-3">
          {/* Series fields */}
          {fields && <div className="grid grid-cols-[136px_132px_minmax(0,1fr)_minmax(0,1fr)] items-end gap-3">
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
              <div className="flex h-[18px] items-center justify-between gap-2">
                <Label>Opponent</Label>
                {newTeam && (
                  <button
                    type="button"
                    className="flex h-[18px] items-center gap-1 rounded text-[12px] font-medium text-[color:var(--match)] hover:underline"
                    onClick={() => update((d) => d.partners.push({ id: uid(), name: s.opponent.trim(), rating: "", skill: "", discords: [], tags: [], note: "", players: [] }))}
                  >
                    <Plus size={12} />Add to Partners
                  </button>
                )}
              </div>
              <ComboInput onFocus={() => setNaming(true)} onBlur={() => setNaming(false)} value={s.opponent} options={opponents} placeholder="Team name" autoFocus={!s.opponent} onChange={(v) => editSeries((x) => (x.opponent = v))} />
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
          </div>}

          {/* Map tabs */}
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(games.length + 1, 7)}, minmax(0, 1fr))` }}>
            {games.map((x, i) => <MapTab key={x.id === flash.id ? `${x.id}${flash.n}` : x.id} g={x} i={i} active={i === tab} flash={x.id === flash.id} need={i === tab ? [] : gaps.find((y) => y.i === i)?.need ?? []} onClick={() => setTab(i)} />)}
            <button
              type="button"
              onClick={addMap}
              className="flex h-[58px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line text-[12px] text-sub hover:bg-muted hover:text-fg"
            >
              <Plus size={16} />Add map
            </button>
          </div>

          {g && (
            <div className="flex flex-col gap-3 rounded-[10px] border border-line px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <MapPicker key={g.id} value={g.map} autoOpen={!g.map && (tab > 0 || !!s.opponent)} onPick={(m) => editGame((x) => { if (x.map !== m) { x.map = m; x.points = []; } foldFields(); })} />
                  <FillCompSlot g={g} editGame={editGame} />
                </div>
                <div className="flex items-center gap-1.5">
                  {(canDraw(scoring) ? (["W", "L", "D"] as const) : (["W", "L"] as const)).map((r) => (
                    <ResultBtn key={r} r={r} on={g.result === r} onClick={() => editGame((x) => (x.result = x.result === r ? "" : r))} />
                  ))}
                  <Button size="icon-sm" variant="ghost" title="Remove this map" onClick={() => remove(`Deleted ${g.map || `map ${g.order}`}`, (d) => deleteGame(d, g.id))}><Trash2 size={14} /></Button>
                </div>
              </div>

              {g.map && <div data-score><ScoreEntry g={g} scoring={scoring} hybrid={capFirst(mode)} points={mapDef?.points ?? []} edit={editScore} /></div>}

              <div className="grid grid-cols-2 gap-4">
                <Lineup side="ours" g={g} editGame={editGame} box={usBox} cover={themBox} />
                <Lineup side="theirs" g={g} editGame={editGame} box={themBox} cover={usBox} prev={games[tab - 1]} />
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
                <div className="flex shrink-0 items-center gap-1.5">
                  <BanSlot label="Us" hero={g.ourBan} onPick={(h) => editGame((x) => (x.ourBan = h))} />
                  <BanSlot label="Them" hero={g.theirBan} onPick={(h) => editGame((x) => (x.theirBan = h))} />
                </div>
                <div key={pasted} className={cx("w-[122px] shrink-0 rounded-md", pasted > 0 && "saved")} style={{ "--flash": "var(--match)" } as CSSProperties}>
                  <InputCopy value={g.replay} placeholder="Replay code" onChange={(v) => editGame((x) => (x.replay = v.toUpperCase().trim()))} inputClassName={g.replay ? "font-mono" : ""} title="Copy replay code" />
                </div>
                <ReviewFlag g={g} inline />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex h-[60px] shrink-0 items-center justify-between gap-3 border-t border-line px-4">
        <span className="flex items-center gap-2 text-[12px] text-sub">
          <Kbd>W</Kbd><Kbd>L</Kbd>{canDraw(scoring) && <Kbd>D</Kbd>} result · <Kbd>←</Kbd><Kbd>→</Kbd> maps
        </span>
        <div className="flex gap-2">
          <span className="relative">
            <Button onClick={() => (gaps.length ? setAsk(!ask) : finish())}>Finish series</Button>
            <Popover open={ask} onClose={() => setAsk(false)} className="right-0 bottom-10 w-[300px]">
              <div className="px-2 pt-1 pb-1.5 text-[12px] font-medium text-sub">Still missing</div>
              {gaps.map(({ i, x, need }) => (
                <button key={x.id} type="button" title="Go to this map" onClick={() => { setTab(i); setAsk(false); }} className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-muted">
                  <span className="shrink-0 font-medium">{i + 1} · {x.map ? shortMap(x.map, cfg.maps.find((m) => m.name === x.map)) : "No map"}</span>
                  <span className="min-w-0 flex-1 truncate text-right text-[12px] text-sub" title={need.join(", ")}>{need.join(", ")}</span>
                </button>
              ))}
              <Button size="sm" className="mt-2 w-full" onClick={finish}>Finish anyway</Button>
            </Popover>
          </span>
          <Button variant="primary" onClick={saveMap}>Save map <Kbd>Enter</Kbd></Button>
        </div>
      </div>
    </div>
  );
}

function MapTab({ g, i, active, flash, need, onClick }: { g: Game; i: number; active: boolean; flash: boolean; need: string[]; onClick: () => void }) {
  const def = useMapDef(g.map);
  const mode = useMode(def?.mode ?? "");
  const c = mode?.color ?? "#a1a1aa";
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ "--flash": g.result === "W" ? "var(--good)" : g.result === "L" ? "var(--bad)" : "var(--sub)" } as CSSProperties}
      className={cx("press relative flex h-[58px] flex-col justify-center gap-1 rounded-lg border p-1 text-left", resTile(g.result), active && SEL_TILE, flash && "saved")}
    >
      {need.length > 0 && <span title={`Missing: ${need.join(", ")}`} className="absolute right-1.5 bottom-[9px] h-2 w-2 rounded-full bg-mid" />}
      <span
        className="tinted flex h-[26px] w-full items-center justify-center truncate rounded-[5px] border px-1 text-[11px] font-semibold"
        style={{ "--c": c } as CSSProperties}
        title={g.map}
      >
        <span className="truncate">{g.map ? shortMap(g.map, def) : "Map"}</span>
      </span>
      <span className="truncate px-0.5 text-[11px] text-sub">{i + 1} · {active ? "Editing" : g.result || "–"}</span>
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
        "press h-[34px] min-w-[56px] rounded-md border px-3 text-[13px] font-semibold",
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

function WL({ value, onChange, fill, disabled }: { disabled?: boolean; value: "W" | "L" | ""; onChange: (v: "W" | "L" | "") => void; fill?: boolean }) {
  return (
    <div className={cx("flex gap-1", fill && "[&>button]:flex-1")}>
      {(["W", "L"] as const).map((r) => (
        <button
          key={r}
          type="button"
          disabled={disabled}
          onClick={() => onChange(value === r ? "" : r)}
          className={cx(
            "press h-[28px] min-w-[36px] rounded-md border text-[12px] font-semibold",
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

function ScoreEntry({ g, scoring, hybrid, points, edit }: { g: Game; scoring: Scoring; hybrid: boolean; points: string[]; edit: (fn: (g: Game) => void) => void }) {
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
    const need = scoring === "control" ? CONTROL_WIN : FLASH_WIN, sc = pointsScore(g);
    const over = sc.w >= need || sc.l >= need; // someone has won: the points left were not played
    if (!all.length) return <span className="text-[12px] text-faint">Add point names for this map in Settings → Maps & modes</span>;
    return (
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.max(all.length, 3)}, minmax(0, 1fr))` }}>
        {all.map((pt) => {
          const r = resultOf(pt);
          return (
            <div key={pt} className={cx("flex min-w-0 flex-col gap-1.5 rounded-lg border p-1.5", r ? "border-line" : "border-dashed border-line", !r && over && "pointer-events-none opacity-45")}>
              <span className={cx("truncate text-center text-[12px] font-medium", !r && "text-sub")} title={pt}>{pt}</span>
              <WL value={r} onChange={(v) => setPoint(pt, v)} fill disabled={!r && over} />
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
        {side("Us", g.pushUs, g.pushUsFull, (v) => edit((x) => (x.pushUs = v)), (b) => edit((x) => { x.pushUsFull = b; if (b) x.pushThemFull = false; }), CHIP_GOOD)}
        {side("Them", g.pushThem, g.pushThemFull, (v) => edit((x) => (x.pushThem = v)), (b) => edit((x) => { x.pushThemFull = b; if (b) x.pushUsFull = false; }), CHIP_BAD)}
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
              onClick={() => set((x) => { x.caps = x.caps === i + 1 ? i : i + 1; if (x.caps >= 3 || (hybrid && !x.caps)) x.meters = null; if (x.caps) x.pct = null; if (x.caps < 3) x.time = ""; })}
              className={cx("h-[28px] w-[36px] rounded-md border text-[12px] font-semibold", a.caps > i ? on : CHIP_OFF)}
            >
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2">
        {hybrid && !a.caps ? (
          <>
            {/* No payload before A on Hybrid: how much of A was captured decides it. */}
            <span className="w-[64px] shrink-0 text-[12px] text-sub">A taken</span>
            <Input type="number" min="0" max="99" step="1" value={a.pct ?? ""} placeholder="% of A" onChange={(e) => set((x) => { const n = numOrNull(e.target.value); x.pct = n === null ? null : Math.max(0, Math.min(99, Math.round(n))); x.meters = null; })} className="h-[30px]" />
          </>
        ) : (
          <>
            <span className="w-[64px] shrink-0 text-[12px] text-sub">Meters</span>
            <Input type="number" min="0" step="0.1" disabled={a.caps >= 3} value={a.meters ?? ""} placeholder={a.caps >= 3 ? "–" : a.caps ? `past ${"ABC"[a.caps - 1]}` : "from start"} onChange={(e) => set((x) => (x.meters = numOrNull(e.target.value)))} className="h-[30px]" />
          </>
        )}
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
        return needsOvertime(g) ? (
          <Button size="sm" className="self-start" title="Both teams finished: add the round played with the banked time"
            onClick={() => edit((x) => { x.ot = [...(x.ot ?? []), { us: blankAttack(), them: blankAttack() }]; })}>
            <Plus size={13} />Overtime round
          </Button>
        ) : null;
      })()}
      <div className="h-4 text-[12px] font-medium text-sub">
        {payloadScored(g) && <>{sum.pre}<span className="text-us">{sum.us}</span> vs <span className="text-them">{sum.them}</span></>}
        {payloadScored(g) && !sum.res && <span className="text-mid"> · {needsOvertime(g) ? "Both finished, so the extra round decides it" : "Same distance, so pick the result"}</span>}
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
      <Popover open={open} onClose={() => setOpen(false)} className={cx(PICKER_W, "top-10 left-0")}>
        <div className={cx("scroll-y flex flex-col gap-1", PICKER_H)}>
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

function Lineup({ side, g, editGame, box, cover, prev }: {
  /** The map before this one: its enemy starters can be copied over. */
  prev?: Game;
  side: "ours" | "theirs"; g: Game; editGame: (fn: (g: Game) => void) => void; box: RefObject<HTMLDivElement | null>; cover: RefObject<HTMLDivElement | null>;
}) {
  const { data } = useTeam();
  const [picker, setPicker] = useState<number | null>(null);
  const slots: Slot[] = g[side];
  const canCopy = !!prev && picker === null && slots.every((s) => !s.heroes.length) && prev.theirs.some((s) => s.heroes.length);
  const taken = slots.flatMap((s) => s.heroes);
  const setSlot = (i: number, fn: (s: Slot) => void) => editGame((x) => fn(x[side][i]));
  // Bring the other box fully into view before the picker opens over it, so it never moves after appearing.
  const openPicker = (i: number) => {
    if (picker === i) { setPicker(null); return; }
    cover.current?.scrollIntoView({ block: "nearest" });
    setPicker(i);
  };
  return (
    <div ref={box} className={cx("relative flex flex-col gap-1.5 rounded-lg border p-2", side === "ours" ? TINT.us : TINT.them)}>
      {canCopy && (
        <Button
          size="sm"
          title="Copy their 5 starting heroes from the map before"
          className="absolute top-1/2 right-2 z-[1] -translate-y-1/2"
          onClick={() => editGame((x) => prev!.theirs.forEach((p, i) => { if (x.theirs[i]) x.theirs[i].heroes = p.heroes.slice(0, 1); }))}
        >
          <CopyIcon size={13} />Same as map {prev!.order}
        </Button>
      )}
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
              {s.heroes.map((hero, k) => (
                <button key={hero} type="button" title={k === 0 ? `${hero} (start)` : `${hero} (swap)`} onClick={() => openPicker(i)} className={cx("block rounded-md", picker === i && "ring-2 ring-[color:var(--match)]")}>
                  <Portrait hero={hero} size={30} />
                </button>
              ))}
              {s.heroes.length < 3 && (
                <button
                  type="button"
                  aria-label="Add hero"
                  onClick={() => openPicker(i)}
                  className="flex h-[30px] w-[30px] items-center justify-center rounded-md border border-dashed border-line text-[16px] text-faint hover:bg-muted"
                >
                  +
                </button>
              )}
              {picker === i && (
                <LineupPicker
                  open
                  role={role}
                  title={side === "ours" ? s.player || ROLE_NAMES[role] : ROLE_NAMES[role]}
                  heroes={s.heroes}
                  exclude={taken.filter((h) => !s.heroes.includes(h))}
                  onChange={(hs) => setSlot(i, (x) => { x.heroes = hs; })}
                  onClose={() => setPicker(null)}
                  cover={cover}
                />
              )}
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
