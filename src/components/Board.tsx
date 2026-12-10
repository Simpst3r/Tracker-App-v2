import { useTeam } from "../lib/store";
import { byPct, enemyHeroes, fmtRec, groupRec, pct, record, type Rec, type View } from "../lib/stats";
import { ModeIcon, Portrait } from "./art";
import { cx, Empty, Pct, RecText, toneText, toneTile, useTone } from "./ui";

/** Column per mode, a tinted tile per map played. */
export function ModeBoard({ vs }: { vs: View[] }) {
  const { cfg } = useTeam();
  const tone = useTone();
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cfg.modes.length}, minmax(0, 1fr))` }}>
      {cfg.modes.map((m) => {
        const list = vs.filter((v) => v.mode === m.name);
        const rec = record(list);
        const tiles = [...groupRec(list, (v) => v.g.map).entries()].map(([map, r]) => ({ map, rec: r })).sort(byPct);
        return (
          <div key={m.name} className="flex min-w-0 flex-col gap-2">
            <div className="flex h-[42px] items-center gap-2 border-b border-line pb-2">
              <ModeIcon mode={m.name} size={22} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{m.name}</span>
                <RecText rec={rec} className="text-[11px]" />
              </div>
              <Pct rec={rec} />
            </div>
            {tiles.map((t) => {
              const tn = tone(t.rec);
              return (
                <div key={t.map} className={cx("flex h-[48px] flex-col justify-center rounded-lg border px-2.5", toneTile[tn])}>
                  <span className={cx("truncate font-medium", tn === "faint" && "text-sub")}>{t.map}</span>
                  <span className="flex items-center justify-between text-[11px]">
                    <span className="text-sub">{fmtRec(t.rec)}</span>
                    <span className={cx("font-semibold", toneText[tn])}>{pct(t.rec)}%</span>
                  </span>
                </div>
              );
            })}
            {!tiles.length && <span className="py-2 text-center text-[12px] text-faint">–</span>}
          </div>
        );
      })}
    </div>
  );
}

/** Every enemy hero faced, as a portrait grid with our record. */
export function MatchupGrid({ vs, items }: { vs?: View[]; items?: { hero: string; rec: Rec }[] }) {
  const tone = useTone();
  const list = items ?? [...groupRec(vs ?? [], (v) => enemyHeroes(v.g)).entries()].map(([hero, rec]) => ({ hero, rec })).sort(byPct);
  if (!list.length) return <Empty>No enemy heroes entered</Empty>;
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
      {list.map((e) => (
        <div key={e.hero} title={`${e.hero} · ${fmtRec(e.rec)}`} className={cx("flex flex-col items-center gap-0.5 rounded-lg border py-1.5", toneTile[tone(e.rec)])}>
          <Portrait hero={e.hero} size={32} />
          <span className={cx("text-[12px] font-semibold", toneText[tone(e.rec)])}>{pct(e.rec)}%</span>
          <span className="text-[10px] text-sub">{fmtRec(e.rec)}</span>
        </div>
      ))}
    </div>
  );
}
