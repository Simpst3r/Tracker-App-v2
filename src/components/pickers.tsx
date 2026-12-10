import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useStore } from "../lib/store";
import type { Role } from "../lib/types";
import { MapTag, ModeIcon, Portrait } from "./art";
import { cx, Input, Popover } from "./ui";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Portrait grid. Type to filter, Enter picks the first match. */
export function HeroPicker({ open, onClose, onPick, role, onRemove, exclude = [], className }: {
  open: boolean; onClose: () => void; onPick: (hero: string) => void; role?: Role | ""; onRemove?: () => void; exclude?: string[]; className?: string;
}) {
  const { cfg } = useStore();
  const [q, setQ] = useState("");
  const [r, setR] = useState<Role | "">(role ?? "");
  const list = useMemo(() => {
    const n = norm(q);
    return cfg.heroes.filter((h) => (!r || h.role === r) && !exclude.includes(h.name) && norm(h.name).includes(n));
  }, [cfg.heroes, q, r, exclude]);
  const close = () => { setQ(""); onClose(); };
  return (
    <Popover open={open} onClose={close} className={cx("w-[318px]", className)}>
      <div className="flex gap-2">
        <Input
          autoFocus
          placeholder="Search hero"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && list[0]) { e.preventDefault(); onPick(list[0].name); close(); } }}
          className="h-[30px]"
        />
        {!role && (
          <div className="flex shrink-0 gap-0.5 rounded-md bg-muted p-[2px]">
            {(["", "T", "D", "S"] as const).map((x) => (
              <button key={x} type="button" onClick={() => setR(x)} className={cx("h-[26px] w-7 rounded text-[11px]", r === x ? "bg-card font-semibold" : "text-sub")}>
                {x || "All"}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="scroll-y mt-2 grid max-h-[232px] grid-cols-8 gap-1">
        {list.map((h, i) => (
          <button
            key={h.name}
            type="button"
            title={h.name}
            onClick={() => { onPick(h.name); close(); }}
            className={cx("rounded-md p-0.5 hover:bg-muted", i === 0 && q && "ring-2 ring-[color:var(--match)]")}
          >
            <Portrait hero={h.name} size={30} />
          </button>
        ))}
        {!list.length && <span className="col-span-8 py-3 text-center text-faint">No match</span>}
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
  const groups = useMemo(() => {
    const n = norm(q);
    return cfg.modes.map((m) => ({ mode: m.name, maps: cfg.maps.filter((x) => x.mode === m.name && (x.inPool || x.name === value) && norm(x.name).includes(n)) }))
      .filter((g) => g.maps.length);
  }, [cfg, q, value]);
  const first = groups[0]?.maps[0]?.name;
  const close = () => { setQ(""); setOpen(false); };
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex h-[34px] w-[230px] items-center rounded-md border border-line bg-card px-2.5 text-left hover:bg-muted"
      >
        {value ? <MapTag map={value} /> : <span className="text-faint">Pick a map</span>}
      </button>
      <Popover open={open} onClose={close} className="top-10 left-0 w-[520px]">
        <Input
          autoFocus
          placeholder="Search map"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && first) { e.preventDefault(); onPick(first); close(); } }}
          className="h-[30px]"
        />
        <div className="scroll-y mt-2 grid max-h-[320px] grid-cols-2 gap-x-3 gap-y-2">
          {groups.map((g) => (
            <div key={g.mode} className="flex flex-col">
              <div className="flex h-7 items-center gap-2 px-1 text-[12px] font-medium text-sub"><ModeIcon mode={g.mode} size={16} />{g.mode}</div>
              {g.maps.map((m) => (
                <button
                  key={m.name}
                  type="button"
                  onClick={() => { onPick(m.name); close(); }}
                  className={cx("flex h-8 items-center rounded-md px-2 text-left hover:bg-muted", m.name === first && q && "bg-muted", m.name === value && "font-semibold")}
                >
                  <span className="truncate">{m.name}</span>
                </button>
              ))}
            </div>
          ))}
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
