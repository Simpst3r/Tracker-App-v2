import { Archive, CalendarRange, FolderOpen, Image as ImageIcon, Map as MapIcon, Palette, Plus, Settings2, SlidersHorizontal, Tag, Users, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { abbreviate, initials, MapBanner, ModeIcon, Portrait, RoleIcon } from "../components/art";
import { teamEvent } from "../components/Sidebar";
import { Button, Card, cx, Input, Label, PageHead, Seg, SEL_ROW, Select } from "../components/ui";
import * as be from "../lib/backend";
import { ROLE_NAMES, shortMap, TAG_SWATCHES, TEAM_SWATCHES } from "../lib/defaults";
import { pickImage } from "../lib/image";
import { useKeepScroll, usePageState } from "../lib/pageState";
import { noteRename } from "../lib/renames";
import { capFirst } from "../lib/score";
import { today } from "../lib/stats";
import { useSaveState, useStore } from "../lib/store";
import type { Config, Role, Scoring } from "../lib/types";
import { uid } from "../lib/workbook";

type Tab = "general" | "team" | "maps" | "heroes" | "tags" | "patches" | "legend" | "data";
const TABS: { id: Tab; label: string; icon: typeof Tag }[] = [
  { id: "general", label: "General", icon: Settings2 },
  { id: "team", label: "Team", icon: Users },
  { id: "maps", label: "Maps & modes", icon: MapIcon },
  { id: "heroes", label: "Heroes & roles", icon: ImageIcon },
  { id: "tags", label: "Event tags", icon: Tag },
  { id: "patches", label: "Patches", icon: CalendarRange },
  { id: "legend", label: "Legend & flags", icon: SlidersHorizontal },
  { id: "data", label: "Data & backups", icon: Archive },
];

export function SettingsPage() {
  const { data } = useStore();
  const [tab, setTab] = usePageState<Tab>("settings.tab", data ? "general" : "data");
  const scroll = useKeepScroll<HTMLDivElement>(`settings.${tab}`);
  return (
    <>
      <PageHead title="Settings" right={<span className="text-[12px] text-sub">Saved automatically</span>} />
      <div className="grid min-h-0 flex-1 grid-cols-[220px_minmax(0,1fr)] items-start gap-4">
        <Card className="flex flex-col gap-1 p-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              disabled={!data && id === "team"}
              className={cx("flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px]", tab === id ? "bg-muted font-semibold text-fg" : "text-sub hover:bg-muted hover:text-fg")}
            >
              <Icon size={16} />{label}
            </button>
          ))}
        </Card>
        <Card className="flex max-h-full min-h-0 flex-col overflow-hidden">
          <div ref={scroll} className="scroll-y min-h-0 py-5 pr-2.5 pl-5">
            {tab === "general" && <General />}
            {tab === "team" && <Team />}
            {tab === "maps" && <MapsModes />}
            {tab === "heroes" && <Heroes />}
            {tab === "tags" && <Tags />}
            {tab === "patches" && <Patches />}
            {tab === "legend" && <Legend />}
            {tab === "data" && <DataTab />}
          </div>
        </Card>
      </div>
    </>
  );
}

function Sect({ title, sub, right, children }: { title: string; sub?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      {/* Title pinned to the top so every section heading sits at the same height, subtitle or not. */}
      <div className="flex min-h-[40px] items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="m-0 text-[15px] leading-[22px] font-semibold">{title}</h2>
          {sub && <p className="m-0 mt-0.5 text-[12px] text-sub">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid min-h-[38px] grid-cols-[160px_minmax(0,1fr)] items-center gap-3">
      <span className="text-fg2">{label}</span>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

/** With `colors`, only those can be picked, and a click on the picked one clears it. */
function Swatches({ value, onChange, colors }: { value: string; onChange: (c: string) => void; colors?: string[] }) {
  return (
    <div className="flex items-center gap-2">
      {(colors ?? [...new Set([...TAG_SWATCHES, value])]).map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Color ${c}`}
          onClick={() => onChange(colors && c === value ? "" : c)}
          className="h-5 w-5 rounded-full"
          style={{ background: c, boxShadow: c === value ? `0 0 0 2px var(--card), 0 0 0 4px ${c}` : undefined }}
        />
      ))}
      {!colors && <label className="relative flex h-6 items-center rounded-md border border-line px-1.5 text-[11px] text-sub hover:bg-muted" title="Custom color">
        <Palette size={13} />
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>}
    </div>
  );
}

/* ---------------- General ---------------- */

function General() {
  const { cfg, setCfg, data, update } = useStore();
  return (
    <div className="flex flex-col gap-6">
      <Sect title="General">
        <Row label="Theme">
          <Seg
            value={cfg.theme}
            onChange={(v) => setCfg((c) => ({ ...c, theme: v }))}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "Match Windows" }]}
          />
        </Row>
        {data && (
          <Row label="Team name">
            <Input value={data.teamName} onChange={(e) => update((d) => (d.teamName = e.target.value))} className="w-[280px]" />
            <Input aria-label="Team name, short" value={data.shortName ?? ""} maxLength={7} placeholder={abbreviate(data.teamName)} title="Shown on the collapsed sidebar. Empty = made from the name." onChange={(e) => update((d) => (d.shortName = e.target.value))} className="w-[84px]" />
          </Row>
        )}
        {data && (
          <Row label="League or event">
            <Input value={data.event ?? ""} placeholder={teamEvent({ ...data, event: "" }) || "e.g. Faceit League Season 6"} title="Empty = tournament of your newest match" onChange={(e) => update((d) => (d.event = e.target.value))} className="w-[280px]" />
            <Input aria-label="League or event, short" value={data.shortEvent ?? ""} maxLength={7} placeholder={abbreviate(teamEvent(data)) || "Short"} title="Shown on the collapsed sidebar. Empty = made from the name." onChange={(e) => update((d) => (d.shortEvent = e.target.value))} className="w-[84px]" />
            <span className="text-[12px] text-sub">Short versions show on the collapsed sidebar</span>
          </Row>
        )}
        {data && (
          <Row label="Team color">
            <Swatches value={data.color ?? ""} colors={TEAM_SWATCHES} onChange={(c) => update((d) => (d.color = c))} />
            <span className="text-[12px] text-sub">Badge and Dashboard button. Click again to clear</span>
          </Row>
        )}
        <Row label="Sidebar">
          <Seg
            value={cfg.sidebarOpen ? "open" : "closed"}
            onChange={(v) => setCfg((c) => ({ ...c, sidebarOpen: v === "open" }))}
            options={[{ value: "closed", label: "Collapsed" }, { value: "open", label: "Expanded" }]}
          />
        </Row>
        <Row label="Map art on tiles">
          <Seg
            value={cfg.mapArtTiles ? "on" : "off"}
            onChange={(v) => setCfg((c) => ({ ...c, mapArtTiles: v === "on" }))}
            options={[{ value: "off", label: "Off" }, { value: "on", label: "On" }]}
          />
        </Row>
        <Row label="Win % on player tabs">
          <Seg
            value={cfg.playerPct ? "on" : "off"}
            onChange={(v) => setCfg((c) => ({ ...c, playerPct: v === "on" }))}
            options={[{ value: "off", label: "Off" }, { value: "on", label: "On" }]}
          />
        </Row>
      </Sect>
      <Sect title="Shortcuts">
        <div className="grid grid-cols-[160px_minmax(0,1fr)] gap-y-2 text-fg2">
          <span>Ctrl + N</span><span className="text-sub">New scrim</span>
          <span>Ctrl + M</span><span className="text-sub">New match</span>
          <span>Ctrl + K</span><span className="text-sub">Search maps, heroes, players, teams, comps and replay codes</span>
          <span>Ctrl + 1–8</span><span className="text-sub">Go to a page (sidebar order)</span>
          <span>W / L / D</span><span className="text-sub">Set map result</span>
          <span>Enter</span><span className="text-sub">Save map, go to next</span>
          <span>← / →</span><span className="text-sub">Switch map in the series</span>
          <span>↑ / ↓</span><span className="text-sub">Move through a list</span>
          <span>Esc</span><span className="text-sub">Close the panel, or leave the editor</span>
          <span>Ctrl + Z</span><span className="text-sub">Undo a delete while its message shows</span>
          <span>Type + Enter</span><span className="text-sub">Pick the first hero or map in a picker</span>
        </div>
      </Sect>
    </div>
  );
}

/* ---------------- Team roster ---------------- */

function Team() {
  const { data, update } = useStore();
  if (!data) return null;
  return (
    <Sect
      title="Players"
      sub="Inactive players stay in old stats but leave pickers and the player row."
      right={<Button size="sm" onClick={() => update((d) => d.players.push({ id: uid(), name: "", role: "D", active: true }))}><Plus size={14} />Add player</Button>}
    >
      <div className="grid grid-cols-[16px_minmax(0,240px)_130px_80px_28px] items-center gap-x-3 gap-y-2">
        <span /><Label>Name</Label><Label>Role</Label><Label>Active</Label><span />
        {data.players.map((p, i) => (
          <PlayerRow key={p.id} i={i} />
        ))}
      </div>
    </Sect>
  );
}

function PlayerRow({ i }: { i: number }) {
  const { data, update, remove } = useStore();
  const p = data!.players[i];
  const [name, setName] = useState(p.name);
  useEffect(() => setName(p.name), [p.name]);
  const rename = () => {
    const old = p.name, next = name.trim();
    // Two players with one name would merge their stats for good.
    if (!next || next === old || data!.players.some((x, k) => k !== i && x.name.toLowerCase() === next.toLowerCase())) { setName(old); return; }
    update((d) => {
      d.players[i].name = next;
      if (!old) return; // a new player: empty lineup spots are not theirs
      for (const g of d.games) for (const s of g.ours) if (s.player === old) s.player = next;
      for (const r of d.reviews) { if (r.forWho === old) r.forWho = next; if (r.requestedBy === old) r.requestedBy = next; }
    });
  };
  return (
    <>
      <RoleIcon role={p.role} />
      <Input value={name} placeholder="Name" onChange={(e) => setName(e.target.value)} onBlur={rename} onKeyDown={(e) => e.key === "Enter" && rename()} />
      <Select value={p.role} onChange={(e) => update((d) => (d.players[i].role = e.target.value as Role))}>
        <option value="T">Tank</option><option value="D">Damage</option><option value="S">Support</option>
      </Select>
      <input type="checkbox" checked={p.active} onChange={(e) => update((d) => (d.players[i].active = e.target.checked))} className="h-4 w-4" />
      <Button size="icon-sm" variant="ghost" aria-label="Remove player" title="Remove (old maps keep the name)" onClick={() => remove(`Removed ${p.name || "player"}`, (d) => { d.players.splice(i, 1); })}><X size={14} /></Button>
    </>
  );
}

/* ---------------- Maps & modes ---------------- */

const SCORING_LABEL: Record<Scoring | "hybrid", string> = {
  control: "Named points (Control)", flashpoint: "Named points (Flashpoint)", payload: "A/B/C + meters (Escort)", hybrid: "Point A, then meters (Hybrid)", push: "Meters each side (Push)",
};

function MapsModes() {
  const { cfg, setCfg, removeCfg, data, update } = useStore();
  const [mode, setMode] = useState(cfg.modes[0]?.name ?? "");
  const m = cfg.modes.find((x) => x.name === mode) ?? cfg.modes[0];
  const setM = (fn: (x: Config["modes"][number]) => void) => setCfg((c) => ({ ...c, modes: c.modes.map((x) => (x.name === m.name ? (() => { const y = { ...x }; fn(y); return y; })() : x)) }));
  const maps = cfg.maps.filter((x) => x.mode === m?.name);
  const named = m && (m.scoring === "control" || m.scoring === "flashpoint");
  const setMap = (name: string, fn: (x: Config["maps"][number]) => void) =>
    setCfg((c) => ({ ...c, maps: c.maps.map((x) => (x.name === name ? (() => { const y = { ...x, points: [...x.points] }; fn(y); return y; })() : x)) }));
  const [modeName, setModeName] = useState(m?.name ?? "");
  useEffect(() => setModeName(m?.name ?? ""), [m?.name]);

  const renameMode = () => {
    const old = m.name, next = modeName.trim();
    if (!next || next === old || cfg.modes.some((x) => x.name === next)) { setModeName(old); return; }
    setCfg((c) => ({ ...c, modes: c.modes.map((x) => (x.name === old ? { ...x, name: next, capFirst: capFirst(x) } : x)), maps: c.maps.map((x) => (x.mode === old ? { ...x, mode: next } : x)) }));
    setMode(next);
  };
  const renameMap = (old: string, next: string) => {
    next = next.trim();
    if (!next || next === old || cfg.maps.some((x) => x.name === next)) return false;
    setMap(old, (x) => (x.name = next));
    setCfg((c) => noteRename(c, "maps", old, next));
    if (data) update((d) => { for (const g of d.games) if (g.map === old) g.map = next; });
    return true;
  };

  if (!m) return null;
  return (
    <Sect title="Maps & modes" sub="Point names show in entry and the map panel.">
      <div className="grid grid-cols-[180px_minmax(0,1fr)] items-start gap-4">
        <div className="flex flex-col gap-2">
          {cfg.modes.map((x) => (
            <button
              key={x.name}
              type="button"
              onClick={() => setMode(x.name)}
              className={cx("flex h-10 items-center gap-2.5 rounded-lg border px-2.5 text-left", x.name === m.name ? SEL_ROW : "border-line bg-card hover:bg-muted")}
            >
              <ModeIcon mode={x.name} size={22} solid />
              <span className="flex-1 truncate">{x.name}</span>
              <span className="text-[12px] text-sub">{cfg.maps.filter((y) => y.mode === x.name).length}</span>
            </button>
          ))}
          <Button
            onClick={() => {
              let n = "New mode";
              for (let i = 2; cfg.modes.some((x) => x.name === n); i++) n = `New mode ${i}`;
              setCfg((c) => ({ ...c, modes: [...c.modes, { name: n, color: "#3f3f46", scoring: "control" }] }));
              setMode(n);
            }}
          >
            <Plus size={14} />Add mode
          </Button>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-1 rounded-lg border border-line p-3">
            <Row label="Name"><Input value={modeName} onChange={(e) => setModeName(e.target.value)} onBlur={renameMode} onKeyDown={(e) => e.key === "Enter" && renameMode()} className="w-[220px]" /></Row>
            <Row label="Color"><Swatches value={m.color} onChange={(c) => setM((x) => (x.color = c))} /></Row>
            <Row label="Icon">
              <ModeIcon mode={m.name} size={28} />
              <Button size="sm" onClick={async () => { const img = await pickImage({ w: 64, h: 64, fit: "contain" }); if (img) setM((x) => (x.icon = img)); }}>Change</Button>
              {m.icon && <Button size="sm" variant="ghost" onClick={() => setM((x) => (x.icon = undefined))}>Reset</Button>}
            </Row>
            <Row label="Scoring">
              <Select value={capFirst(m) ? "hybrid" : m.scoring} onChange={(e) => setM((x) => { const v = e.target.value; x.scoring = v === "hybrid" ? "payload" : (v as Scoring); x.capFirst = v === "hybrid"; })} className="w-[260px]">
                {Object.entries(SCORING_LABEL).map(([s, label]) => <option key={s} value={s}>{label}</option>)}
              </Select>
            </Row>
            {maps.length === 0 && (
              <Row label="">
                <Button size="sm" variant="ghost" onClick={() => { removeCfg(`Removed ${m.name}`, (c) => ({ ...c, modes: c.modes.filter((x) => x.name !== m.name) })); setMode(cfg.modes[0]?.name ?? ""); }}>Remove mode</Button>
              </Row>
            )}
          </div>
          <div className="grid grid-cols-[72px_170px_96px_minmax(0,1fr)_56px_28px] items-center gap-x-3 gap-y-2">
            <Label>Art</Label><Label>Map</Label><Label>Short name</Label><Label>{named ? "Point names" : "Points"}</Label><Label>Map pool</Label><span />
            {maps.map((x) => (
              <MapRow key={x.name} name={x.name} named={!!named} scoring={m.scoring} rename={renameMap} setMap={setMap} />
            ))}
          </div>
          <div>
            <Button
              size="sm"
              onClick={() => {
                let n = "New map";
                for (let i = 2; cfg.maps.some((x) => x.name === n); i++) n = `New map ${i}`;
                setCfg((c) => ({ ...c, maps: [...c.maps, { name: n, mode: m.name, points: named ? ["", "", ""] : [], inPool: true }] }));
              }}
            >
              <Plus size={14} />Add map
            </Button>
          </div>
        </div>
      </div>
    </Sect>
  );
}

function MapRow({ name, named, scoring, rename, setMap }: {
  name: string; named: boolean; scoring: Scoring; rename: (o: string, n: string) => boolean; setMap: (name: string, fn: (x: Config["maps"][number]) => void) => void;
}) {
  const { cfg, removeCfg, data } = useStore();
  const x = cfg.maps.find((y) => y.name === name)!;
  const [val, setVal] = useState(name);
  const used = data?.games.some((g) => g.map === name);
  const commit = () => { if (!rename(name, val)) setVal(name); };
  return (
    <>
      <button
        type="button"
        title="Change loading screen art"
        onClick={async () => { const img = await pickImage({ w: 960, h: 400, fit: "cover", type: "image/jpeg" }); if (img) setMap(name, (y) => (y.art = img)); }}
        onContextMenu={(e) => { e.preventDefault(); setMap(name, (y) => (y.art = undefined)); }}
        className="overflow-hidden rounded-md"
      >
        <MapBanner map={name} className="flex h-8 w-16 items-center justify-center text-[10px] font-semibold text-white">{x.art ? "" : initials(name)}</MapBanner>
      </button>
      <Input value={val} onChange={(e) => setVal(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} />
      <Input value={x.short ?? ""} placeholder={shortMap(name)} maxLength={12} onChange={(e) => setMap(name, (y) => (y.short = e.target.value.trim() ? e.target.value : undefined))} className="px-2" />
      <div className="flex min-w-0 items-center gap-1.5">
        {named ? (
          <>
            {x.points.map((p, i) => (
              <Input key={i} value={p} placeholder={`Point ${i + 1}`} onChange={(e) => setMap(name, (y) => (y.points[i] = e.target.value))} className="w-0 flex-1 px-2" />
            ))}
            {x.points.length < (scoring === "flashpoint" ? 5 : 3) && (
              <Button size="icon-sm" variant="ghost" aria-label="Add point" onClick={() => setMap(name, (y) => y.points.push(""))}><Plus size={13} /></Button>
            )}
          </>
        ) : <span className="text-[12px] text-faint">{scoring === "push" ? "No points: scored in meters" : "A, B, C (fixed)"}</span>}
      </div>
      <input type="checkbox" checked={x.inPool} onChange={(e) => setMap(name, (y) => (y.inPool = e.target.checked))} className="h-4 w-4 justify-self-center" />
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Remove map"
        title={used ? "Played by this team: take it out of the pool instead" : "Remove map"}
        disabled={used}
        onClick={() => removeCfg(`Removed ${name}`, (c) => ({ ...c, maps: c.maps.filter((y) => y.name !== name) }))}
      >
        <X size={14} />
      </Button>
    </>
  );
}

/* ---------------- Heroes ---------------- */

function Heroes() {
  const { cfg, setCfg } = useStore();
  return (
    <div className="flex flex-col gap-6">
      <Sect title="Role icons">
        <div className="flex gap-3">
          {(["T", "D", "S"] as Role[]).map((r) => (
            <div key={r} className="flex h-11 items-center gap-2.5 rounded-lg border border-line px-3">
              <RoleIcon role={r} size={20} />
              <span className="w-16">{ROLE_NAMES[r]}</span>
              <Button size="sm" onClick={async () => { const img = await pickImage({ w: 64, h: 64, fit: "contain" }); if (img) setCfg((c) => ({ ...c, roleIcons: { ...c.roleIcons, [r]: img } })); }}>Change</Button>
              {cfg.roleIcons[r] && <Button size="sm" variant="ghost" onClick={() => setCfg((c) => { const ri = { ...c.roleIcons }; delete ri[r]; return { ...c, roleIcons: ri }; })}>Reset</Button>}
            </div>
          ))}
        </div>
      </Sect>
      {(["T", "D", "S"] as Role[]).map((r) => (
        <Sect
          key={r}
          title={ROLE_NAMES[r]}
          sub="Click a portrait to change it."
          right={<Button size="sm" onClick={() => {
            let n = "New hero";
            for (let i = 2; cfg.heroes.some((h) => h.name === n); i++) n = `New hero ${i}`;
            setCfg((c) => ({ ...c, heroes: [...c.heroes, { name: n, role: r }] }));
          }}><Plus size={14} />Add hero</Button>}
        >
          <div className="grid grid-cols-3 gap-x-4 gap-y-2">
            {cfg.heroes.filter((h) => h.role === r).map((h) => <HeroRow key={h.name} name={h.name} />)}
          </div>
        </Sect>
      ))}
    </div>
  );
}

function HeroRow({ name }: { name: string }) {
  const { cfg, setCfg, removeCfg, data, update } = useStore();
  const h = cfg.heroes.find((x) => x.name === name)!;
  const [val, setVal] = useState(name);
  const setH = (fn: (x: typeof h) => void) => setCfg((c) => ({ ...c, heroes: c.heroes.map((x) => (x.name === name ? (() => { const y = { ...x }; fn(y); return y; })() : x)) }));
  const commit = () => {
    const next = val.trim();
    if (!next || next === name || cfg.heroes.some((x) => x.name === next)) { setVal(name); return; }
    setCfg((c) => noteRename({ ...c, heroes: c.heroes.map((x) => (x.name === name ? { ...x, name: next } : x)) }, "heroes", name, next));
    if (data) update((d) => {
      const fix = (x: string) => (x === name ? next : x);
      for (const g of d.games) {
        g.ourBan = fix(g.ourBan); g.theirBan = fix(g.theirBan);
        for (const s of [...g.ours, ...g.theirs]) s.heroes = s.heroes.map(fix);
      }
      for (const c of d.comps) { c.heroes = c.heroes.map(fix); c.swaps = (c.swaps ?? []).map((l) => l.map(fix)); }
    });
  };
  return (
    <div className="flex h-10 items-center gap-2">
      <button
        type="button"
        title="Change portrait (right-click to reset)"
        onClick={async () => { const img = await pickImage({ w: 96, h: 96, fit: "cover" }); if (img) setH((x) => (x.portrait = img)); }}
        onContextMenu={(e) => { e.preventDefault(); setH((x) => (x.portrait = undefined)); }}
      >
        <Portrait hero={name} size={32} />
      </button>
      <Input value={val} onChange={(e) => setVal(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} className="h-[30px]" />
      <Select value={h.role} onChange={(e) => setH((x) => (x.role = e.target.value as Role))} className="h-[30px] w-[104px] shrink-0">
        <option value="T">Tank</option><option value="D">Damage</option><option value="S">Support</option>
      </Select>
      <Button size="icon-sm" variant="ghost" aria-label="Remove hero" onClick={() => removeCfg(`Removed ${name}`, (c) => ({ ...c, heroes: c.heroes.filter((x) => x.name !== name) }))}><X size={14} /></Button>
    </div>
  );
}

/* ---------------- Tags ---------------- */

function Tags() {
  const { cfg, setCfg, removeCfg, data, update } = useStore();
  const setTag = (i: number, patch: Partial<Config["tags"][number]>) => setCfg((c) => ({ ...c, tags: c.tags.map((t, k) => (k === i ? { ...t, ...patch } : t)) }));
  return (
    <Sect
      title="Event tags"
      sub="Colors for Scrim and each tournament. Tournaments show in the Matches dropdown."
      right={<Button size="sm" onClick={() => {
        let n = cfg.tags.length;
        while (cfg.tags.some((t) => t.name === `Tournament ${n}`)) n++;
        setCfg((c) => ({ ...c, tags: [...c.tags, { name: `Tournament ${n}`, color: TAG_SWATCHES[c.tags.length % TAG_SWATCHES.length] }] }));
      }}><Plus size={14} />Add tournament</Button>}
    >
      <div className="flex flex-col gap-2">
        {cfg.tags.map((t, i) => (
          <div key={i} className="flex h-11 items-center gap-4 rounded-lg border border-line px-3">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: t.color }} />
            {t.name === "Scrim"
              ? <span className="w-[220px] px-2.5 font-medium">Scrim</span>
              : <TagName name={t.name} onRename={(next) => {
                if (cfg.tags.some((x) => x.name.toLowerCase() === next.toLowerCase() && x !== t)) return false;
                setTag(i, { name: next });
                setCfg((c) => noteRename(c, "tags", t.name, next));
                if (data) update((d) => { for (const s of d.series) if (s.tournament === t.name) s.tournament = next; });
                return true;
              }} />}
            <Swatches value={t.color} onChange={(c) => setTag(i, { color: c })} />
            {t.name !== "Scrim" && (
              <Button size="icon-sm" variant="ghost" className="ml-auto" aria-label="Remove" onClick={() => removeCfg(`Removed ${t.name}`, (c) => ({ ...c, tags: c.tags.filter((_, k) => k !== i) }))}><X size={14} /></Button>
            )}
          </div>
        ))}
      </div>
    </Sect>
  );
}

function TagName({ name, onRename }: { name: string; onRename: (n: string) => boolean }) {
  const [v, setV] = useState(name);
  const commit = () => { const n = v.trim(); if (!n || n === name || !onRename(n)) setV(name); };
  return <Input value={v} onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} className="h-[30px] w-[220px]" />;
}

/* ---------------- Patches ---------------- */

function Patches() {
  const { cfg, setCfg, removeCfg } = useStore();
  const list = [...cfg.patches].map((p, i) => ({ ...p, i })).sort((a, b) => b.date.localeCompare(a.date));
  const set = (i: number, patch: Partial<Config["patches"][number]>) => setCfg((c) => ({ ...c, patches: c.patches.map((p, k) => (k === i ? { ...p, ...patch } : p)) }));
  return (
    <Sect
      title="Patches"
      sub="Shown as markers on the weekly trend. Also used by the Since last patch filter."
      right={<Button size="sm" onClick={() => setCfg((c) => ({ ...c, patches: [...c.patches, { date: today(), label: "Patch" }] }))}><Plus size={14} />Add patch</Button>}
    >
      <div className="grid grid-cols-[160px_minmax(0,320px)_28px] items-center gap-x-3 gap-y-2">
        <Label>Date</Label><Label>Label</Label><span />
        {list.map((p) => (
          <PatchRow key={p.i} date={p.date} label={p.label} onDate={(d) => set(p.i, { date: d })} onLabel={(l) => set(p.i, { label: l })} onRemove={() => removeCfg(`Removed ${p.label || "patch"}`, (c) => ({ ...c, patches: c.patches.filter((_, k) => k !== p.i) }))} />
        ))}
      </div>
      {!list.length && <span className="text-[13px] text-faint">No patches yet</span>}
    </Sect>
  );
}

function PatchRow({ date, label, onDate, onLabel, onRemove }: { date: string; label: string; onDate: (d: string) => void; onLabel: (l: string) => void; onRemove: () => void }) {
  return (
    <>
      <Input type="date" value={date} onChange={(e) => e.target.value && onDate(e.target.value)} />
      <Input value={label} onChange={(e) => onLabel(e.target.value)} />
      <Button size="icon-sm" variant="ghost" aria-label="Remove patch" onClick={onRemove}><X size={14} /></Button>
    </>
  );
}

/* ---------------- Legend & flags ---------------- */

/** Applies on Enter or when the box loses focus: a half-typed number is never pushed to a limit. */
function Num({ value, onChange, min = 0, max = 100 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const commit = () => {
    const n = v.trim() === "" ? NaN : Math.max(min, Math.min(max, Math.round(Number(v))));
    setV(String(value));
    if (Number.isFinite(n) && n !== value) onChange(n);
  };
  return (
    <Input
      type="number"
      value={v}
      min={min}
      max={max}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") commit(); }}
      className="h-[30px] w-[64px] text-right"
    />
  );
}

function Legend() {
  const { cfg, setCfg } = useStore();
  const L = cfg.legend, W = cfg.worth;
  const setL = (p: Partial<Config["legend"]>) => setCfg((c) => ({ ...c, legend: { ...c.legend, ...p } }));
  const setW = <K extends keyof Config["worth"]>(k: K, p: Partial<Config["worth"][K]>) => setCfg((c) => ({ ...c, worth: { ...c.worth, [k]: { ...c.worth[k], ...p } } }));
  return (
    <div className="flex flex-col gap-6">
      <Sect title="Win % colors" sub="Used on every tile, number and the filter bar legend.">
        <Row label="Green at or above"><Num value={L.green} onChange={(n) => setL({ green: Math.max(n, L.yellow + 1) })} /><span className="text-sub">%</span></Row>
        <Row label="Yellow at or above"><Num value={L.yellow} onChange={(n) => setL({ yellow: Math.min(n, L.green - 1) })} /><span className="text-sub">%, red below</span></Row>
        <Row label="Faded under"><Num value={L.minGames} min={1} max={50} onChange={(n) => setL({ minGames: n })} /><span className="text-sub">played</span></Row>
      </Sect>
      <Sect title="Worth a look" sub="A rule that hits shows its reason in red on the map tile, with details in the map panel.">
        <div className="flex max-w-[820px] flex-col">
          <div className="grid h-8 grid-cols-[24px_minmax(0,1fr)_150px_150px] items-center gap-x-4 border-b border-line text-[12px] text-sub">
            <span />
            <span>Rule</span>
            <span>Limit</span>
            <span>Needs</span>
          </div>
          <WorthRow on={W.lowPct.on} onToggle={(b) => setW("lowPct", { on: b })} name="Low win %" help="Win % on this map is at or under the limit."
            a={<><Num value={W.lowPct.pct} onChange={(n) => setW("lowPct", { pct: n })} /><span>% or less</span></>}
            b={<><Num value={W.lowPct.min} min={1} onChange={(n) => setW("lowPct", { min: n })} /><span>+ played</span></>} />
          <WorthRow on={W.streak.on} onToggle={(b) => setW("streak", { on: b })} name="Losing streak" help="Lost this many maps in a row here."
            a={<><Num value={W.streak.n} min={2} max={10} onChange={(n) => setW("streak", { n })} /><span>in a row</span></>}
            b={null} />
          <WorthRow on={W.dropping.on} onToggle={(b) => setW("dropping", { on: b })} name="Dropping" help="Recent win % fell versus every game before the window."
            a={<><Num value={W.dropping.drop} onChange={(n) => setW("dropping", { drop: n })} /><span>points down</span></>}
            b={<><Num value={W.dropping.days} min={7} max={120} onChange={(n) => setW("dropping", { days: n })} /><span>day window</span></>} />
          <WorthRow on={W.problemHero.on} onToggle={(b) => setW("problemHero", { on: b })} name="Problem hero" help="Win % against one enemy hero on this map is at or under the limit."
            a={<><Num value={W.problemHero.pct} onChange={(n) => setW("problemHero", { pct: n })} /><span>% or less</span></>}
            b={<><Num value={W.problemHero.min} min={1} onChange={(n) => setW("problemHero", { min: n })} /><span>+ maps</span></>} />
        </div>
      </Sect>
    </div>
  );
}

function WorthRow({ on, onToggle, name, help, a, b }: { on: boolean; onToggle: (b: boolean) => void; name: string; help: string; a: React.ReactNode; b: React.ReactNode }) {
  return (
    <div className="grid h-[54px] grid-cols-[24px_minmax(0,1fr)_150px_150px] items-center gap-x-4 border-b border-line-soft">
      <input type="checkbox" aria-label={name} checked={on} onChange={(e) => onToggle(e.target.checked)} className="h-4 w-4" />
      <span className={cx("flex min-w-0 flex-col", !on && "opacity-50")}>
        <span className="font-medium">{name}</span>
        <span className="truncate text-[12px] text-sub" title={help}>{help}</span>
      </span>
      <span className={cx("flex items-center gap-2 text-[12px] text-sub", !on && "opacity-50")}>{a}</span>
      <span className={cx("flex items-center gap-2 text-[12px] text-sub", !on && "opacity-50")}>{b ?? <span className="text-faint">–</span>}</span>
    </div>
  );
}

/* ---------------- Data & backups ---------------- */

function DataTab() {
  const { cfg, setCfg, file, data, createProfile, removeProfile, reloadProfile, flush } = useStore();
  const save = useSaveState();
  const [dir, setDir] = useState("");
  const [backups, setBackups] = useState<be.BackupInfo[]>([]);
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  /** A file that is open in Excel, for example, says so here instead of doing nothing. */
  const attempt = async (fn: () => Promise<void>) => { try { await fn(); } catch (e) { setMsg(String(e)); } };
  const refresh = async () => { if (file) setBackups(await be.listBackups(file)); };
  useEffect(() => { void be.dataDir().then(setDir); }, []);
  useEffect(() => { void refresh(); }, [file, save.backupAt]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-6">
      <Sect title="Team file" sub="Each team is one Excel file. Open it in Excel any time; close it before entering data here.">
        <Row label="Data folder">
          <span className="truncate font-mono text-[12px] text-fg2">{dir}</span>
          {be.isDesktop && <Button size="sm" onClick={() => void be.openFolder("data")}><FolderOpen size={14} />Open</Button>}
        </Row>
        <Row label="This team"><span className="truncate font-mono text-[12px] text-fg2">{file ?? "–"}</span></Row>
        <Row label="">
          <Button size="sm" onClick={() => void createProfile("Sample Team", true)}>New sample team</Button>
          {file && (confirm === "remove"
            ? <><Button size="sm" variant="danger" onClick={() => { void attempt(() => removeProfile(file)); setConfirm(null); }}>Move {data?.teamName} to backups</Button><Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Keep</Button></>
            : <Button size="sm" variant="ghost" onClick={() => setConfirm("remove")}>Remove this team</Button>)}
        </Row>
      </Sect>
      <Sect
        title="Backups"
        sub="A dated copy is made before the first save of each day."
        right={file && (
          <div className="flex gap-2">
            {be.isDesktop && <Button size="sm" onClick={() => void be.openFolder("backups")}><FolderOpen size={14} />Open</Button>}
            <Button size="sm" onClick={() => attempt(async () => { await flush(); const n = await be.backupNow(file, cfg.backupsKept); setMsg(n ? `Saved ${n}` : "Backups need the desktop app"); void refresh(); })}>Back up now</Button>
          </div>
        )}
      >
        <Row label="Keep">
          <Num value={cfg.backupsKept} min={1} max={365} onChange={(n) => setCfg((c) => ({ ...c, backupsKept: n }))} />
          <span className="text-sub">newest backups per team</span>
        </Row>
        {msg && <span className="text-[12px] text-sub">{msg}</span>}
        <div className="flex flex-col">
          {backups.map((b) => (
            <div key={b.file} className="flex h-10 items-center gap-3 border-b border-line-soft">
              <span className="flex-1 truncate">{b.name}</span>
              <span className="w-[70px] text-right text-[12px] text-sub">{Math.max(1, Math.round(b.bytes / 1024))} KB</span>
              {confirm === b.file ? (
                <>
                  <Button size="sm" variant="danger" onClick={() => attempt(async () => { if (!(await flush())) return; await be.restoreBackup(file!, b.file); await reloadProfile(); setConfirm(null); setMsg(`Restored ${b.name}. The version before it was backed up first.`); })}>Restore</Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
                </>
              ) : <Button size="sm" variant="ghost" onClick={() => setConfirm(b.file)}>Restore…</Button>}
            </div>
          ))}
          {!backups.length && <span className="text-[13px] text-faint">{be.isDesktop ? "No backups yet" : "Backups are made by the desktop app"}</span>}
        </div>
      </Sect>
      <p className="m-0 text-[12px] text-faint">Last saved {save.at ? new Date(save.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "–"}</p>
    </div>
  );
}
