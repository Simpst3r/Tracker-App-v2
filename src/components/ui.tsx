import { Check, Copy as CopyIcon, X } from "lucide-react";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode, type RefObject, type SelectHTMLAttributes , type MouseEvent as ReactMouseEvent } from "react";
import { createPortal } from "react-dom";
import type { Rec, Tone } from "../lib/stats";
import { fmtRec, pct, tone, topCut } from "../lib/stats";
import { useStore } from "../lib/store";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Base classes minus the ones `own` sets itself. Two h-/w-/p-/text size classes on one element would
 *  otherwise be decided by stylesheet order, so a smaller size could be silently ignored. */
const KIND = /^(h|w|px|gap|rounded|text|font)-(?=\[|\d|xs|sm|md|lg|full|medium|semibold|bold|normal)/;
const kind = (c: string) => (/^border-(?!b$|t$|\d|dashed)/.test(c) ? "border" : c.match(KIND)?.[1]);
export function withOwn(base: string, own = ""): string {
  const set = new Set(own.split(/\s+/).map(kind).filter(Boolean));
  return cx(...base.split(/\s+/).filter((c) => !set.has(kind(c))), own);
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "outline" | "primary" | "ghost" | "danger"; size?: "sm" | "md" | "icon" | "icon-sm" };
export function Button({ variant = "outline", size = "md", className, type = "button", ...p }: BtnProps) {
  return (
    <button
      type={type}
      className={withOwn(cx(
        "inline-flex items-center justify-center gap-1.5 rounded-md press font-medium whitespace-nowrap select-none shrink-0",
        size === "md" && "h-[34px] px-3.5 text-[13px]",
        size === "sm" && "h-[28px] px-2.5 text-[12px]",
        size === "icon" && "h-[34px] w-[34px]",
        size === "icon-sm" && "h-[28px] w-[28px]",
        variant === "outline" && "border border-line bg-card text-fg hover:bg-muted",
        variant === "primary" && "border border-primary bg-primary text-primary-fg hover:opacity-90",
        variant === "ghost" && "border border-transparent bg-transparent text-sub hover:bg-muted hover:text-fg",
        variant === "danger" && "border border-bad-line bg-bad-bg text-bad hover:opacity-90",
      ), className)}
      {...p}
    />
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("rounded-[10px] border border-line bg-card", className)}>{children}</div>;
}

export function CardHead({ title, sub, right, className }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cx("flex h-[60px] shrink-0 items-center justify-between gap-3 px-4", className)}>
      <div className="min-w-0">
        <h2 className="m-0 truncate text-[15px] font-semibold">{title}</h2>
        {sub && <p className="m-0 mt-0.5 truncate text-[12px] text-sub">{sub}</p>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </div>
  );
}

export function PageHead({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex h-[38px] shrink-0 items-center justify-between gap-3">
      <div className="flex min-w-0 items-baseline gap-3">
        <h1 className="m-0 text-[22px] font-semibold tracking-tight">{title}</h1>
        {sub && <span className="truncate text-[13px] text-sub">{sub}</span>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange, className, size = "md" }: {
  value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; className?: string; size?: "sm" | "md";
}) {
  return (
    <div className={cx("inline-flex shrink-0 gap-0.5 rounded-lg bg-muted p-[3px]", size === "md" ? "h-[34px]" : "h-[30px]", className)} role="radiogroup">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cx(
            "min-w-max flex-1 rounded-md px-3 text-[13px] whitespace-nowrap",
            value === o.value ? "bg-card font-medium text-fg shadow-[0_1px_2px_rgba(0,0,0,.08)]" : "text-sub hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Fixed widths act as a minimum: the box grows to fit the chosen option, so text is never cut. */
export function Select({ className, children, style, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  const full = /(^|\s)w-full/.test(className ?? "");
  const m = full ? null : (className ?? "").match(/(^|\s)w-\[(\d+)px\]/);
  const cls = m ? className!.replace(m[0], " ") : className;
  return (
    <select
      className={withOwn(cx("h-[34px] shrink-0 rounded-md border border-line bg-card pr-7 pl-2.5 text-[13px] text-fg", !full && "[field-sizing:content]"), cls)}
      style={m ? { minWidth: Number(m[2]), ...style } : style}
      {...p}
    >
      {children}
    </select>
  );
}

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  const sized = /(^|\s)(w-|flex-1)/.test(className ?? "");
  return <input className={withOwn(cx("h-[34px] rounded-md border border-line bg-card px-2.5 text-[13px] text-fg placeholder:text-faint disabled:opacity-50", !sized && "w-full"), className)} {...p} />;
}

/** `title` = the heading of a panel section, brighter than a field label so sections are easy to find. */
export function Label({ children, className, title }: { children: ReactNode; className?: string; title?: boolean }) {
  return <span className={cx("text-[12px]", title ? "font-semibold text-fg" : "font-medium text-sub", className)}>{children}</span>;
}

/** Section heading, the same on every page: bright title, then how the list is sorted or cut, faint beside it. */
export function SectionTitle({ title, order }: { title: string; order?: ReactNode }) {
  return <span className="flex items-baseline gap-2"><Label title>{title}</Label>{order && <span className="text-[11px] text-faint">{order}</span>}</span>;
}

/** Opens a menu or picker as the mouse goes down, the way a native dropdown does, instead of on release.
 *  Keyboard "clicks" still work. A text box being typed in is left first, so it keeps what was typed. */
export const onPress = (fn: () => void) => ({
  onMouseDown: (e: ReactMouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); // focus stays free for the search box of the picker
    (document.activeElement as HTMLElement | null)?.blur?.();
    fn();
  },
  onClick: (e: ReactMouseEvent) => { if (e.detail === 0) fn(); },
});

/** Floating panel, drawn over the whole page (portal) so no card or scroll area can clip it.
 *  It sits under (or, with a bottom-* class, above) the element it is placed in, flips when there is no room,
 *  and stays inside the window. Closes on Escape, a click outside, or a second click on the button that opened it. */
/** cover: draw exactly over that element (same position and size) instead of next to the trigger. */
export function Popover({ open, onClose, children, className, cover }: {
  open: boolean; onClose: () => void; children: ReactNode; className?: string; cover?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width?: number; height?: number } | null>(null);
  const cls = className ?? "";
  const alignRight = /(^|\s)right-0(\s|$)/.test(cls);
  const above = /(^|\s)bottom-/.test(cls);
  const matchWidth = /(^|\s)w-full(\s|$)/.test(cls);
  // Covering a box: position comes straight from that box during render, so the first paint is already in place.
  const coverRect = open ? cover?.current?.getBoundingClientRect() : undefined;
  const own = cls.split(/\s+/).filter((c) => c && !/^(top|bottom|left|right)-/.test(c) && c !== "w-full").join(" ");
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const el = ref.current, t = e.target as Element;
      if (!el || el.contains(t)) return;
      const btn = t.closest?.("button");
      if (btn && btn.parentElement === mark.current?.parentElement) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    const t = setTimeout(() => document.addEventListener("mousedown", down), 0);
    document.addEventListener("keydown", key, true);
    return () => { clearTimeout(t); document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key, true); };
  }, [open, onClose]);
  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const place = () => {
      const anchor = mark.current?.parentElement, el = ref.current;
      if (!anchor || !el) return;
      const c = cover?.current?.getBoundingClientRect();
      if (c) {
        setPos((p) => (p && p.top === c.top && p.left === c.left && p.width === c.width && p.height === c.height ? p : { top: c.top, left: c.left, width: c.width, height: c.height }));
        return;
      }
      const a = anchor.getBoundingClientRect();
      const w = matchWidth ? a.width : el.offsetWidth, h = el.offsetHeight;
      const vw = window.innerWidth, vh = window.innerHeight, gap = 6, pad = 8;
      const left = Math.max(pad, Math.min(alignRight ? a.right - w : a.left, vw - w - pad));
      const below = a.bottom + gap, up = a.top - gap - h;
      let top = above ? up : below;
      if (!above && below + h > vh - pad && up >= pad) top = up;
      if (above && up < pad && below + h <= vh - pad) top = below;
      top = Math.max(pad, Math.min(top, vh - h - pad));
      setPos((p) => (p && p.top === top && p.left === left && p.width === (matchWidth ? w : undefined) ? p : { top, left, width: matchWidth ? w : undefined }));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, alignRight, above, matchWidth, cover]);
  // See-through until it is placed, never hidden: a hidden search box can't take the focus.
  return (
    <>
      <span ref={mark} hidden />
      {open && createPortal(
        <div
          ref={ref}
          style={coverRect
            ? { position: "fixed", top: pos?.top ?? coverRect.top, left: pos?.left ?? coverRect.left, width: pos?.width ?? coverRect.width, height: pos?.height ?? coverRect.height }
            : { position: "fixed", top: pos?.top ?? 0, left: pos?.left ?? 0, width: pos?.width, height: pos?.height, opacity: pos ? undefined : 0 }}
          className={cx("popover z-50 rounded-[10px] border border-line bg-card p-2 shadow-[0_8px_30px_rgba(0,0,0,.16)]", own)}
        >
          {children}
        </div>,
        document.body,
      )}
    </>
  );
}

export const toneText: Record<Tone, string> = { good: "text-good", mid: "text-mid", bad: "text-bad", faint: "text-faint" };
export const toneTile: Record<Tone, string> = {
  good: "bg-[var(--tile-good)] border-[color:var(--tile-good-line)]",
  mid: "bg-[var(--tile-mid)] border-[color:var(--tile-mid-line)]",
  bad: "bg-[var(--tile-bad)] border-[color:var(--tile-bad-line)]",
  // Too few games to judge: no outline, just a quiet fill.
  faint: "bg-line-soft border-transparent",
};
/** Win / loss / draw outline of one map: same fill and line colors as the win % tiles. */
export const resTile = (r: "W" | "L" | "D" | ""): string => (r === "W" ? toneTile.good : r === "L" ? toneTile.bad : r === "D" ? "bg-[var(--tile-draw)] border-[color:var(--tile-draw-line)]" : "bg-card border-line");
/** Selected tile: a thin ring set off from the tile, so its own outline color stays in view. */
export const SEL_TILE = "outline-1 outline-offset-2 outline-[color:var(--sel)]";
/** Selected row in a list of cards. */
export const SEL_ROW = "border-[color:var(--sel)] bg-muted";

export function useTone() {
  const { cfg } = useStore();
  return (r: Rec) => tone(r, cfg);
}

const pen = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
const widths = new Map<string, number>();
/** Text width in em, measured once per name. */
const em = (s: string) => {
  if (!widths.has(s) && pen) { pen.font = `500 100px ${getComputedStyle(document.body).fontFamily}`; widths.set(s, pen.measureText(s).width / 100); }
  return widths.get(s) ?? s.length * 0.6;
};
/** A name that shrinks a little when it would be cut off, then ends in an ellipsis. Pure CSS, so it follows a sliding panel. */
export function FitName({ name, className }: { name: string; className?: string }) {
  return (
    <span className="min-w-0 flex-1" style={{ containerType: "inline-size" }}>
      <span className={cx("block truncate", className)} style={{ fontSize: `clamp(10.5px, calc(100cqw / ${(em(name) * 1.02).toFixed(3)}), 1em)`, lineHeight: "20px" }}>{name}</span>
    </span>
  );
}

/** "68%" colored by the legend, with the star to its left when it is one of the most-played in its list. */
export function Pct({ rec, className, noTop }: { rec: Rec; className?: string; noTop?: boolean }) {
  const t = useTone()(rec);
  const isTop = useIsTop()(rec.n) && !noTop;
  // Vital numbers never shrink or get an ellipsis; names next to them give way instead.
  if (!rec.n) return <span className={cx("shrink-0 text-faint", className)}>–</span>;
  return <span className={withOwn(cx("inline-flex shrink-0 items-baseline justify-end gap-[3px] text-[14.5px] font-bold", toneText[t]), className)}>{isTop && <StarMark title="Most played in this list" />}{pct(rec)}%</span>;
}

/** Side tint: blue box = Us, orange box = Them. Used instead of the words. */
export const TINT = { us: "border-us-line bg-us-bg", them: "border-them-line bg-them-bg" } as const;

/* ---------- most-played highlight ----------
 * In every list, the 1 or 2 records with the most games played get a star left of their win % (see topCut).
 * Wrap a list in <TopGroup recs={...}> and every Pct inside checks itself. */
const TopCtx = createContext<number>(Infinity);
/** Every series opens on this mode, so its header never gets the most-played highlight. */
export const ALWAYS_PLAYED = "Control";
export function TopGroup({ recs, children }: { recs: (Rec | number)[]; children: ReactNode }) {
  const { cfg } = useStore();
  const cut = topCut(recs.map((r) => (typeof r === "number" ? r : r.n)), cfg.legend.minGames);
  return <TopCtx.Provider value={cut}>{children}</TopCtx.Provider>;
}
export const useIsTop = () => { const cut = useContext(TopCtx); return (n: number) => n > 0 && n >= cut; };
/** The app's one star: the same rounded shape as the other icons, purple with a thin black outline so it reads on cards, tinted tiles and map art. */
export function StarMark({ size, title }: { size?: number | string; title?: string }) {
  const k = size ?? "1.3em";
  return (
    <svg width={k} height={k} viewBox="0 0 24 24" role="img" aria-label={title} className="star -my-1 shrink-0 self-center">
      {title && <title>{title}</title>}
      <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
    </svg>
  );
}

/** "16–8 (24)", always quieter than the win % next to it. */
export function RecText({ rec, className }: { rec: Rec; className?: string }) {
  if (!rec.n) return null; // nothing played: the win % already shows a dash
  return <span className={cx("shrink-0 whitespace-nowrap font-normal text-sub", className)}>{fmtRec(rec)}</span>;
}

export function ResultChip({ res, text, className }: { res: "W" | "L" | "D" | "" | "live"; text?: string; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-[22px] min-w-[58px] items-center justify-center rounded-full border px-2 text-[11px] font-medium whitespace-nowrap",
        res === "W" && "border-good-line bg-good-bg text-good",
        res === "L" && "border-bad-line bg-bad-bg text-bad",
        res === "D" && "border-line bg-muted text-fg2",
        res === "live" && "border-[color:var(--match)] bg-card text-[color:var(--match)]",
        res === "" && "border-line bg-card text-sub",
        className,
      )}
    >
      {text ?? res}
    </span>
  );
}

export function TagChip({ name, className }: { name: string; className?: string }) {
  const { cfg } = useStore();
  const color = cfg.tags.find((t) => t.name === name)?.color ?? "#71717a";
  return (
    <span
      className={cx("tinted inline-flex h-[22px] max-w-full items-center truncate rounded-full border px-2 text-[11px] font-medium", className)}
      style={{ "--c": color } as CSSProperties}
      title={name}
    >
      <span className="truncate">{name}</span>
    </span>
  );
}

export function Empty({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("flex h-24 items-center justify-center text-[13px] text-faint", className)}>{children}</div>;
}

/** The one wording for an empty spot inside a card. */
export const NOTHING = "Nothing yet";
export function Nothing({ className }: { className?: string }) {
  return <span className={cx("text-[12px] text-faint", className)}>{NOTHING}</span>;
}

/** Top of every side panel: same height, text sizes and close button, with or without map art behind it. */
export function PanelHead({ title, sub, right, onClose, banner }: {
  title: ReactNode; sub?: ReactNode; right?: ReactNode; onClose: () => void; banner?: (children: ReactNode) => ReactNode;
}) {
  const body = (
    <div className={cx("flex h-[72px] shrink-0 items-center justify-between gap-3 px-4", banner ? "text-white" : "border-b border-line")}>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {typeof title === "string" ? <h2 className="m-0 truncate text-[16px] leading-tight font-semibold">{title}</h2> : title}
        {sub && <div className={cx("flex min-w-0 items-center gap-2 text-[12px]", banner ? "opacity-90" : "text-sub")}>{sub}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {right}
        <button
          type="button"
          aria-label="Close"
          title="Close (Esc)"
          onClick={onClose}
          className={cx("flex h-[28px] w-[28px] items-center justify-center rounded-md", banner ? "bg-black/30 hover:bg-black/50" : "text-sub hover:bg-muted hover:text-fg")}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
  return <>{banner ? banner(body) : body}</>;
}

/** "Deleted … · Undo", bottom center, on every page. */
export function UndoBar() {
  const { undo, dismissUndo } = useStore();
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(dismissUndo, 8000);
    const h = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== "z") return;
      if ((e.target as HTMLElement).closest?.("input, textarea")) return;
      e.preventDefault();
      undo.run();
    };
    window.addEventListener("keydown", h);
    return () => { clearTimeout(t); window.removeEventListener("keydown", h); };
  }, [undo, dismissUndo]);
  if (!undo) return null;
  return createPortal(
    <div key={undo.key} role="status" className="fixed bottom-6 left-1/2 z-[60] flex h-[42px] max-w-[520px] -translate-x-1/2 items-center gap-3 rounded-[10px] border border-line bg-card pr-1.5 pl-4 shadow-[0_8px_30px_rgba(0,0,0,.24)]">
      <span className="truncate">{undo.label}</span>
      <Button size="sm" title="Ctrl+Z" onClick={undo.run}>Undo</Button>
      <Button size="icon-sm" variant="ghost" aria-label="Dismiss" onClick={dismissUndo}><X size={14} /></Button>
    </div>,
    document.body,
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-b-2 border-line bg-card px-1 text-[10px] text-sub">{children}</kbd>;
}

/** Room for the longest record ("109–64–4 (177)"), so the win/loss bars next to it all end on the same line. */
export const REC_COL = "flex w-[86px] shrink-0 justify-end";

/** Thin win/loss bar under a hero or comp. */
export function WLBar({ rec }: { rec: Rec }) {
  if (!rec.n) return <div className="h-1 rounded bg-muted" />;
  return (
    <div className="flex h-1 overflow-hidden rounded bg-muted">
      <div className="bg-good" style={{ width: `${(rec.w / rec.n) * 100}%` }} />
      <div className="bg-faint" style={{ width: `${(rec.d / rec.n) * 100}%` }} />
      <div className="bg-bad" style={{ width: `${(rec.l / rec.n) * 100}%` }} />
    </div>
  );
}

/**
 * Side panel that slides open/closed like the sidebar. Content is laid out at
 * its final width the whole time, so it never reflows mid-animation, and the
 * last content stays visible while the panel closes.
 */
export function SidePanel({ open, width, children, className }: { open: boolean; width: number; children: ReactNode; className?: string }) {
  const last = useRef<ReactNode>(null);
  const [mounted, setMounted] = useState(open);
  // Width animates only after the content has rendered and painted once at width 0,
  // so the first (heaviest) render never eats the animation's frames.
  const [wide, setWide] = useState(open);
  if (open) last.current = children;
  useEffect(() => {
    if (open) {
      setMounted(true);
      let r2 = 0;
      const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setWide(true)); });
      return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
    }
    setWide(false);
    const t = setTimeout(() => { setMounted(false); last.current = null; }, 180);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <div
      className="flex min-h-0 shrink-0 justify-end overflow-hidden transition-[width,margin] duration-150 ease-out will-change-[width]"
      style={{ width: wide ? width : 0, marginLeft: wide ? 16 : 0 }}
      aria-hidden={!open}
    >
      <div className={cx("flex min-h-0 shrink-0 flex-col", className)} style={{ width }}>
        {open ? children : mounted ? last.current : null}
      </div>
    </div>
  );
}

/** Copy-to-clipboard button that shows a check for a moment. */
export function CopyButton({ text, label, size = "icon", title = "Copy" }: { text: string; label?: string; size?: "icon" | "icon-sm" | "sm"; title?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1200);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <Button
      size={label ? "sm" : size}
      variant={label ? "outline" : size === "icon-sm" ? "ghost" : "outline"}
      title={title}
      disabled={!text}
      onClick={() => { void navigator.clipboard?.writeText(text); setDone(true); }}
    >
      {done ? <Check size={14} className="text-good" /> : <CopyIcon size={14} />}
      {label && <span>{done ? "Copied" : label}</span>}
    </Button>
  );
}

/**
 * Is the element narrower than `below` px? Re-renders only when that flips, not on
 * every pixel, so animations that resize the element stay smooth.
 */
export function useNarrow<T extends HTMLElement>(below: number): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = (w: number) => setNarrow(w > 0 && w < below);
    const ro = new ResizeObserver(([e]) => check(e.contentRect.width));
    ro.observe(el);
    check(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, [below]);
  return [ref, narrow];
}

/** Text input with its copy button built in. */
export function InputCopy({ value, onChange, placeholder, className, inputClassName, title = "Copy" }: {
  value: string; onChange: (v: string) => void; placeholder?: string; className?: string; inputClassName?: string; title?: string;
}) {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1200); return () => clearTimeout(t); }, [done]);
  return (
    <div className={cx("relative min-w-0", className)}>
      <Input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={cx("w-full pr-8", inputClassName)} />
      <button
        type="button"
        title={title}
        disabled={!value}
        onClick={() => { void navigator.clipboard?.writeText(value.trim()); setDone(true); }}
        className="absolute top-1/2 right-1 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-faint hover:bg-muted hover:text-fg disabled:opacity-30"
      >
        {done ? <Check size={13} className="text-good" /> : <CopyIcon size={13} />}
      </button>
    </div>
  );
}

