import { useEffect, useRef } from "react";
import { useTeam } from "../lib/store";
import { byPct, enemyHeroes, fmtRec, groupRec, pct, record, type Rec, type View } from "../lib/stats";
import { ROLE_NAMES } from "../lib/defaults";
import type { Role } from "../lib/types";
import { ModeIcon, Portrait, RoleIcon, useArtOf } from "./art";
import { cx, Empty, NOTHING, Pct, RecText, TopGroup, ALWAYS_PLAYED, toneText, toneTile, useTone } from "./ui";

/** Column per mode, a tinted tile per map played. Click a tile to pick it, click again to clear. */
export function ModeBoard({ vs, sel, onPick }: { vs: View[]; sel?: string | null; onPick?: (map: string | null) => void }) {
  const { cfg } = useTeam();
  const tone = useTone();
  const artOf = useArtOf();
  // Modes with no games in view are left out entirely.
  const modes = cfg.modes.filter((m) => vs.some((v) => v.mode === m.name));
  if (!modes.length) return <Empty className="text-[12px]">{NOTHING}</Empty>;
  return (
    <TopGroup recs={modes.filter((m) => m.name !== ALWAYS_PLAYED).map((m) => record(vs.filter((v) => v.mode === m.name)))}>
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${modes.length}, minmax(0, 1fr))` }}>
      {modes.map((m) => {
        const list = vs.filter((v) => v.mode === m.name);
        const rec = record(list);
        const tiles = [...groupRec(list, (v) => v.g.map).entries()].map(([map, r]) => ({ map, rec: r })).sort(byPct);
        return (
          <div key={m.name} className="flex min-w-0 flex-col gap-2">
            <div className="flex h-[40px] flex-col justify-center border-b border-line pb-2 leading-tight">
              <div className="flex items-center gap-2">
                <ModeIcon mode={m.name} size={22} />
                <span className="min-w-0 flex-1 truncate font-semibold">{m.name}</span>
                <Pct rec={rec} className="shrink-0" />
              </div>
              <div className="flex justify-end"><RecText rec={rec} noTop={m.name === ALWAYS_PLAYED} className="text-[11px]" /></div>
            </div>
            <TopGroup recs={tiles.map((t) => t.rec)}>
            {tiles.map((t) => {
              const tn = tone(t.rec);
              const Tag = onPick ? "button" : "div";
              const art = artOf(t.map);
              return (
                <Tag
                  key={t.map}
                  {...(onPick ? { type: "button" as const, onClick: () => onPick(sel === t.map ? null : t.map) } : {})}
                  style={art.style}
                  className={cx(
                    art.className,
                    "flex h-[46px] flex-col justify-center gap-0.5 rounded-lg border px-2.5 py-1 text-left",
                    toneTile[tn],
                    sel === t.map && "ring-2 ring-primary",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className={cx("min-w-0 flex-1 truncate font-medium", tn === "faint" && "text-sub")}>{t.map}</span>
                    <span className={cx("shrink-0 font-semibold", toneText[tn])}>{pct(t.rec)}%</span>
                  </span>
                  <span className="flex justify-end"><RecText rec={t.rec} className="text-[11px]" /></span>
                </Tag>
              );
            })}
            </TopGroup>
          </div>
        );
      })}
    </div>
    </TopGroup>
  );
}

type Item = { hero: string; rec: Rec };

/** Every enemy hero faced, grouped by role, best first in each. */
export function MatchupGrid({ vs }: { vs: View[] }) {
  const { cfg } = useTeam();
  const tone = useTone();
  const roleOf = new Map(cfg.heroes.map((h) => [h.name, h.role]));
  const list: Item[] = [...groupRec(vs, (v) => enemyHeroes(v.g)).entries()].map(([hero, rec]) => ({ hero, rec })).sort(byPct);
  if (!list.length) return <Empty className="text-[12px]">{NOTHING}</Empty>;
  const groups: { role: Role | ""; items: Item[] }[] = (["T", "D", "S"] as Role[]).map((role) => ({ role, items: list.filter((e) => roleOf.get(e.hero) === role) }));
  const other = list.filter((e) => !roleOf.has(e.hero));
  if (other.length) groups.push({ role: "", items: other });
  return (
    <div className="flex flex-col gap-3">
      {groups.filter((g) => g.items.length).map((g) => (
        <div key={g.role || "other"} className="flex flex-col gap-1.5">
          <span className="flex h-5 items-center gap-1.5 text-[12px] font-medium text-fg2">
            {g.role && <RoleIcon role={g.role} size={14} />}
            {g.role ? ROLE_NAMES[g.role] : "Other"}
            <span className="font-normal text-faint">{g.items.length}</span>
          </span>
          <TopGroup recs={g.items.map((e) => e.rec)}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-2">
            {g.items.map((e) => (
              <div key={e.hero} title={`${e.hero} · ${fmtRec(e.rec)}`} className={cx("flex flex-col items-center gap-0.5 rounded-lg border py-1.5", toneTile[tone(e.rec)])}>
                <Portrait hero={e.hero} size={32} />
                <span className={cx("text-[12px] font-semibold", toneText[tone(e.rec)])}>{pct(e.rec)}%</span>
                <RecText rec={e.rec} className="text-[10px]" />
              </div>
            ))}
          </div>
          </TopGroup>
        </div>
      ))}
    </div>
  );
}

/** Label for an "against" section, with the map filter and a clear button. */
export function AgainstHead({ title, map, onClear }: { title: string; map: string | null; onClear: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (map) ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [map]);
  return (
    <span ref={ref} className="flex h-6 scroll-mt-2 items-center gap-2 text-[12px] text-sub">
      {title}
      {map && (
        <button type="button" onClick={onClear} title="Show all maps" className="inline-flex h-6 items-center gap-1 rounded-full border border-line bg-muted px-2 text-[11px] font-medium text-fg2 hover:bg-card">
          on {map} <span aria-hidden="true" className="text-sub">✕</span>
        </button>
      )}
      {!map && <span className="text-faint">· pick a map above to narrow</span>}
    </span>
  );
}
