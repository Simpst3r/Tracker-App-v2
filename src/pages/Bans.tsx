import { Ban } from "lucide-react";
import { useMemo } from "react";
import { HeroCell, MapTag, Portrait, RoleIcon } from "../components/art";
import { ROLE_NAMES } from "../lib/defaults";
import type { Role } from "../lib/types";
import { FilterBar } from "../components/FilterBar";
import { Card, NOTHING, CardHead, cx, Nothing, PageHead, PanelHead, Pct, RecText, SidePanel, TopGroup, useTone } from "../components/ui";
import { Fragment } from "react";
import { applyFilter, byPct, byPctAsc, groupRec, record, views, type Rec, type View } from "../lib/stats";
import { useKeepScroll, useListKeys, usePageState } from "../lib/pageState";
import { useTeam } from "../lib/store";
import { Section, SeriesList } from "./Maps";

export function BansPage() {
  const { data, cfg, filter } = useTeam();
  const vs = useMemo(() => applyFilter(views(data, cfg), filter, cfg), [data, cfg, filter]);
  const ours = [...groupRec(vs, (v) => v.g.ourBan || null).entries()].map(([hero, rec]) => ({ hero, rec })).sort(byPct);
  const theirs = [...groupRec(vs, (v) => v.g.theirBan || null).entries()].map(([hero, rec]) => ({ hero, rec })).sort(byPctAsc);
  const [sel, setSel] = usePageState<string | null>("bans.sel", null);
  const pick = (k: string) => setSel(sel === k ? null : k);
  const [side, hero] = sel ? [sel.slice(0, sel.indexOf(":")) as Side, sel.slice(sel.indexOf(":") + 1)] : ["us" as Side, ""];
  const picked = sel ? vs.filter((v) => (side === "us" ? v.g.ourBan : v.g.theirBan) === hero) : [];
  // A ban the filters leave out closes its panel.
  const open = !!sel && record(picked).n > 0;
  const roleOf = new Map(cfg.heroes.map((h) => [h.name, h.role]));
  const usGroups = byRole(ours, roleOf), themGroups = byRole(theirs, roleOf);
  const ids = [["us", usGroups], ["them", themGroups]].flatMap(([k, gs]) => (gs as Group[]).flatMap((g) => g.rows.map((r) => `${k}:${r.hero}`)));
  useListKeys({ ids, sel, onSelect: setSel, onEsc: () => setSel(null) });
  return (
    <>
      <PageHead title="Bans" />
      <FilterBar />
      <div className="flex min-h-0 flex-1">
        <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-[minmax(0,1fr)] items-start gap-4">
          <BanTable side="us" sub="Best win % first" groups={usGroups} sel={sel} onPick={pick} />
          <BanTable side="them" sub="Worst win % first" groups={themGroups} sel={sel} onPick={pick} />
        </div>
        <SidePanel open={open} width={440}>
          {open && <BanPanel key={sel} side={side} hero={hero} vs={picked} onClose={() => setSel(null)} />}
        </SidePanel>
      </div>
    </>
  );
}

type Side = "us" | "them";
type Row = { hero: string; rec: Rec };
type Group = { role: Role | ""; rows: Row[] };
const byRole = (rows: Row[], roleOf: Map<string, Role>): Group[] =>
  (["T", "D", "S", ""] as (Role | "")[]).map((role) => ({ role, rows: rows.filter((r) => (roleOf.get(r.hero) ?? "") === role) })).filter((g) => g.rows.length);

/** One hero's bans by one side: our record on each map with it banned, and the series behind it. */
function BanPanel({ side, hero, vs, onClose }: { side: Side; hero: string; vs: View[]; onClose: () => void }) {
  const maps = [...groupRec(vs, (v) => v.g.map).entries()].map(([map, rec]) => ({ map, rec })).sort(byPct);
  const rec = record(vs);
  return (
    <Card className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className={side === "us" ? "bg-us-bg" : "bg-them-bg"}>
        <PanelHead
          title={<span className="flex items-center gap-2.5"><Portrait hero={hero} size={38} /><span className="flex flex-col gap-1"><span className="text-[16px] leading-tight font-semibold">{hero}</span><span className="flex items-center gap-1.5 text-[12px] text-sub"><Ban size={12} /><RecText rec={rec} /><Pct rec={rec} /></span></span></span>}
          onClose={onClose}
        />
      </div>
      <div className="scroll-y min-h-0 flex-1">
        <Section title="By map" sub="with this ban">
          {maps.length ? (
            <TopGroup recs={maps.map((m) => m.rec)}>
              {maps.map((m) => (
                <div key={m.map} className="grid h-7 grid-cols-[minmax(0,1fr)_auto_64px] items-center gap-2">
                  <MapTag map={m.map} />
                  <RecText rec={m.rec} className="text-[12px]" />
                  <Pct rec={m.rec} className="text-right" />
                </div>
              ))}
            </TopGroup>
          ) : <Nothing />}
        </Section>
        {vs.length > 0 && <SeriesList vs={vs} maps />}
      </div>
    </Card>
  );
}

function BanTable({ side, sub, groups, sel, onPick }: { side: Side; sub: string; groups: Group[]; sel: string | null; onPick: (key: string) => void }) {
  const tone = useTone();
  const scroll = useKeepScroll<HTMLDivElement>(`bans.${side}`);
  return (
    <Card className="flex max-h-full min-h-0 flex-col overflow-hidden">
      {/* The tint says whose bans these are: blue = ours, orange = theirs. */}
      <CardHead
        title={<span className="flex items-center gap-1.5"><Ban size={15} />Bans</span>}
        sub={sub}
        className={cx("border-b", side === "us" ? "border-us-line bg-us-bg" : "border-them-line bg-them-bg")}
      />
      <div ref={scroll} className="scroll-fit min-h-0">
        <table className="t">
          <colgroup><col style={{ width: "37%" }} /><col style={{ width: "35%" }} /><col style={{ width: "28%" }} /></colgroup>
          <thead><tr><th>Hero</th><th className="n">Record</th><th className="n">Win %</th></tr></thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g.role || "other"}>
                <tr>
                  <td colSpan={3} className="!h-8 bg-bg/60 !text-[12px] font-semibold text-fg2">
                    <span className="flex items-center gap-1.5">
                      {g.role && <RoleIcon role={g.role} size={14} />}
                      {g.role ? ROLE_NAMES[g.role] : "Other"}
                      <span className="font-normal text-faint">{g.rows.reduce((a, r) => a + r.rec.n, 0)} bans</span>
                    </span>
                  </td>
                </tr>
                <TopGroup recs={g.rows.map((r) => r.rec)}>
                {g.rows.map((r) => (
                  <tr key={r.hero} data-item={`${side}:${r.hero}`} onClick={() => onPick(`${side}:${r.hero}`)} className={cx("click", sel === `${side}:${r.hero}` && "sel", tone(r.rec) === "faint" && "text-faint")}>
                    <td><HeroCell hero={r.hero} /></td>
                    <td className="n"><RecText rec={r.rec} /></td>
                    <td className="n"><Pct rec={r.rec} /></td>
                  </tr>
                ))}
                </TopGroup>
              </Fragment>
            ))}
            {!groups.length && <tr><td colSpan={3} className="!h-20 text-center text-[12px] text-faint">{NOTHING}</td></tr>}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
