import { useMemo, useState } from "react";
import { Portrait, RoleIcon } from "../components/art";
import { AgainstHead, MatchupGrid, ModeBoard } from "../components/Board";
import { FilterBar } from "../components/FilterBar";
import { Card, CardHead, cx, Empty, PageHead, Pct, RecText, TopGroup, WLBar } from "../components/ui";
import { applyFilter, byPct, groupRec, playerHeroes, record, views } from "../lib/stats";
import { useTeam } from "../lib/store";

export function PlayersPage() {
  const { data, cfg, filter } = useTeam();
  const roster = data.players.filter((p) => p.active);
  const [player, setPlayer] = useState(() => roster[0]?.name ?? "");
  const [hero, setHero] = useState<string | null>(null);
  const [map, setMap] = useState<string | null>(null);
  const all = useMemo(() => applyFilter(views(data, cfg), filter, cfg), [data, cfg, filter]);

  const mine = useMemo(() => all.filter((v) => playerHeroes(v.g, player).length > 0), [all, player]);
  const heroes = useMemo(() => [...groupRec(mine, (v) => playerHeroes(v.g, player)).entries()].map(([h, rec]) => ({ hero: h, rec })).sort(byPct), [mine, player]);
  const current = hero && heroes.some((h) => h.hero === hero) ? hero : null;
  const focus = current ? mine.filter((v) => playerHeroes(v.g, player).includes(current)) : mine;
  const rec = record(focus);
  const onMap = map && focus.some((v) => v.g.map === map) ? map : null;
  const against = onMap ? focus.filter((v) => v.g.map === onMap) : focus;

  return (
    <>
      <PageHead title="Player heroes" />
      <FilterBar />
      <div className="grid shrink-0 gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(roster.length, 1)}, minmax(0, 1fr))` }}>
        {roster.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => { setPlayer(p.name); setHero(null); setMap(null); }}
            className={cx("flex h-[34px] items-center justify-center gap-2 rounded-md border text-[13px] font-medium", p.name === player ? "border-primary bg-primary text-primary-fg" : "border-line bg-card hover:bg-muted")}
          >
            <RoleIcon role={p.role} className={p.name === player ? "!text-primary-fg" : ""} />
            <span className="truncate">{p.name}</span>
          </button>
        ))}
        {!roster.length && <Empty>Add players in Settings → Team</Empty>}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[300px_minmax(0,1fr)] gap-4">
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <CardHead title="Heroes" right={<span className="text-[12px] text-sub">{mine.length} maps</span>} />
          <div className="scroll-y flex min-h-0 flex-1 flex-col gap-2 px-3 pb-3">
            <button
              type="button"
              onClick={() => { setHero(null); setMap(null); }}
              className={cx("flex h-[46px] shrink-0 items-center gap-3 rounded-lg border px-3 text-left", !current ? "border-primary" : "border-line hover:bg-muted")}
            >
              <span className="flex-1 font-medium">All heroes</span>
              <span className="flex flex-col items-end"><Pct rec={record(mine)} /><RecText rec={record(mine)} className="text-[11px]" /></span>
            </button>
            <TopGroup recs={heroes.map((h) => h.rec)}>
            {heroes.map((h) => (
              <button
                key={h.hero}
                type="button"
                onClick={() => { setHero(current === h.hero ? null : h.hero); setMap(null); }}
                className={cx("flex h-[52px] shrink-0 items-center gap-3 rounded-lg border px-2.5 text-left", current === h.hero ? "border-primary" : "border-line hover:bg-muted")}
              >
                <Portrait hero={h.hero} size={32} />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[14px] font-medium">{h.hero}</span>
                    <Pct rec={h.rec} />
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="flex-1"><WLBar rec={h.rec} /></span>
                    <RecText rec={h.rec} className="text-[11px]" />
                  </span>
                </span>
              </button>
            ))}
            </TopGroup>
          </div>
        </Card>
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <div className="flex h-[68px] shrink-0 items-center gap-3 px-4">
            {current ? <Portrait hero={current} size={44} /> : null}
            <div className="min-w-0">
              <h2 className="m-0 truncate text-[18px] font-semibold">{player || "No player"}{current ? ` · ${current}` : ""}</h2>
              <p className="m-0 flex items-center gap-1 text-[13px] text-sub"><RecText rec={rec} /> · <span className="font-semibold"><Pct rec={rec} /></span></p>
            </div>
          </div>
          <div className="scroll-y flex min-h-0 flex-1 flex-col gap-5 px-4 pb-4">
            <div className="flex flex-col gap-2">
              <span className="text-[12px] text-sub">By map · best first</span>
              <ModeBoard vs={focus} sel={onMap} onPick={setMap} />
            </div>
            <div className="flex flex-col gap-2">
              <AgainstHead title="Vs heroes · best first" map={onMap} onClear={() => setMap(null)} />
              <MatchupGrid vs={against} />
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
