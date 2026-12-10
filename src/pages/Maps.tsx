import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MapBanner, ModeIcon, Portrait, RoleIcon } from "../components/art";
import { FilterBar } from "../components/FilterBar";
import { fmtDate } from "../components/pickers";
import { Card, cx, Empty, PageHead, Pct, RecText, Select, toneText, toneTile, useTone } from "../components/ui";
import {
  applyFilter, byPct, enemyHeroes, fmtRec, groupRec, lineupKey, objectives, ourStart, pct, record, views, weekStart, weeklyTrend, worthFlags,
  type Rec, type View,
} from "../lib/stats";
import { useTeam } from "../lib/store";

export function MapsPage() {
  const { data, cfg, filter } = useTeam();
  const all = useMemo(() => views(data, cfg), [data, cfg]);
  const vs = useMemo(() => applyFilter(all, filter, cfg), [all, filter, cfg]);
  const [sel, setSel] = useState<string | null>(null);

  const byMap = useMemo(() => {
    const m = new Map<string, View[]>();
    for (const v of vs) { if (!m.has(v.g.map)) m.set(v.g.map, []); m.get(v.g.map)!.push(v); }
    return m;
  }, [vs]);

  const columns = cfg.modes.map((mode) => {
    const maps = cfg.maps.filter((m) => m.mode === mode.name && (m.inPool || byMap.has(m.name)));
    const tiles = maps.map((m) => {
      const list = byMap.get(m.name) ?? [];
      return { name: m.name, rec: record(list), flags: worthFlags(list, cfg.worth) };
    }).sort(byPct);
    return { mode, rec: record(vs.filter((v) => v.mode === mode.name)), tiles };
  });
  const overall = record(vs);
  const scrims = record(vs.filter((v) => v.s.type === "Scrim"));
  const matches = record(vs.filter((v) => v.s.type === "Match"));

  return (
    <>
      <PageHead title="Maps & Modes" />
      <FilterBar showWorth />
      <div className="scroll-y -mr-3 min-h-0 flex-1 pr-3">
        <div className="flex flex-col gap-4 pb-2">
          <Trend all={applyFilter(all, { ...filter, type: "all", tournament: "" }, cfg)} />
          <div className={cx("grid items-start gap-4", sel ? "grid-cols-[minmax(0,1fr)_400px]" : "grid-cols-1")}>
            <Card>
              <div className="flex h-[52px] items-center gap-6 border-b border-line px-4 text-[13px]">
                <span className="flex items-center gap-2"><span className="font-semibold">Overall</span><Pct rec={overall} /><RecText rec={overall} /></span>
                <span className="flex items-center gap-2 text-sub">Scrims <Pct rec={scrims} /><RecText rec={scrims} /></span>
                <span className="flex items-center gap-2 text-sub">Matches <Pct rec={matches} /><RecText rec={matches} /></span>
              </div>
              <div className="grid gap-3 p-4" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
                {columns.map((c) => (
                  <div key={c.mode.name} className="flex min-w-0 flex-col gap-2">
                    <div className="flex h-[46px] items-center gap-2 border-b border-line pb-2">
                      <ModeIcon mode={c.mode.name} size={24} />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold">{c.mode.name}</span>
                        <RecText rec={c.rec} className="text-[11px]" />
                      </div>
                      <Pct rec={c.rec} className="text-[15px]" />
                    </div>
                    {c.tiles.map((t) => <Tile key={t.name} name={t.name} rec={t.rec} flagged={t.flags.length > 0} active={sel === t.name} onClick={() => setSel(sel === t.name ? null : t.name)} />)}
                  </div>
                ))}
              </div>
            </Card>
            {sel && <MapPanel map={sel} vs={byMap.get(sel) ?? []} onClose={() => setSel(null)} />}
          </div>
        </div>
      </div>
    </>
  );
}

function Tile({ name, rec, flagged, active, onClick }: { name: string; rec: Rec; flagged: boolean; active: boolean; onClick: () => void }) {
  const t = useTone()(rec);
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx("relative flex h-[54px] flex-col justify-between rounded-lg border px-2.5 py-1.5 text-left", toneTile[t], active && "ring-2 ring-primary")}
    >
      <span className="flex items-center gap-1.5">
        <span className={cx("truncate font-medium", t === "faint" && "text-sub")}>{name}</span>
        {flagged && <span title="Worth a look" className="ml-auto flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-bad text-[10px] font-bold text-white">!</span>}
      </span>
      <span className="flex items-center justify-between text-[11px]">
        <span className="text-sub">{rec.n ? fmtRec(rec) : "Not played"}</span>
        {rec.n > 0 && <span className={cx("font-semibold", toneText[t])}>{pct(rec)}%</span>}
      </span>
    </button>
  );
}

function Trend({ all }: { all: View[] }) {
  const { cfg } = useTeam();
  const [scope, setScope] = useState("all");
  const list = scope === "all" ? all : scope.startsWith("mode:") ? all.filter((v) => v.mode === scope.slice(5)) : all.filter((v) => v.g.map === scope.slice(4));
  const points = weeklyTrend(list);
  const patches = cfg.patches.map((p) => ({ ...p, week: weekStart(p.date) })).filter((p) => points.some((x) => x.week === p.week));
  return (
    <Card>
      <div className="flex h-[52px] items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-5">
          <h2 className="m-0 text-[15px] font-semibold">Win % by week</h2>
          <span className="flex items-center gap-4 text-[12px] text-sub">
            <span className="flex items-center gap-1.5"><span className="h-[2px] w-4 rounded bg-[color:var(--match)]" />Matches</span>
            <span className="flex items-center gap-1.5"><span className="h-[2px] w-4 rounded bg-[color:var(--scrim)]" />Scrims</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-0 border-l border-dashed border-sub" />Patch</span>
          </span>
        </div>
        <Select value={scope} onChange={(e) => setScope(e.target.value)} className="h-[30px] w-[200px]">
          <option value="all">All maps</option>
          <optgroup label="Modes">{cfg.modes.map((m) => <option key={m.name} value={`mode:${m.name}`}>{m.name}</option>)}</optgroup>
          <optgroup label="Maps">{cfg.maps.map((m) => <option key={m.name} value={`map:${m.name}`}>{m.name}</option>)}</optgroup>
        </Select>
      </div>
      <div className="h-[180px] px-2 pb-3">
        {points.length < 2 ? <Empty className="h-full">Not enough weeks yet</Empty> : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--line-soft)" vertical={false} />
              <XAxis dataKey="week" tickFormatter={(w: string) => fmtDate(w, false)} tick={{ fill: "var(--sub)", fontSize: 11 }} axisLine={{ stroke: "var(--line)" }} tickLine={false} minTickGap={24} />
              <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fill: "var(--sub)", fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
              <Tooltip
                cursor={{ stroke: "var(--faint)", strokeWidth: 1 }}
                contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 8, fontSize: 12, color: "var(--fg)" }}
                labelFormatter={(w) => `Week of ${fmtDate(String(w))}`}
                formatter={(v, name, item) => {
                  const p = item.payload as { ns: number; nm: number };
                  return [`${v}% (${name === "Matches" ? p.nm : p.ns} maps)`, name];
                }}
              />
              {patches.map((p) => (
                <ReferenceLine key={p.date + p.label} x={p.week} stroke="var(--sub)" strokeDasharray="3 3" label={{ value: p.label, position: "insideTopLeft", fill: "var(--sub)", fontSize: 11 }} />
              ))}
              <ReferenceLine y={50} stroke="var(--line)" />
              <Line name="Matches" dataKey="match" stroke="var(--match)" strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: "var(--match)" }} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />
              <Line name="Scrims" dataKey="scrim" stroke="var(--scrim)" strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: "var(--scrim)" }} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-line px-4 py-3">
      <div className="flex h-5 items-center justify-between">
        <span className="text-[12px] font-semibold tracking-wide text-sub uppercase">{title}</span>
        {sub && <span className="text-[11px] text-faint">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

/** Portrait strip: hero, count, our win %. */
export function Strip({ items }: { items: { hero: string; rec: Rec }[] }) {
  const tone = useTone();
  if (!items.length) return <span className="text-[12px] text-faint">None yet</span>;
  return (
    <div className="flex gap-2">
      {items.map((e) => (
        <div key={e.hero} title={`${e.hero} · ${fmtRec(e.rec)}`} className="flex w-[52px] flex-col items-center gap-0.5">
          <Portrait hero={e.hero} size={36} />
          <span className="text-[11px] text-sub">{e.rec.n}×</span>
          <span className={cx("text-[11px] font-semibold", toneText[tone(e.rec)])}>{pct(e.rec)}%</span>
        </div>
      ))}
    </div>
  );
}

function MapPanel({ map, vs, onClose }: { map: string; vs: View[]; onClose: () => void }) {
  const { data, cfg } = useTeam();
  const def = cfg.maps.find((m) => m.name === map);
  const mode = cfg.modes.find((m) => m.name === def?.mode);
  const rec = record(vs);
  const flags = worthFlags(vs, cfg.worth);
  const obj = objectives(vs, mode?.scoring ?? "control", def?.points ?? []);

  const best = data.players.filter((p) => p.active).map((p) => {
    const recs = groupRec(vs, (v) => v.g.ours.find((s) => s.player === p.name)?.heroes ?? null);
    const top = [...recs.entries()].map(([hero, r]) => ({ hero, rec: r })).sort(byPct)[0];
    return { p, top };
  }).filter((x) => x.top);

  const comps = [...groupRec(vs, (v) => (ourStart(v.g).length === 5 ? lineupKey(ourStart(v.g)) : null)).entries()]
    .map(([k, r]) => ({ heroes: k.split(" · "), rec: r })).sort(byPct).slice(0, 3);
  const ourBans = [...groupRec(vs, (v) => v.g.ourBan || null).entries()].map(([hero, r]) => ({ hero, rec: r })).sort((a, b) => b.rec.n - a.rec.n || pct(b.rec) - pct(a.rec)).slice(0, 5);
  const theirBans = [...groupRec(vs, (v) => v.g.theirBan || null).entries()].map(([hero, r]) => ({ hero, rec: r })).sort((a, b) => b.rec.n - a.rec.n || pct(a.rec) - pct(b.rec)).slice(0, 5);
  const enemies = [...groupRec(vs, (v) => enemyHeroes(v.g)).entries()].map(([hero, r]) => ({ hero, rec: r })).sort((a, b) => b.rec.n - a.rec.n || pct(a.rec) - pct(b.rec)).slice(0, 6);

  return (
    <Card className="overflow-hidden">
      <MapBanner map={map} className="h-[96px]">
        <div className="flex h-full items-end justify-between p-4 text-white">
          <div className="min-w-0">
            <div className="truncate text-[18px] font-semibold">{map}</div>
            <div className="text-[12px] opacity-90">{def?.mode} · {fmtRec(rec)} · {pct(rec)}%</div>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="mb-auto flex h-7 w-7 items-center justify-center rounded-md bg-black/30 hover:bg-black/50"><X size={15} /></button>
        </div>
      </MapBanner>
      {flags.length > 0 && (
        <Section title="Worth a look">
          {flags.map((f) => (
            <div key={f.rule} className="flex h-7 items-center gap-2">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-bad text-[10px] font-bold text-white">!</span>
              <span className="w-[110px] shrink-0 font-medium">{f.rule}</span>
              <span className="truncate text-sub">{f.text}</span>
            </div>
          ))}
        </Section>
      )}
      <Section title={mode?.scoring === "push" ? "Push" : mode?.scoring === "payload" ? "Attack & defense" : "Points"} sub={mode?.scoring === "control" || mode?.scoring === "flashpoint" ? "won / played" : undefined}>
        {obj.length ? (
          <div className="grid grid-cols-2 gap-2">
            {obj.map((o) => (
              <div key={o.label} className="flex h-[52px] flex-col justify-center rounded-lg border border-line px-3">
                <span className="truncate text-[12px] text-sub">{o.label}</span>
                <span className="flex items-baseline gap-2">
                  {o.rec ? <Pct rec={o.rec} className="text-[15px]" /> : <span className="text-[15px] font-semibold">{o.value}</span>}
                  <span className="text-[11px] text-faint">{o.sub}</span>
                </span>
              </div>
            ))}
          </div>
        ) : <span className="text-[12px] text-faint">No scores entered</span>}
      </Section>
      <Section title="Best hero per player">
        {best.length ? best.map(({ p, top }) => (
          <div key={p.id} className="grid h-8 grid-cols-[16px_76px_minmax(0,1fr)_auto_44px] items-center gap-2">
            <RoleIcon role={p.role} />
            <span className="truncate">{p.name}</span>
            <span className="flex min-w-0 items-center gap-2"><Portrait hero={top!.hero} size={24} /><span className="truncate">{top!.hero}</span></span>
            <RecText rec={top!.rec} className="text-[12px]" />
            <Pct rec={top!.rec} className="text-right" />
          </div>
        )) : <span className="text-[12px] text-faint">No lineups entered</span>}
      </Section>
      <Section title="Our comps here">
        {comps.length ? comps.map((c) => (
          <div key={c.heroes.join()} className="grid h-9 grid-cols-[minmax(0,1fr)_auto_44px] items-center gap-2">
            <span className="flex gap-1">{c.heroes.map((h) => <Portrait key={h} hero={h} size={26} />)}</span>
            <RecText rec={c.rec} className="text-[12px]" />
            <Pct rec={c.rec} className="text-right" />
          </div>
        )) : <span className="text-[12px] text-faint">No full lineups</span>}
      </Section>
      <Section title="Bans" sub="times · our win %">
        <div className="flex flex-col gap-2">
          <div className="flex items-start gap-3"><span className="w-10 shrink-0 pt-2.5 text-[12px] text-sub">Us</span><Strip items={ourBans} /></div>
          <div className="flex items-start gap-3"><span className="w-10 shrink-0 pt-2.5 text-[12px] text-sub">Them</span><Strip items={theirBans} /></div>
        </div>
      </Section>
      <Section title="Enemy heroes here" sub="maps · our win %">
        <Strip items={enemies} />
      </Section>
    </Card>
  );
}
