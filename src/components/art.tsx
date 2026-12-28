import { useMemo } from "react";
import { FALLBACK_GLYPH, MODE_GLYPHS, ROLE_GLYPHS, ROLE_NAMES } from "../lib/defaults";
import { useStore } from "../lib/store";
import type { Role } from "../lib/types";
import { cx } from "./ui";

/** "Esports Team A" → "ETA", "Faceit League Season 6" → "FLS6", "OWCS Open" → "OWCSO": first letters,
 *  with numbers and words already in capitals kept whole. One word keeps its first letters. */
export function abbreviate(name: string, max = 6): string {
  const w = name.normalize("NFC").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (w.length <= 1) return (w[0] ?? "").slice(0, (w[0] ?? "").length <= 5 ? 5 : 4).toUpperCase();
  const part = (x: string) => (/^\p{N}+$/u.test(x) || (x.length <= 4 && x.length > 1 && x === x.toUpperCase()) ? x : x[0].toUpperCase());
  const full = w.map(part).join("");
  if (full.length <= max) return full;
  // Too long: the end tells teams and seasons apart ("… B", "… Season 12"), so keep the start and the end.
  const last = w.slice(-1).map(part).join("");
  return `${full.slice(0, Math.max(1, max - last.length))}${last}`.slice(0, max + 1);
}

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

/** Map art behind a tile, when "Map art on tiles" is on in Settings and the map has art. */
export function useTileArt(name: string) {
  return useArtOf()(name);
}
/** Same as useTileArt, for lists: returns a lookup to call per map. */
export function useArtOf() {
  const { cfg } = useStore();
  return (name: string): { style?: React.CSSProperties; className: string; on: boolean } => {
    const i = cfg.mapArtTiles ? cfg.maps.findIndex((m) => m.name === name && m.art) : -1;
    return i < 0 ? { className: "", on: false } : { className: `on-art art-tile art-${i}`, on: true };
  };
}

/** Short blob address for an image stored as a data URL. Every element that shows map art copies the address
 *  into its style, and with the image itself in there the first map picker took several times longer to open. */
const blobs = new Map<string, { url: string; img: HTMLImageElement }>();
function shortUrl(data: string): string {
  const m = /^data:([^;,]+);base64,(.*)$/s.exec(data);
  if (!m) return data;
  let b = blobs.get(data);
  if (!b) {
    try {
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] }));
      const img = new Image(); // kept, so the picture is already loaded when a tile first shows it
      img.src = url;
      blobs.set(data, (b = { url, img }));
    } catch { return data; }
  }
  return b.url;
}

/** One style sheet holds every map's art, written once per config change. Tiles and banners only carry a class,
 *  so React never diffs or re-parses the large image data while pages open or panels slide. */
export function ArtStyles() {
  const { cfg } = useStore();
  const css = useMemo(() => cfg.maps.map((m, i) => (m.art ? `.art-${i}{--art:url("${shortUrl(m.art)}")}` : "")).join(""), [cfg.maps]);
  return <style>{css}</style>;
}
const artClass = (maps: { name: string; art?: string }[], name: string) => {
  const i = maps.findIndex((m) => m.name === name && m.art);
  return i < 0 ? "" : `art-${i}`;
};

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
    return <img src={h.portrait} alt={hero} title={hero} decoding="sync" draggable={false} className={cx("shrink-0 rounded-md object-cover", dim && "opacity-40", className)} style={style} />;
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

/** Map name with a solid mode badge. */
export function MapTag({ map, className }: { map: string; className?: string }) {
  const def = useMapDef(map);
  return (
    <span className={cx("flex min-w-0 items-center gap-2 font-medium", className)}>
      <ModeIcon mode={def?.mode ?? ""} size={18} solid />
      <span className="truncate">{map}</span>
    </span>
  );
}

/** Loading-screen art banner, striped placeholder when none set. */
export function MapBanner({ map, className, children }: { map: string; className?: string; children?: React.ReactNode }) {
  const { cfg } = useStore();
  const art = artClass(cfg.maps, map);
  return <div className={cx("relative overflow-hidden", art ? `art-banner ${art}` : "art-none", className)}>{children}</div>;
}
