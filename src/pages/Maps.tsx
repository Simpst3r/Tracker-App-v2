import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MapBanner, MapTag, Portrait, RoleIcon } from "../components/art";
import { boardColumns, ModeBoard } from "../components/Board";
import { FilterBar } from "../components/FilterBar";
import { fmtDate } from "../components/pickers";
import { Button, Card, cx, Empty, Label, Nothing, PageHead, PanelHead, Pct, RecText, ResultChip, Select, SidePanel, TagChip, TopGroup } from "../components/ui";
import {
  applyFilter, byPct, byPctAsc, enemyHeroes, fmtRec, groupRec, lineupKey, newestFirst, objectives, ourStart, pct, record, views, weekStart, weeklyTrend, worthFlags, rangeEnd, rangeStart, today, trendStep, type TrendPoint,
  seriesPasses, seriesScore, type Rec, type View,
} from "../lib/stats";
import { openSeries, useKeepScroll, useListKeys, usePageState } from "../lib/pageState";
import { useTeam } from "../lib/store";
import { gamesOf } from "../lib/entry";
import type { Series, SeriesType } from "../lib/types";

export function MapsPage() {
  const { data, cfg, filter } = useTeam();
  const all = useMemo(() => views(data, cfg), [data, cfg]);
  const vs = useMemo(() => applyFilter(all, filter, cfg), [all, filter, cfg]);
  const [sel, setSel] = usePageState<string | null>("maps.sel", null);
  const scroll = useKeepScroll<HTMLDivElement>("maps");
  const flagsOf = (list: View[]) => worthFlags(list, cfg.worth);

  const byMap = useMemo(() => {
    const m = new Map<string, View[]>();
    for (const v of vs) { if (!m.has(v.g.map)) m.set(v.g.map, []); m.get(v.g.map)!.push(v); }
    return m;
  }, [vs]);

  const overall = record(vs);
  const scrims = record(vs.filter((v) => v.s.type === "Scrim"));
  const matches = record(vs.filter((v) => v.s.type === "Match"));
  /** The newest finished series in view, newest first. */
  const lastSeries = (type: SeriesType) => newestFirst(data.series.filter((s) => s.type === type && !s.live && seriesPasses(s, filter, cfg)))
    .map((s) => ({ s, sc: seriesScore(gamesOf(data, s.id)) }))
    .filter((x) => x.sc.res)
    .slice(0, 6);
  useListKeys({ ids: boardColumns(vs, cfg.modes).flatMap((c) => c.tiles.map((t) => t.map)), sel, onSelect: setSel, onEsc: () => setSel(null) });

  return (
    <>
      <PageHead title="Dashboard" />
      <FilterBar showWorth />
      <div className="flex min-h-0 flex-1">
        {/* The scrollbar sits in the gap, so the cards end on the same line as the filter bar. */}
        <div ref={scroll} className="scroll-y -mr-[10px] min-h-0 flex-1">
          <div className="flex flex-col gap-4 pb-2">
            <Trend all={vs} />
            <Card>
              <div className="@container border-b border-line">
              <div className="flex h-[44px] items-center gap-3 px-3 text-[13px] @[680px]:gap-5 @[680px]:px-4">
                <span className="flex shrink-0 items-center gap-2"><span className="font-semibold">Overall</span><Pct rec={overall} /><RecText rec={overall} className="text-[12px]" /></span>
                {scrims.n > 0 && <TypeRecord label="Scrims" rec={scrims} series={lastSeries("Scrim")} />}
                {matches.n > 0 && <TypeRecord label="Matches" rec={matches} series={lastSeries("Match")} />}
              </div>
              </div>
              <div className="p-3"><ModeBoard vs={vs} sel={sel} onPick={setSel} flagsOf={flagsOf} /></div>
            </Card>
          </div>
        </div>
        {/* A map the filters leave out closes its panel; it is back when the filters allow it again. */}
        <SidePanel open={!!sel && byMap.has(sel)} width={440}>
          {sel && byMap.has(sel) && <MapPanel key={sel} map={sel} vs={byMap.get(sel) ?? []} onClose={() => setSel(null)} />}
        </SidePanel>
      </div>
    </>
  );
}

type Scored = { s: Series; sc: ReturnType<typeof seriesScore> };
/** Scrims or Matches: win % and record of the maps, then the score of the last series (never single maps), newest on the right. */
function TypeRecord({ label, rec, series }: { label: string; rec: Rec; series: Scored[] }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sub @[680px]:gap-2">
      <span className="shrink-0">{label}</span><Pct rec={rec} /><RecText rec={rec} className="text-[12px] @max-[500px]:hidden" />
      {/* Only whole boxes show: the oldest wrap out of sight when there is less room. */}
      {series.length > 0 && (
        <span className="ml-1 flex h-[22px] @max-[640px]:hidden min-w-0 flex-1 flex-row-reverse flex-wrap justify-end gap-x-1 gap-y-4 overflow-hidden">
          {series.map(({ s, sc }) => (
            <button
              key={s.id}
              type="button"
              title={`${s.opponent || "No opponent"} · ${fmtDate(s.date)} · series ${{ W: "won", L: "lost", D: "drawn" }[sc.res || "D"]}`}
              onClick={() => openSeries(s.id)}
              className={cx("lift press flex h-[22px] shrink-0 items-center rounded-md px-1 text-[12px] font-medium hover:bg-muted", sc.res === "W" ? "text-good" : sc.res === "L" ? "text-bad" : "text-sub")}
            >
              {sc.w}–{sc.l}{sc.d ? `–${sc.d}` : ""}
            </button>
          ))}
        </span>
      )}
    </span>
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
  const list = all.filter((v) => (!mode || v.mode === mode) && (!map || v.g.map === map));
  // The x-axis spans the date range picked in the filter bar.
  const from = rangeStart(filter, cfg);
  const to = filter.range === "all" ? "" : filter.range === "custom" ? rangeEnd(filter) || today() : today();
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
      <div className="@container">
      <div className="flex h-[44px] items-center justify-between gap-3 px-4">
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap @[680px]:gap-5">
          <h2 className="m-0 text-[14px] font-semibold" title="Each point is the win % of every map up to that week, so the last point matches the win % below">Win % over time</h2>
          <span className="flex items-center text-[12px] text-sub @max-[500px]:hidden @[680px]:gap-4">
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
            <span className="hidden items-center gap-1.5 @[680px]:flex"><span className="h-3 w-0 border-l border-dashed border-sub" />Patch</span>
          </span>
        </div>
        <div className="flex gap-2">
          <Select value={mode} onChange={(e) => { setMode(e.target.value); setMap(""); }} className="h-[30px] w-[120px]">
            <option value="">All modes</option>
            {cfg.modes.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
          </Select>
          <Select value={map} onChange={(e) => setMap(e.target.value)} className="h-[30px] w-[150px]">
            <option value="">{mode ? `All ${mode} maps` : "All maps"}</option>
            {mapList.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
          </Select>
        </div>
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

export function Section({ title, order, sub, children }: { title: string; /** How the list is sorted, faint beside the title. */ order?: React.ReactNode; sub?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-line py-2.5 pr-1.5 pl-4">
      <div className="flex h-5 items-center justify-between">
        <span className="flex items-baseline gap-2"><Label title>{title}</Label>{order && <span className="text-[11px] text-faint">{order}</span>}</span>
        {sub && <span className="text-[11px] text-faint">{sub}</span>}
      </div>
      {children}
    </div>
  );
}

/** Portrait strip: hero, our win % (star = most played here), count. `wide` puts the numbers beside the portrait. */
export function Strip({ items, all = items, wide }: { items: { hero: string; rec: Rec }[]; /** The full list, when only part of it is shown: the star goes by this one. */ all?: { hero: string; rec: Rec }[]; wide?: boolean }) {
  if (!items.length) return <Nothing />;
  return (
    <TopGroup recs={all.map((e) => e.rec)}>
      <div className={cx("grid", wide ? "grid-cols-5 gap-1" : "grid-cols-6 gap-1")}>
        {items.map((e) => (
          <div key={e.hero} title={`${e.hero} · ${fmtRec(e.rec)}`} className={cx("flex min-w-0 items-center", wide ? "gap-[3px]" : "flex-col gap-0.5")}>
            <Portrait hero={e.hero} size={wide ? 22 : 36} />
            <span className={cx("flex flex-col leading-tight", wide ? "items-start" : "items-center")}>
              <Pct rec={e.rec} className={cx("text-[11px]", wide && "!gap-px")} />
              <span className="text-[11px] text-sub">{e.rec.n}×</span>
            </span>
          </div>
        ))}
      </div>
    </TopGroup>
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
  // Their bans we lose to come first, the ones with enough games ahead of one-offs; the rest follow from the lowest win %.
  const theirAll = [...groupRec(vs, (v) => v.g.theirBan || null).entries()].map(([hero, r]) => ({ hero, rec: r }));
  const lossRank = (r: Rec) => (pct(r) >= 50 ? 2 : r.n < cfg.legend.minGames ? 1 : 0);
  const lossFirst = (a: { rec: Rec }, b: { rec: Rec }) => lossRank(a.rec) - lossRank(b.rec) || byPctAsc(a, b);
  const theirBans = [...theirAll].sort(lossFirst).slice(0, 5);
  const facedAll = [...groupRec(vs, (v) => enemyHeroes(v.g)).entries()].map(([hero, r]) => ({ hero, rec: r }));
  const enemies = [...facedAll].sort((a, b) => b.rec.n - a.rec.n || byPctAsc(a, b)).slice(0, 6);

  return (
    <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <PanelHead title={map} sub={<span className="on-art flex items-center gap-1">{def?.mode} · <RecText rec={rec} /> · <Pct rec={rec} /></span>} onClose={onClose} banner={(x) => <MapBanner map={map} className="shrink-0">{x}</MapBanner>} />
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
                const tight = row.length > 4; // Flashpoint: five boxes in one row
                return (
                  <div key={grp} className={cx("grid items-center gap-1.5", label ? "grid-cols-[56px_minmax(0,1fr)]" : "grid-cols-1")}>
                    {label && <span className="text-[12px] text-sub">{grp}</span>}
                    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}>
                      {row.map((o) => (
                        <div key={o.label} title={`${grp ? `${grp} ` : ""}${o.label} · ${o.value} (${o.sub})`} className={cx("flex h-[44px] flex-col justify-center rounded-lg border", tight ? "px-1" : "px-1.5", side || "border-line")}>
                          <span className="truncate text-[11px] text-sub">{o.label}</span>
                          <span className={cx("flex items-baseline", tight ? "gap-0.5" : "gap-1")}>
                            {o.rec ? <Pct rec={o.rec} className={tight ? "text-[13px]" : ""} /> : <span className="shrink-0 text-[14px] font-semibold">{o.value}</span>}
                            <span className={cx("shrink-0 text-faint", tight ? "text-[10px]" : "text-[11px]")}>{o.sub}</span>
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
            <div key={c.heroes.join()} className="grid h-8 grid-cols-[minmax(0,1fr)_auto_64px] items-center gap-2">
              <span className="flex gap-1">{c.heroes.map((h) => <Portrait key={h} hero={h} size={26} />)}</span>
              <RecText rec={c.rec} className="text-[12px]" />
              <Pct rec={c.rec} className="text-right" />
            </div>
          )) : <Nothing />}
          </TopGroup>
        </Section>
        <Section title="Bans" order={<><span className="text-us opacity-80">most used</span> · <span className="text-them opacity-80">toughest first</span></>} sub="our win % with the ban · times">
          <div className="flex flex-col gap-1.5">
            <div className="min-w-0 rounded-lg border border-us-line bg-us-bg p-1.5" title="Our bans, most used first: our win % on the maps where we banned that hero"><Strip items={ourBans} wide /></div>
            <div className="min-w-0 rounded-lg border border-them-line bg-them-bg p-1.5" title="Their bans, lowest win % first: our win % on the maps where they banned that hero"><Strip items={theirBans} all={theirAll} wide /></div>
          </div>
        </Section>
        <Section title="Heroes faced here" order="most faced" sub="our win % · maps">
          <div className="rounded-lg border border-them-line bg-them-bg p-1.5" title="Heroes they played, most faced first: our win % on the maps where we faced that hero"><Strip items={enemies} all={facedAll} /></div>
        </Section>
        <SeriesList vs={vs} />
      </div>
    </Card>
  );
}

/** The games behind this panel's numbers, newest first. A click opens the series in the log. */
export function SeriesList({ vs, maps }: { vs: View[]; maps?: boolean }) {
  const [all, setAll] = useState(false);
  const list = vs.filter((v) => v.g.result).reverse();
  return (
    <Section title="Series" sub={`${list.length} played`}>
      <div className="-mx-2 flex flex-col">
        {(all ? list : list.slice(0, 6)).map((v) => (
          <button key={v.g.id} type="button" title="Open in the log" onClick={() => openSeries(v.s.id)} className="grid h-9 grid-cols-[52px_120px_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 text-left hover:bg-muted">
            <span className="text-fg2">{fmtDate(v.date, false)}</span>
            {maps ? <MapTag map={v.g.map} /> : <span className="flex"><TagChip name={v.s.type === "Match" ? v.s.tournament || "Match" : "Scrim"} /></span>}
            <span className="truncate font-medium">{v.s.opponent || "–"}</span>
            <ResultChip res={v.g.result} text={v.g.result ? { W: "Win", L: "Loss", D: "Draw" }[v.g.result] : "–"} />
          </button>
        ))}
      </div>
      {list.length > 6 && <Button size="sm" variant="ghost" className="self-start" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${list.length}`}</Button>}
    </Section>
  );
}
