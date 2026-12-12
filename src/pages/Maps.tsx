import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MapBanner, ModeIcon, Portrait, RoleIcon } from "../components/art";
import { FilterBar } from "../components/FilterBar";
import { fmtDate } from "../components/pickers";
import { Card, cx, Empty, Nothing, PageHead, Pct, RecText, Select, SidePanel, TopGroup, topCut, TOP_TEXT, ALWAYS_PLAYED, toneText, toneTile, useTone } from "../components/ui";
import {
  applyFilter, byPct, enemyHeroes, fmtRec, groupRec, lineupKey, objectives, ourStart, pct, record, views, weekStart, weeklyTrend, worthFlags, rangeStart, today, trendStep, type TrendPoint,
  type Flag, type Rec, type View,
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

  const [showUnplayed, setShowUnplayed] = useState(false);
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
      <div className="flex min-h-0 flex-1">
        <div className="scroll-y -mr-3 min-h-0 flex-1 pr-3">
          <div className="flex flex-col gap-4 pb-2">
            <Trend all={vs} />
            <Card>
              <div className="flex h-[44px] items-center gap-6 border-b border-line px-4 text-[13px]">
                <span className="flex items-center gap-2"><span className="font-semibold">Overall</span><Pct rec={overall} /><RecText rec={overall} /></span>
                <span className="flex items-center gap-2 text-sub">Scrims <Pct rec={scrims} /><RecText rec={scrims} /></span>
                <span className="flex items-center gap-2 text-sub">Matches <Pct rec={matches} /><RecText rec={matches} /></span>
              </div>
              {/* Mode headers: Control is always played (every series opens on it), so it never gets the highlight. */}
              <TopGroup recs={columns.filter((c) => c.mode.name !== ALWAYS_PLAYED).map((c) => c.rec)}>
              <div className="grid gap-3 p-3" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
                {columns.map((c) => (
                  <div key={c.mode.name} className="flex min-w-0 flex-col gap-2">
                    {/* Two rows so the record (with its bars) never squeezes the mode name. */}
                    <div className="flex h-[40px] flex-col justify-center border-b border-line pb-2 leading-tight">
                      <div className="flex items-center gap-2">
                        <ModeIcon mode={c.mode.name} size={22} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{c.mode.name}</span>
                        <Pct rec={c.rec} className="shrink-0 text-[15px]" />
                      </div>
                      <div className="flex justify-end"><RecText rec={c.rec} noTop={c.mode.name === ALWAYS_PLAYED} className="text-[11px]" /></div>
                    </div>
                    <TopGroup recs={c.tiles.map((t) => t.rec)}>
                      {c.tiles.filter((t) => t.rec.n || showUnplayed || sel === t.name).map((t) => <Tile key={t.name} name={t.name} label={t.name} rec={t.rec} flags={t.flags} active={sel === t.name} onClick={() => setSel(sel === t.name ? null : t.name)} />)}
                    </TopGroup>
                    {(() => {
                      // Maps with no games in this filter fold into one line; click to show or hide them.
                      const idle = c.tiles.filter((t) => !t.rec.n);
                      if (!idle.length) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => setShowUnplayed(!showUnplayed)}
                          title={idle.map((t) => t.name).join(", ")}
                          className="h-[26px] truncate rounded-md px-2.5 text-left text-[12px] text-faint hover:bg-muted hover:text-sub"
                        >
                          {showUnplayed ? "Hide not played" : `+${idle.length} not played`}
                        </button>
                      );
                    })()}
                  </div>
                ))}
              </div>
              </TopGroup>
            </Card>
          </div>
        </div>
        <SidePanel open={!!sel} width={440}>
          {sel && <MapPanel map={sel} vs={byMap.get(sel) ?? []} onClose={() => setSel(null)} />}
        </SidePanel>
      </div>
    </>
  );
}

function Tile({ name, label, rec, flags, active, onClick }: { name: string; label: string; rec: Rec; flags: Flag[]; active: boolean; onClick: () => void }) {
  const t = useTone()(rec);
  return (
    <button
      type="button"
      onClick={onClick}
      title={flags.length ? `${name} · Worth a look: ${flags.map((f) => f.text).join(", ")}` : name}
      className={cx("flex h-[50px] flex-col justify-center gap-0.5 rounded-lg border px-2.5 py-1 text-left", toneTile[t], active && "ring-2 ring-primary")}
    >
      <span className="flex items-center gap-2">
        <span className={cx("min-w-0 flex-1 truncate font-medium", t === "faint" && "text-sub")}>{label}</span>
        <span className={cx("shrink-0 font-semibold", rec.n ? toneText[t] : "text-faint")}>{rec.n ? `${pct(rec)}%` : "–"}</span>
      </span>
      <span className="flex items-center gap-2 text-[11px]">
        <span className="min-w-0 flex-1 truncate font-medium text-bad">
          {flags.length ? `${flags[0].short}${flags.length > 1 ? ` +${flags.length - 1}` : ""}` : ""}
        </span>
        {rec.n ? <RecText rec={rec} className="shrink-0" /> : <span className="text-sub">Not played</span>}
      </span>
    </button>
  );
}

function Trend({ all }: { all: View[] }) {
  const { cfg, filter } = useTeam();
  const [mode, setMode] = useState("");
  const [map, setMap] = useState("");
  // Lines can be switched off to focus on one; at least one stays on.
  const [show, setShow] = useState({ match: true, scrim: true });
  const toggle = (k: "match" | "scrim") => setShow((x) => (x[k] && !x[k === "match" ? "scrim" : "match"] ? x : { ...x, [k]: !x[k] }));
  const mapList = cfg.maps.filter((m) => !mode || m.mode === mode);
  const list = all.filter((v) => (!mode || v.mode === mode) && (!map || v.g.map === map)).sort((a, b) => a.date.localeCompare(b.date));
  // The x-axis spans the date range picked in the filter bar.
  const from = rangeStart(filter, cfg);
  const to = filter.range === "all" ? "" : filter.range === "custom" ? filter.to || today() : today();
  const points = weeklyTrend(list, from, to);
  const daily = points.length > 1 && trendStep(points[0].week, points[points.length - 1].week) === 1;
  const bucket = (d: string) => (daily ? d : weekStart(d));
  // Fixed ticks (by index, not by width) so labels glide instead of popping in and out while the map panel slides open.
  const ticks = (() => {
    const n = points.length;
    if (n <= 6) return points.map((p) => p.week);
    const step = Math.ceil((n - 1) / 5), idx: number[] = [];
    for (let i = 0; i < n; i += step) idx.push(i);
    if (n - 1 - idx[idx.length - 1] < step * 0.6) idx.pop();
    idx.push(n - 1);
    return idx.map((i) => points[i].week);
  })();
  const lastIdx = (k: "match" | "scrim") => { for (let i = points.length - 1; i >= 0; i--) if (points[i][k] != null) return i; return -1; };
  // When both lines end close together, push the two labels apart so they never overlap.
  const ends = { match: lastIdx("match"), scrim: lastIdx("scrim") };
  const endVal = (k: "match" | "scrim") => (ends[k] >= 0 ? points[ends[k]][k] ?? 0 : 0);
  const both = show.match && show.scrim && ends.match >= 0 && ends.match === ends.scrim;
  const gap = both ? Math.max(0, (13 - Math.abs(endVal("match") - endVal("scrim")) * 0.85) / 2) : 0;
  const nudge = (k: "match" | "scrim") => (!gap ? 0 : endVal(k) > endVal(k === "match" ? "scrim" : "match") || (endVal(k) === endVal(k === "match" ? "scrim" : "match") && k === "match") ? -gap : gap);
  const endLabel = (k: "match" | "scrim") => {
    const at = lastIdx(k);
    const dy = 4 + nudge(k);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (props: any) =>
      props.index === at && props.value != null ? (
        <text x={Number(props.x) + 7} y={Number(props.y)} dy={dy} fontSize={11} fontWeight={600} fill="var(--fg2)">{String(props.value)}%</text>
      ) : <g />;
  };
  const patches = cfg.patches.map((p) => ({ ...p, week: bucket(p.date) })).filter((p) => points.some((x) => x.week === p.week));
  return (
    <Card>
      <div className="flex h-[44px] items-center justify-between gap-3 px-4">
        <div className="flex items-center gap-5">
          <h2 className="m-0 text-[14px] font-semibold" title="Each point is the win % of every map up to that week, so the last point matches the win % below">Win % over time</h2>
          <span className="flex items-center gap-4 text-[12px] text-sub">
            {(["match", "scrim"] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={show[k]}
                title={show[k] ? "Click to hide" : "Click to show"}
                onClick={() => toggle(k)}
                className={cx("flex h-[24px] items-center gap-1.5 rounded-md px-1.5 hover:bg-muted", !show[k] && "opacity-40 line-through")}
              >
                <span className={cx("h-[2px] w-4 rounded", k === "match" ? "bg-[color:var(--match)]" : "bg-[color:var(--scrim)]")} />
                {k === "match" ? "Matches" : "Scrims"}
              </button>
            ))}
            <span className="flex items-center gap-1.5"><span className="h-3 w-0 border-l border-dashed border-sub" />Patch</span>
          </span>
        </div>
        <div className="flex gap-2">
          <Select value={mode} onChange={(e) => { setMode(e.target.value); setMap(""); }} className="h-[30px] w-[140px]">
            <option value="">All modes</option>
            {cfg.modes.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
          </Select>
          <Select value={map} onChange={(e) => setMap(e.target.value)} className="h-[30px] w-[190px]">
            <option value="">{mode ? `All ${mode} maps` : "All maps"}</option>
            {mapList.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
          </Select>
        </div>
      </div>
      <div className="h-[130px] px-2 pb-2">
        {!list.length ? <Empty className="h-full">No maps in this range</Empty> : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 8, right: 40, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--line-soft)" vertical={false} />
              <XAxis dataKey="week" tickFormatter={(w: string) => fmtDate(w, false)} tick={{ fill: "var(--sub)", fontSize: 11 }} axisLine={{ stroke: "var(--line)" }} tickLine={false} ticks={ticks} interval={0} />
              <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fill: "var(--sub)", fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
              <Tooltip
                cursor={{ stroke: "var(--faint)", strokeWidth: 1 }}
                contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 8, fontSize: 12, color: "var(--fg)" }}
                labelFormatter={(w) => (daily ? fmtDate(String(w)) : `Week of ${fmtDate(String(w))}`)}
                formatter={(v, name, item) => {
                  const p = item.payload as TrendPoint;
                  const [tot, wk] = name === "Matches" ? [p.tm, p.wm] : [p.ts, p.ws];
                  return [`${v}% ${fmtRec(tot)} · ${daily ? "that day" : "that week"} ${fmtRec(wk)}`, name];
                }}
              />
              {patches.map((p) => (
                <ReferenceLine key={p.date + p.label} x={p.week} stroke="var(--sub)" strokeDasharray="3 3" label={{ value: p.label, position: "insideTopLeft", fill: "var(--sub)", fontSize: 11 }} />
              ))}
              <ReferenceLine y={50} stroke="var(--line)" />
              {show.match && <Line name="Matches" dataKey="match" stroke="var(--match)" strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: "var(--match)" }} activeDot={{ r: 5 }} label={endLabel("match")} connectNulls isAnimationActive={false} />}
              {show.scrim && <Line name="Scrims" dataKey="scrim" stroke="var(--scrim)" strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: "var(--scrim)" }} activeDot={{ r: 5 }} label={endLabel("scrim")} connectNulls isAnimationActive={false} />}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-line px-4 py-2.5">
      <div className="flex h-5 items-center justify-between">
        <span className="text-[12px] font-semibold tracking-wide text-sub uppercase">{title}</span>
        {sub && <span className="text-[11px] text-faint">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

/** Portrait strip: hero, count, our win %. */
export function Strip({ items, compact }: { items: { hero: string; rec: Rec }[]; compact?: boolean }) {
  const tone = useTone();
  const cut = topCut(items.map((e) => e.rec.n));
  if (!items.length) return <Nothing />;
  return (
    <div className={cx("flex", compact ? "gap-[3px]" : "gap-2")}>
      {items.map((e) => (
        <div key={e.hero} title={`${e.hero} · ${fmtRec(e.rec)}`} className={cx("flex flex-col items-center gap-0.5", compact ? "w-[34px]" : "w-[52px]")}>
          <Portrait hero={e.hero} size={compact ? 30 : 36} />
          <span className={cx("text-[11px]", e.rec.n >= cut ? TOP_TEXT : "text-sub")}>{e.rec.n}×</span>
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
    <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <MapBanner map={map} className="h-[80px] shrink-0">
        <div className="flex h-full items-end justify-between p-4 text-white">
          <div className="min-w-0">
            <div className="truncate text-[18px] font-semibold">{map}</div>
            <div className="text-[12px] opacity-90">{def?.mode} · {fmtRec(rec)} · {pct(rec)}%</div>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="mb-auto flex h-7 w-7 items-center justify-center rounded-md bg-black/30 hover:bg-black/50"><X size={15} /></button>
        </div>
      </MapBanner>
      <div className="scroll-y min-h-0 flex-1">
        {flags.length > 0 && (
          <Section title="Worth a look">
            {flags.map((f) => (
              <div key={f.rule} className="flex h-6 items-center gap-2">
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-bad text-[10px] font-bold text-white">!</span>
                <span className="w-[110px] shrink-0 font-medium">{f.rule}</span>
                <span className="truncate text-sub">{f.text}</span>
              </div>
            ))}
          </Section>
        )}
        <Section title={mode?.scoring === "push" ? "Push distance" : mode?.scoring === "payload" ? "Checkpoints" : "Points"} sub={mode?.scoring === "push" ? undefined : mode?.scoring === "payload" ? `taken or held / ${vs.length} played` : "won / played"}>
          {obj.length ? (
            <div className="flex flex-col gap-1.5">
              {[...new Set(obj.map((o) => o.group ?? ""))].map((grp) => {
                const row = obj.filter((o) => (o.group ?? "") === grp);
                // Us / Them groups are shown by tint instead of a label.
                const side = grp === "Us" ? "border-us-line bg-us-bg" : grp === "Them" ? "border-them-line bg-them-bg" : "";
                const label = grp && !side;
                return (
                  <div key={grp} className={cx("grid items-center gap-1.5", label ? "grid-cols-[56px_minmax(0,1fr)]" : "grid-cols-1")}>
                    {label && <span className="text-[12px] text-sub">{grp}</span>}
                    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
                      {row.map((o) => (
                        <div key={o.label} title={`${grp ? `${grp} ` : ""}${o.label}`} className={cx("flex h-[44px] flex-col justify-center rounded-lg border px-2", side || "border-line")}>
                          <span className="truncate text-[11px] text-sub">{o.label}</span>
                          <span className="flex items-baseline gap-1.5">
                            {o.rec ? <Pct rec={o.rec} className="text-[14px]" /> : <span className="text-[14px] font-semibold">{o.value}</span>}
                            <span className="truncate text-[11px] text-faint">{o.sub}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <span className="text-[12px] text-faint">No scores entered</span>}
        </Section>
        <Section title="Best hero per player">
          {best.length ? (
            <TopGroup recs={best.map((b) => b.top!.rec)}>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {best.map(({ p, top }) => (
                <div key={p.id} title={`${p.name} · ${top!.hero} · ${fmtRec(top!.rec)}`} className="grid h-[34px] grid-cols-[16px_26px_minmax(0,1fr)_auto] items-center gap-2">
                  <RoleIcon role={p.role} />
                  <Portrait hero={top!.hero} size={26} />
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="truncate">{p.name}</span>
                    <RecText rec={top!.rec} className="truncate text-[11px]" />
                  </span>
                  <Pct rec={top!.rec} className="text-right" />
                </div>
              ))}
            </div>
            </TopGroup>
          ) : <Nothing />}
        </Section>
        <Section title="Comps here">
          <TopGroup recs={comps.map((c) => c.rec)}>
          {comps.length ? comps.map((c) => (
            <div key={c.heroes.join()} className="grid h-8 grid-cols-[minmax(0,1fr)_auto_44px] items-center gap-2">
              <span className="flex gap-1">{c.heroes.map((h) => <Portrait key={h} hero={h} size={26} />)}</span>
              <RecText rec={c.rec} className="text-[12px]" />
              <Pct rec={c.rec} className="text-right" />
            </div>
          )) : <Nothing />}
          </TopGroup>
        </Section>
        <Section title="Bans" sub="times · win %">
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0 rounded-lg border border-us-line bg-us-bg p-1.5" title="Our bans"><Strip items={ourBans} compact /></div>
            <div className="min-w-0 rounded-lg border border-them-line bg-them-bg p-1.5" title="Their bans"><Strip items={theirBans} compact /></div>
          </div>
        </Section>
        <Section title="Heroes faced here" sub="maps · win %">
          <div className="rounded-lg border border-them-line bg-them-bg p-1.5" title="Heroes they played"><Strip items={enemies} /></div>
        </Section>
      </div>
    </Card>
  );
}
