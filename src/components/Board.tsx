import { useEffect, useRef, type CSSProperties } from "react";
import { useTeam } from "../lib/store";
import { byPct, enemyHeroes, fmtRec, groupRec, record, type Flag, type Rec, type View } from "../lib/stats";
import { ROLE_NAMES } from "../lib/defaults";
import type { ModeDef, Role } from "../lib/types";
import { ModeIcon, Portrait, RoleIcon, useArtOf } from "./art";
import { cx, Empty, FitName, NOTHING, Pct, RecText, SectionTitle, TopGroup, ALWAYS_PLAYED, SEL_TILE, toneTile, useTone } from "./ui";

/** One map: name, win % and record on a tile outlined by result. Same tile on every page. */
function MapTile({ map, rec, flags, active, onClick }: { map: string; rec: Rec; flags: Flag[]; active: boolean; onClick: () => void }) {
  const tn = useTone()(rec);
  const art = useArtOf()(map);
  return (
    <button
      type="button"
      data-item={map}
      onClick={onClick}
      style={art.style}
      title={flags.length ? `${map} · Worth a look: ${flags.map((f) => f.text).join(", ")}` : map}
      className={cx("lift press flex h-[50px] flex-col justify-center gap-0.5 rounded-lg border px-2 py-1 text-left", toneTile[tn], art.className, active && SEL_TILE)}
    >
      <span className="flex items-center gap-1">
        <FitName name={map} className={cx("font-medium", tn === "faint" && "text-sub")} />
        <Pct rec={rec} />
      </span>
      <span className="flex items-center gap-2 text-[11px]">
        <span className="min-w-0 flex-1 truncate font-medium text-bad">
          {flags.length ? `${flags[0].short}${flags.length > 1 ? ` +${flags.length - 1}` : ""}` : ""}
        </span>
        <RecText rec={rec} />
      </span>
    </button>
  );
}

const NO_FLAGS: Flag[] = [];
/** Modes and their maps in view, best first. Nothing unplayed is listed. */
export function boardColumns(vs: View[], modes: ModeDef[]) {
  return modes.map((mode) => {
    const list = vs.filter((v) => v.mode === mode.name && v.g.result);
    const maps = new Map<string, View[]>();
    for (const v of list) { if (!maps.has(v.g.map)) maps.set(v.g.map, []); maps.get(v.g.map)!.push(v); }
    return { mode, rec: record(list), tiles: [...maps].map(([map, l]) => ({ map, list: l, rec: record(l) })).sort(byPct) };
  }).filter((c) => c.tiles.length);
}

/** Column per mode, a tile per map played. Click a tile to pick it, click again to clear. */
export function ModeBoard({ vs, sel, onPick, flagsOf }: { vs: View[]; sel: string | null; onPick: (map: string | null) => void; flagsOf?: (list: View[]) => Flag[] }) {
  const { cfg } = useTeam();
  const columns = boardColumns(vs, cfg.modes);
  if (!columns.length) return <Empty>{NOTHING}</Empty>;
  return (
    // Control is always played (every series opens on it), so its header never gets the highlight.
    <TopGroup recs={columns.filter((c) => c.mode.name !== ALWAYS_PLAYED).map((c) => c.rec)}>
      {/* Smallest window with the sidebar and a panel both open: three columns, so names still fit. */}
      <div className="@container">
      <div className={cx("grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-3", columns.length > 3 && "@max-[560px]:grid-cols-3")} style={{ "--cols": columns.length } as CSSProperties}>
        {columns.map((c) => (
          <div key={c.mode.name} className="flex min-w-0 flex-col gap-2">
            <div className="flex h-[40px] flex-col justify-center border-b border-line pb-2 leading-tight">
              <div className="flex items-center gap-[5px]">
                <ModeIcon mode={c.mode.name} size={20} />
                <span className="min-w-0 flex-1 truncate font-semibold">{c.mode.name}</span>
                <Pct rec={c.rec} noTop={c.mode.name === ALWAYS_PLAYED} />
              </div>
              <div className="flex justify-end"><RecText rec={c.rec} className="text-[11px]" /></div>
            </div>
            <TopGroup recs={c.tiles.map((t) => t.rec)}>
              {c.tiles.map((t) => (
                <MapTile key={t.map} map={t.map} rec={t.rec} flags={flagsOf?.(t.list) ?? NO_FLAGS} active={sel === t.map} onClick={() => onPick(sel === t.map ? null : t.map)} />
              ))}
            </TopGroup>
          </div>
        ))}
      </div>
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
                <Pct rec={e.rec} className="text-[13px]" />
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
export function AgainstHead({ title, order, map, onClear }: { title: string; order?: string; map: string | null; onClear: () => void }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (map) ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, [map]);
  return (
    <span ref={ref} className="flex h-6 shrink-0 scroll-mt-2 items-center gap-2 text-[12px] text-sub">
      <SectionTitle title={title} order={order} />
      {map && (
        <button type="button" onClick={onClear} title="Show all maps" className="inline-flex h-6 items-center gap-1 rounded-full border border-line bg-muted px-2 text-[11px] font-medium text-fg2 hover:bg-card">
          on {map} <span aria-hidden="true" className="text-sub">✕</span>
        </button>
      )}
      {!map && <span className="text-[11px] text-faint">{order ? "· " : ""}pick a map above to narrow</span>}
    </span>
  );
}
