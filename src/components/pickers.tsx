import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMemo, useState, type FocusEventHandler, type ReactNode, type RefObject } from "react";
import { useStore } from "../lib/store";
import { fmtRec, groupRec, views, type Rec } from "../lib/stats";
import type { Role } from "../lib/types";
import { ROLE_NAMES, shortMap } from "../lib/defaults";
import { MapBanner, MapTag, ModeIcon, Portrait, RoleIcon } from "./art";
import { cx, Input, onPress, Pct, Popover } from "./ui";

/** Every hero and map picker is the same size whatever tab is open, so nothing jumps when switching. */
export const PICKER_W = "w-[400px]";
export const PICKER_H = "h-[300px]";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Hero selector. Opens on the box's role (tabs switch role or show All, grouped by role).
 *  Typing is optional: it searches every role, and Enter picks the first match. */
export function HeroPicker({ open, onClose, onPick, role, onRemove, className }: {
  open: boolean; onClose: () => void; onPick: (hero: string) => void; role?: Role | ""; onRemove?: () => void; className?: string;
}) {
  const { cfg } = useStore();
  const [q, setQ] = useState("");
  const [r, setR] = useState<Role | "">(role ?? "");
  const list = useMemo(() => {
    const n = norm(q);
    return cfg.heroes.filter((h) => (n ? true : !r || h.role === r) && norm(h.name).includes(n));
  }, [cfg.heroes, q, r]);
  const groups = (["T", "D", "S"] as const).map((x) => ({ role: x, heroes: list.filter((h) => h.role === x) })).filter((g) => g.heroes.length);
  const close = () => { setQ(""); onClose(); };
  const pickHero = (h: string) => { onPick(h); close(); };
  return (
    <Popover open={open} onClose={close} className={cx(PICKER_W, className)}>
      <div className="flex items-center gap-2">
        <div className="flex shrink-0 gap-0.5 rounded-md bg-muted p-[2px]">
          {(["", "T", "D", "S"] as const).map((x) => (
            <button
              key={x}
              type="button"
              title={x ? ROLE_NAMES[x] : "All roles"}
              onClick={() => { setR(x); setQ(""); }}
              className={cx("flex h-[26px] items-center justify-center gap-1 rounded px-2 text-[12px]", r === x && !q ? "bg-card font-semibold shadow-sm" : "text-sub hover:text-fg")}
            >
              {x ? <RoleIcon role={x} size={14} /> : "All"}
            </button>
          ))}
        </div>
        <Input
          autoFocus
          placeholder="Type to search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && list[0]) { e.preventDefault(); pickHero(list[0].name); } }}
          className="h-[30px] min-w-0 flex-1 text-[12px]"
        />
      </div>
      <div className={cx("scroll-y mt-2 flex flex-col gap-2", PICKER_H)}>
        {groups.map((g) => (
          <div key={g.role} className="flex flex-col gap-1">
            {(groups.length > 1 || !r || q) && (
              <span className="flex items-center gap-1.5 px-0.5 text-[11px] font-medium text-sub"><RoleIcon role={g.role} size={12} />{ROLE_NAMES[g.role]}</span>
            )}
            <div className="grid grid-cols-8 gap-1">
              {g.heroes.map((h) => (
                <button
                  key={h.name}
                  type="button"
                  title={h.name}
                  onClick={() => pickHero(h.name)}
                  className={cx("rounded-md p-0.5 hover:bg-muted", q && h.name === list[0]?.name && "ring-2 ring-[color:var(--match)]")}
                >
                  <Portrait hero={h.name} size={36} />
                </button>
              ))}
            </div>
          </div>
        ))}
        {!list.length && <span className="py-3 text-center text-faint">No match</span>}
      </div>
      {onRemove && (
        <button type="button" onClick={() => { onRemove(); close(); }} className="mt-2 flex h-7 w-full items-center justify-center gap-1 rounded-md text-[12px] text-sub hover:bg-muted">
          <X size={13} />Remove
        </button>
      )}
    </Popover>
  );
}

/** Lineup picker: drawn over the other team's lineup box, same size as it. Shows only the slot's role.
 *  First pick = starting hero, the next picks are swaps (max in all); it stays open until closed.
 *  Without cover it opens under its trigger at a fixed size (comp swaps).
 *  Clicking a picked hero again takes it out. Portraits are sized so the biggest role (usually Damage)
 *  fits without scrolling, and every role uses that same size. */
export function LineupPicker({ open, onClose, role, title, heroes, onChange, cover, max = 3, className }: {
  open: boolean; onClose: () => void; role: Role; title: string; heroes: string[]; onChange: (heroes: string[]) => void;
  cover?: RefObject<HTMLElement | null>; max?: number; className?: string;
}) {
  const { cfg } = useStore();
  const most = Math.max(1, ...(["T", "D", "S"] as const).map((x) => cfg.heroes.filter((h) => h.role === x).length));
  const list = cfg.heroes.filter((h) => h.role === role);
  // Sized once, before the first paint, from the box it covers (or the fixed size), so nothing resizes after it appears.
  const rect = open ? cover?.current?.getBoundingClientRect() : undefined;
  const fit = useMemo(() => {
    const W = (rect?.width ?? 300) - 18, H = (rect?.height ?? 220) - 18 - 26, gap = 4, pad = 4;
    for (let size = 44; size >= 20; size--) {
      const cell = size + pad + gap;
      const cols = Math.max(1, Math.floor((W + gap) / cell));
      if (Math.ceil(most / cols) * cell - gap <= H) return { size, cols };
    }
    return { size: 20, cols: Math.max(1, Math.floor((W + gap) / 28)) };
  }, [rect?.width, rect?.height, most]);
  const toggle = (h: string) => {
    onChange(heroes.includes(h) ? heroes.filter((x) => x !== h) : [...heroes, h].slice(0, max));
  };
  return (
    <Popover open={open} onClose={onClose} cover={cover} className={cx("flex flex-col", !cover && "h-[220px] w-[300px]", className)}>
      <div className="flex h-[22px] shrink-0 items-center gap-1.5 px-0.5 text-[12px]">
        <RoleIcon role={role} size={13} />
        <span className="font-semibold">{title}</span>
        <span className="text-faint">{heroes.length === 0 ? (cover ? "Pick starting hero" : "Pick hero") : heroes.length < max ? "Add swaps" : "Full"}</span>
        <button type="button" onClick={onClose} title="Done (Esc)" className="ml-auto flex h-[22px] w-[22px] items-center justify-center rounded text-sub hover:bg-muted"><X size={13} /></button>
      </div>
      <div className="mt-1 min-h-0 flex-1">
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${fit.cols}, ${fit.size + 4}px)` }}>
          {list.map((h) => {
            const at = heroes.indexOf(h.name);
            const off = at < 0 && heroes.length >= max;
            return (
              <button
                key={h.name}
                type="button"
                title={at === 0 ? `${h.name} (start)` : at > 0 ? `${h.name} (swap)` : h.name}
                disabled={off}
                onClick={() => toggle(h.name)}
                className={cx("relative rounded-md p-0.5", at >= 0 ? "bg-[color:var(--match)]/15 ring-2 ring-[color:var(--match)]" : "hover:bg-muted", off && "opacity-30")}
              >
                <Portrait hero={h.name} size={fit.size} />
                {at >= 0 && (
                  <span className="absolute -top-1 -right-1 flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-[color:var(--match)] px-0.5 text-[9px] font-bold text-white">{at + 1}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </Popover>
  );
}

/** Map search, grouped by mode, in-pool maps only. */
export function MapPicker({ value, onPick, autoOpen = false }: { value: string; onPick: (m: string) => void; autoOpen?: boolean }) {
  const { cfg, data } = useStore();
  const [open, setOpen] = useState(autoOpen);
  // Our record on each map, all time, to help choose the next one.
  const recs = useMemo(() => (open && data ? groupRec(views(data, cfg), (v) => v.g.map) : new Map<string, Rec>()), [open, data, cfg]);
  const [q, setQ] = useState("");
  const [mode, setMode] = useState("");
  const groups = useMemo(() => {
    const n = norm(q);
    return cfg.modes.filter((m) => n || !mode || m.name === mode)
      // Map pool maps first; maps outside the pool stay pickable, faded at the end of their mode.
      .map((m) => {
        const maps = cfg.maps.filter((x) => x.mode === m.name && norm(x.name).includes(n));
        return { mode: m.name, maps: [...maps.filter((x) => x.inPool), ...maps.filter((x) => !x.inPool)] };
      })
      .filter((g) => g.maps.length);
  }, [cfg, q, mode, value]);
  const first = (groups.flatMap((g) => g.maps).find((m) => m.inPool) ?? groups[0]?.maps[0])?.name;
  const close = () => { setQ(""); setOpen(false); };
  const pick = (m: string) => { onPick(m); close(); };
  return (
    <div className="relative min-w-0 flex-1">
      <button
        type="button"
        {...onPress(() => setOpen(!open))}
        className="flex h-[34px] w-full max-w-[230px] items-center rounded-md border border-line bg-card px-2.5 text-left hover:bg-muted"
      >
        {value ? <MapTag map={value} /> : <span className="text-faint">Pick a map</span>}
      </button>
      {/* Same scheme as the hero selector: mode tabs (All groups by mode), map art tiles, optional typing. */}
      <Popover open={open} onClose={close} className={cx(PICKER_W, "top-10 left-0")}>
        <div className="flex items-center gap-2">
          <div className="flex shrink-0 gap-0.5 rounded-md bg-muted p-[2px]">
            {["", ...cfg.modes.map((m) => m.name)].map((x) => (
              <button
                key={x}
                type="button"
                title={x || "All modes"}
                onClick={() => { setMode(x); setQ(""); }}
                className={cx("flex h-[26px] items-center justify-center rounded px-2 text-[12px]", mode === x && !q ? "bg-card font-semibold shadow-sm" : "text-sub hover:text-fg")}
              >
                {x ? <ModeIcon mode={x} size={16} /> : "All"}
              </button>
            ))}
          </div>
          <Input
            autoFocus
            placeholder="Type to search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && first) { e.preventDefault(); pick(first); } }}
            className="h-[30px] min-w-0 flex-1 text-[12px]"
          />
        </div>
        <div className={cx("scroll-y mt-2 flex flex-col gap-2", PICKER_H)}>
          {groups.map((g) => (
            <div key={g.mode} className="flex flex-col gap-1">
              <span className="flex items-center gap-1.5 px-0.5 text-[11px] font-medium text-sub"><ModeIcon mode={g.mode} size={14} />{g.mode}</span>
              <div className="grid grid-cols-3 gap-1.5">
                {g.maps.map((m) => (
                  <button
                    key={m.name}
                    type="button"
                    title={m.inPool ? m.name : `${m.name} · not in map pool`}
                    onClick={() => pick(m.name)}
                    className={cx("rounded-md", recs.get(m.name) && "rated", !m.inPool && "opacity-40 grayscale hover:opacity-80", (m.name === value || (q && m.name === first)) && "ring-2 ring-[color:var(--match)]")}
                  >
                    <MapBanner map={m.name} className="flex h-[46px] items-end gap-1.5 rounded-md px-2 pb-1.5 hover:opacity-90">
                      <span className="min-w-0 flex-1 truncate text-left text-[12px] font-semibold text-white">{recs.get(m.name) ? shortMap(m.name, m) : m.name}</span>
                      {recs.get(m.name) && (
                        <span className="on-art flex shrink-0 flex-col items-end leading-[13px]">
                          <Pct rec={recs.get(m.name)!} className="text-[13px]" />
                          <span className="text-[10px]">{fmtRec(recs.get(m.name)!)}</span>
                        </span>
                      )}
                    </MapBanner>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!groups.length && <span className="py-3 text-center text-faint">No match</span>}
        </div>
      </Popover>
    </div>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const fmtDate = (iso: string, withYear = true) => {
  const [y, m, d] = iso.split("-").map(Number);
  if (!MONTHS[m - 1] || !d) return iso; // not a date (edited by hand in Excel): show it as it is
  return `${MONTHS[m - 1].slice(0, 3)} ${d}${withYear ? `, ${y}` : ""}`;
};
export const monthName = (iso: string) => {
  const [y, m] = iso.split("-").map(Number);
  if (!MONTHS[m - 1]) return "No date";
  return `${MONTHS[m - 1]} ${y}`;
};

export function DatePicker({ value, onChange, icon }: { value: string; onChange: (d: string) => void; icon?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => value.slice(0, 7));
  const [y, m] = view.split("-").map(Number);
  const first = new Date(y, m - 1, 1).getDay();
  const days = new Date(y, m, 0).getDate();
  const shift = (n: number) => {
    const d = new Date(y, m - 1 + n, 1);
    setView(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  };
  return (
    <div className="relative">
      <button
        type="button"
        {...onPress(() => { setView(value.slice(0, 7)); setOpen(!open); })}
        className="flex h-[34px] w-full items-center justify-between rounded-md border border-line bg-card px-2.5 text-left hover:bg-muted"
      >
        <span>{fmtDate(value)}</span>
        {icon}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="top-10 left-0 w-[260px]">
        <div className="flex h-8 items-center justify-between">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-muted"><ChevronLeft size={16} /></button>
          <span className="text-[13px] font-medium">{MONTHS[m - 1]} {y}</span>
          <button type="button" aria-label="Next month" onClick={() => shift(1)} className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-muted"><ChevronRight size={16} /></button>
        </div>
        <div className="mt-1 grid grid-cols-7 text-center text-[11px] text-sub">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => <span key={d} className="h-6 leading-6">{d}</span>)}
          {Array.from({ length: first }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const iso = `${view}-${String(i + 1).padStart(2, "0")}`;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => { onChange(iso); setOpen(false); }}
                className={cx("h-[30px] rounded-md text-[12px]", iso === value ? "bg-primary font-semibold text-primary-fg" : "text-fg hover:bg-muted")}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </Popover>
    </div>
  );
}

/** Text box with suggestions (opponent names). The chevron toggles the list; typing filters it.
 *  Enter keeps what was typed; ↓ and ↑ move to a suggestion first, and Enter then takes that one. */
export function ComboInput({ value, onChange, options, placeholder, autoFocus, onFocus, onBlur }: {
  onFocus?: FocusEventHandler; onBlur?: FocusEventHandler; value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; autoFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const n = norm(value);
  const [at, setAt] = useState(-1);
  const list = options.filter((o) => norm(o).includes(n) && o !== value).slice(0, 12);
  return (
    <div className="relative">
      <Input
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setAt(-1); }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && open) { e.preventDefault(); if (list[at]) onChange(list[at]); setOpen(false); }
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && list.length) {
            e.preventDefault();
            const from = open ? at : -1;
            setAt(e.key === "ArrowDown" ? Math.min(from + 1, list.length - 1) : Math.max(from - 1, -1));
            setOpen(true);
          }
          if (e.key === "Escape") setOpen(false);
        }}
        className="pr-8"
      />
      <button
        type="button"
        aria-label="Show names"
        {...onPress(() => { setAt(-1); setOpen(!open); })}
        className="absolute top-0 right-0 flex h-full w-8 items-center justify-center text-sub hover:text-fg"
      >
        <ChevronDown size={14} className={cx("transition-transform", open && list.length > 0 && "rotate-180")} />
      </button>
      <Popover open={open && list.length > 0} onClose={() => setOpen(false)} className="top-10 left-0 w-full">
        <div className="scroll-y flex max-h-[240px] flex-col">
          {list.map((o, i) => (
            <button key={o} ref={i === at ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined} type="button" onClick={() => { onChange(o); setOpen(false); }} className={cx("flex h-8 shrink-0 items-center truncate rounded-md px-2 text-left hover:bg-muted", i === at && "bg-muted font-medium")}>
              {o}
            </button>
          ))}
        </div>
      </Popover>
    </div>
  );
}
