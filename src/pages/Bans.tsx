import { useMemo } from "react";
import { HeroCell } from "../components/art";
import { FilterBar } from "../components/FilterBar";
import { Card, CardHead, cx, PageHead, Pct, RecText, useTone } from "../components/ui";
import { applyFilter, byPct, byPctAsc, groupRec, views, type Rec } from "../lib/stats";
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
        <BanTable title="Our bans" sub="Best win % first" rows={ours} />
        <BanTable title="Their bans" sub="Worst win % first" rows={theirs} />
      </div>
    </>
  );
}

function BanTable({ title, sub, rows }: { title: string; sub: string; rows: { hero: string; rec: Rec }[] }) {
  const tone = useTone();
  return (
    <Card className="flex max-h-full min-h-0 flex-col overflow-hidden">
      <CardHead title={title} sub={sub} />
      <div className="scroll-y min-h-0">
        <table className="t">
          <colgroup><col /><col style={{ width: 90 }} /><col style={{ width: 120 }} /><col style={{ width: 80 }} /></colgroup>
          <thead><tr><th>Hero</th><th className="n">Times</th><th className="n">Record</th><th className="n">Win %</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.hero} className={cx(tone(r.rec) === "faint" && "text-faint")}>
                <td><HeroCell hero={r.hero} /></td>
                <td className="n">{r.rec.n}</td>
                <td className="n"><RecText rec={r.rec} /></td>
                <td className="n"><Pct rec={r.rec} /></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="!h-20 text-center text-faint">No bans entered</td></tr>}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
