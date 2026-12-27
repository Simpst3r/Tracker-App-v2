import { Ban } from "lucide-react";
import { useMemo } from "react";
import { HeroCell, RoleIcon } from "../components/art";
import { ROLE_NAMES } from "../lib/defaults";
import type { Role } from "../lib/types";
import { FilterBar } from "../components/FilterBar";
import { Card, NOTHING, CardHead, cx, PageHead, Pct, RecText, TopGroup, useTone } from "../components/ui";
import { Fragment } from "react";
import { applyFilter, byPct, byPctAsc, groupRec, views, type Rec } from "../lib/stats";
import { useKeepScroll } from "../lib/pageState";
import { useTeam } from "../lib/store";

export function BansPage() {
  const { data, cfg, filter } = useTeam();
  const vs = useMemo(() => applyFilter(views(data, cfg), filter, cfg), [data, cfg, filter]);
  const ours = [...groupRec(vs, (v) => v.g.ourBan || null).entries()].map(([hero, rec]) => ({ hero, rec })).sort(byPct);
  const theirs = [...groupRec(vs, (v) => v.g.theirBan || null).entries()].map(([hero, rec]) => ({ hero, rec })).sort(byPctAsc);
  return (
    <>
      <PageHead title="Bans" />
      <FilterBar />
      <div className="grid min-h-0 flex-1 grid-cols-2 items-start gap-4">
        <BanTable side="us" sub="Best win % first" rows={ours} />
        <BanTable side="them" sub="Worst win % first" rows={theirs} />
      </div>
    </>
  );
}

function BanTable({ side, sub, rows }: { side: "us" | "them"; sub: string; rows: { hero: string; rec: Rec }[] }) {
  const tone = useTone();
  const scroll = useKeepScroll<HTMLDivElement>(`bans.${side}`);
  const { cfg } = useTeam();
  const roleOf = new Map(cfg.heroes.map((h) => [h.name, h.role]));
  const groups = (["T", "D", "S"] as (Role | "")[]).concat("").map((role) => ({ role, rows: rows.filter((r) => (roleOf.get(r.hero) ?? "") === role) })).filter((g) => g.rows.length);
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
          <colgroup><col /><col style={{ width: 90 }} /><col style={{ width: 120 }} /><col style={{ width: 80 }} /></colgroup>
          <thead><tr><th>Hero</th><th className="n">Times</th><th className="n">Record</th><th className="n">Win %</th></tr></thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g.role || "other"}>
                <tr>
                  <td colSpan={4} className="!h-8 bg-bg/60 !text-[12px] font-semibold text-fg2">
                    <span className="flex items-center gap-1.5">
                      {g.role && <RoleIcon role={g.role} size={14} />}
                      {g.role ? ROLE_NAMES[g.role] : "Other"}
                      <span className="font-normal text-faint">{g.rows.reduce((a, r) => a + r.rec.n, 0)} bans</span>
                    </span>
                  </td>
                </tr>
                <TopGroup recs={g.rows.map((r) => r.rec)}>
                {g.rows.map((r) => (
                  <tr key={r.hero} className={cx(tone(r.rec) === "faint" && "text-faint")}>
                    <td><HeroCell hero={r.hero} /></td>
                    <td className="n">{r.rec.n}</td>
                    <td className="n"><RecText rec={r.rec} /></td>
                    <td className="n"><Pct rec={r.rec} /></td>
                  </tr>
                ))}
                </TopGroup>
              </Fragment>
            ))}
            {!rows.length && <tr><td colSpan={4} className="!h-20 text-center text-[12px] text-faint">{NOTHING}</td></tr>}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
