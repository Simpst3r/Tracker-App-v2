import { ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useStore } from "../lib/store";
import type { Role } from "../lib/types";
import { ROLE_NAMES } from "../lib/defaults";
import { MapBanner, MapTag, ModeIcon, Portrait, RoleIcon } from "./art";
import { cx, Input, Popover } from "./ui";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Hero selector. Opens on the box's role (tabs switch role or show All, grouped by role).
 *  Typing is optional: it searches every role, and Enter picks the first match. */
export function HeroPicker({ open, onClose, onPick, role, onRemove, exclude = [], usual = [], className }: {
  open: boolean; onClose: () => void; onPick: (hero: string) => void; role?: Role | ""; onRemove?: () => void; exclude?: string[];
  /** The player's most-played heroes, shown first as one-click picks. */
  usual?: string[];
  className?: string;
}) {
  const { cfg } = useStore();
  const [q, setQ] = useState("");
  const [r, setR] = useState<Role | "">(role ?? "");
  const list = useMemo(() => {
    const n = norm(q);
    return cfg.heroes.filter((h) => (n ? true : !r || h.role === r) && !exclude.includes(h.name) && norm(h.name).includes(n));
  }, [cfg.heroes, q, r, exclude]);
  const groups = (["T", "D", "S"] as const).map((x) => ({ role: x, heroes: list.filter((h) => h.role === x) })).filter((g) => g.heroes.length);
  const close = () => { setQ(""); onClose(); };
  const pickHero = (h: string) => { onPick(h); close(); };
  return (
    <Popover open={open} onClose={close} className={cx("w-[360px]", className)}>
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
      <div className="scroll-y mt-2 flex max-h-[300px] flex-col gap-2">
        {!q && usual.filter((h) => !exclude.includes(h)).length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="px-0.5 text-[11px] font-medium text-sub">Usually plays</span>
            <div className="grid grid-cols-8 gap-1">
              {usual.filter((h) => !exclude.includes(h)).map((h) => (
                <button key={h} type="button" title={h} onClick={() => pickHero(h)} className="rounded-md p-0.5 hover:bg-muted">
                  <Portrait hero={h} size={36} />
                </button>
              ))}
            </div>
          </div>
        )}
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

/** Map search, grouped by mode, in-pool maps only. */
export function MapPicker({ value, onPick, autoOpen = false }: { value: string; onPick: (m: string) => void; autoOpen?: boolean }) {
  const { cfg } = useStore();
  const [open, setOpen] = useState(autoOpen);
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
        onClick={() => setOpen(!open)}
        className="flex h-[34px] w-full max-w-[230px] items-center rounded-md border border-line bg-card px-2.5 text-left hover:bg-muted"
      >
        {value ? <MapTag map={value} /> : <span className="text-faint">Pick a map</span>}
      </button>
      {/* Same scheme as the hero selector: mode tabs (All groups by mode), map art tiles, optional typing. */}
      <Popover open={open} onClose={close} className="top-10 left-0 w-[540px]">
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
        <div className="scroll-y mt-2 flex max-h-[330px] flex-col gap-2">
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
                    className={cx("rounded-md", !m.inPool && "opacity-40 grayscale hover:opacity-80", (m.name === value || (q && m.name === first)) && "ring-2 ring-[color:var(--match)]")}
                  >
                    <MapBanner map={m.name} className="flex h-[46px] items-end rounded-md px-2 pb-1.5 transition-[filter] hover:brightness-125">
                      <span className="truncate text-[12px] font-semibold text-white">{m.name}</span>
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
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1].slice(0, 3)} ${d}${withYear ? `, ${y}` : ""}`;
};
export const monthName = (iso: string) => {
  const [y, m] = iso.split("-").map(Number);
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
        onClick={() => { setView(value.slice(0, 7)); setOpen(!open); }}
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

/** Text box with suggestions (opponent names). The chevron toggles the list; typing filters it; Enter takes the first match. */
export function ComboInput({ value, onChange, options, placeholder, autoFocus }: {
  value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; autoFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const n = norm(value);
  const list = options.filter((o) => norm(o).includes(n) && o !== value).slice(0, 12);
  return (
    <div className="relative">
      <Input
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && open && list[0]) { e.preventDefault(); onChange(list[0]); setOpen(false); }
          if (e.key === "Escape") setOpen(false);
        }}
        className="pr-8"
      />
      <button
        type="button"
        aria-label="Show names"
        onClick={() => setOpen(!open)}
        className="absolute top-0 right-0 flex h-full w-8 items-center justify-center text-sub hover:text-fg"
      >
        <ChevronDown size={14} className={cx("transition-transform", open && "rotate-180")} />
      </button>
      <Popover open={open && list.length > 0} onClose={() => setOpen(false)} className="top-10 left-0 w-full">
        <div className="scroll-y flex max-h-[240px] flex-col">
          {list.map((o) => (
            <button key={o} type="button" onClick={() => { onChange(o); setOpen(false); }} className="flex h-8 shrink-0 items-center truncate rounded-md px-2 text-left hover:bg-muted">
              {o}
            </button>
          ))}
        </div>
      </Popover>
    </div>
  );
}
