import { FALLBACK_GLYPH, MODE_GLYPHS, ROLE_GLYPHS, ROLE_NAMES, shortMap } from "../lib/defaults";
import { useStore } from "../lib/store";
import type { Role } from "../lib/types";
import { cx } from "./ui";

export function initials(name: string): string {
  const w = name.split(/[\s.:]+/).filter(Boolean);
  if (!w.length) return "?";
  return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase();
}

function Glyph({ d, size, color, width = 2.2 }: { d: string; size: number; color: string; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={d} />
    </svg>
  );
}

export function useMode(name: string) {
  const { cfg } = useStore();
  return cfg.modes.find((m) => m.name === name);
}

export function useMapDef(name: string) {
  const { cfg } = useStore();
  return cfg.maps.find((m) => m.name === name);
}

/** Mode icon. `solid` = white glyph on the mode color (used in map tags). */
export function ModeIcon({ mode, size = 22, solid = false }: { mode: string; size?: number; solid?: boolean }) {
  const m = useMode(mode);
  const color = m?.color ?? "#71717a";
  if (m?.icon)
    return <img src={m.icon} alt={mode} title={mode} className="shrink-0 rounded-md object-contain" style={{ width: size, height: size }} />;
  const d = MODE_GLYPHS[mode] ?? FALLBACK_GLYPH;
  return (
    <span
      title={mode}
      className="inline-flex shrink-0 items-center justify-center rounded-md border"
      style={{ width: size, height: size, color: solid ? "#fff" : color, background: solid ? color : "var(--card)", borderColor: color }}
    >
      <Glyph d={d} size={Math.round(size * 0.64)} color="currentColor" width={solid ? 2.4 : 2.2} />
    </span>
  );
}

export function RoleIcon({ role, size = 16, className }: { role: Role | ""; size?: number; className?: string }) {
  const { cfg } = useStore();
  if (!role) return <span style={{ width: size }} className="shrink-0" />;
  const img = cfg.roleIcons[role];
  if (img) return <img src={img} alt={ROLE_NAMES[role]} title={ROLE_NAMES[role]} className={cx("shrink-0 object-contain", className)} style={{ width: size, height: size }} />;
  return (
    <span title={ROLE_NAMES[role]} className={cx("inline-flex shrink-0 text-sub", className)}>
      <Glyph d={ROLE_GLYPHS[role]} size={size} color="currentColor" />
    </span>
  );
}

export function Portrait({ hero, size = 24, className, dim }: { hero: string; size?: number; className?: string; dim?: boolean }) {
  const { cfg } = useStore();
  const h = cfg.heroes.find((x) => x.name === hero);
  const style = { width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.36)) };
  if (h?.portrait)
    return <img src={h.portrait} alt={hero} title={hero} className={cx("shrink-0 rounded-md object-cover", dim && "opacity-40", className)} style={style} />;
  return (
    <span title={hero} style={style} className={cx("inline-flex shrink-0 items-center justify-center rounded-md bg-portrait font-bold text-fg2", dim && "opacity-40", className)}>
      {initials(hero)}
    </span>
  );
}

export function HeroCell({ hero, size = 24 }: { hero: string; size?: number }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Portrait hero={hero} size={size} />
      <span className="truncate">{hero}</span>
    </span>
  );
}

/** Small tinted tile with map initials (or art when set). */
export function MapChip({ map, w = 34, h = 24, result }: { map: string; w?: number; h?: number; result?: string }) {
  const def = useMapDef(map);
  const mode = useMode(def?.mode ?? "");
  const c = mode?.color ?? "#71717a";
  const ring = result === "W" ? "var(--good)" : result === "L" ? "var(--bad)" : result === "D" ? "var(--faint)" : undefined;
  return (
    <span
      title={`${map}${result ? ` · ${result}` : ""}`}
      className="relative inline-flex shrink-0 items-center justify-center rounded-[5px] border text-[9px] font-bold"
      style={{ width: w, height: h, background: `${c}1f`, color: c, borderColor: `${c}55` }}
    >
      {initials(map)}
      {ring && <span className="absolute right-[2px] bottom-[2px] left-[2px] h-[2px] rounded" style={{ background: ring }} />}
    </span>
  );
}

/** Short map name chip tinted by result, with the mode icon. */
export function MapPill({ map, result, icon = true, tight }: { map: string; result?: string; icon?: boolean; tight?: boolean }) {
  const def = useMapDef(map);
  const tone =
    result === "W" ? "border-good-line bg-good-bg text-good"
    : result === "L" ? "border-bad-line bg-bad-bg text-bad"
    : result === "D" ? "border-line bg-muted text-fg2"
    : "border-dashed border-line bg-card text-sub";
  return (
    <span
      title={`${map || "No map"}${result ? ` · ${result}` : ""}`}
      className={cx("inline-flex h-[22px] shrink-0 items-center gap-1 rounded-md border pr-1.5 text-[11px] font-medium whitespace-nowrap", icon ? "pl-[3px]" : tight ? "pl-1" : "pl-1.5", tight && "!pr-1", tone)}
    >
      {icon && def && <ModeIcon mode={def.mode} size={15} solid />}
      {map ? shortMap(map, def) : "–"}
    </span>
  );
}

/** Map name with a solid mode badge. */
export function MapTag({ map, className }: { map: string; className?: string }) {
  const def = useMapDef(map);
  return (
    <span className={cx("inline-flex min-w-0 items-center gap-2 font-medium", className)}>
      <ModeIcon mode={def?.mode ?? ""} size={18} solid />
      <span className="truncate">{map}</span>
    </span>
  );
}

/** Loading-screen art banner, striped placeholder when none set. */
export function MapBanner({ map, className, children }: { map: string; className?: string; children?: React.ReactNode }) {
  const def = useMapDef(map);
  return (
    <div
      className={cx("relative overflow-hidden", className)}
      style={{
        background: def?.art
          ? `linear-gradient(90deg, rgba(24,24,27,.85), rgba(24,24,27,.25)), url(${def.art}) center/cover`
          : "linear-gradient(90deg, rgba(24,24,27,.85), rgba(24,24,27,.35)), repeating-linear-gradient(135deg,#a1a1aa 0 6px,#d4d4d8 6px 12px)",
      }}
    >
      {children}
    </div>
  );
}
