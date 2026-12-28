import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";

/* What each page was showing (selected row, scroll, tab), kept while the app is open so switching pages
   never loses your place. Cleared when another team opens. */
const mem = new Map<string, unknown>();
const subs = new Set<() => void>();
const PAGE = "page";

export function setPageState(key: string, value: unknown) {
  if (mem.has(key) && Object.is(mem.get(key), value)) return;
  mem.set(key, value);
  subs.forEach((f) => f());
}
export function clearPageState() {
  for (const k of [...mem.keys()]) if (k !== PAGE) mem.delete(k);
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** Like useState, but it survives leaving the page. `initial` must be a plain value. */
export function usePageState<T>(key: string, initial: T): [T, (v: T) => void] {
  const first = useRef(initial);
  const value = useSyncExternalStore(subscribe, () => (mem.has(key) ? (mem.get(key) as T) : first.current));
  const set = useCallback((v: T) => setPageState(key, v), [key]);
  return [value, set];
}

/** Remembers how far a scroll area was scrolled. */
export function useKeepScroll<T extends HTMLElement>(key: string) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollTop = (mem.get(`scroll:${key}`) as number) ?? 0;
    const save = () => { mem.set(`scroll:${key}`, el.scrollTop); };
    el.addEventListener("scroll", save, { passive: true });
    return () => el.removeEventListener("scroll", save);
  }, [key]);
  return ref;
}

export type LogSel = { id: string; edit: boolean } | null;
/** Leaving a text box first makes it keep what was typed (names save when the box loses focus). */
export const commitTyping = () => (document.activeElement as HTMLElement | null)?.blur?.();
export function goTo(page: string) { commitTyping(); setPageState(SEARCH, false); setPageState(PAGE, page); }
/** Opens a series in the log, from anywhere. */
export function openSeries(id: string, edit = false) {
  setPageState("log.sel", { id, edit });
  setPageState("log.reveal", id);
  goTo("log");
}

export const SEARCH = "search.open";
export const openSearch = () => { commitTyping(); setPageState(SEARCH, true); };

/** Esc closes the open item, up/down moves through the list. Off while typing or while a menu is open. */
export function useListKeys({ ids, sel, onSelect, onEsc, arrows = true }: {
  ids: string[]; sel: string | null; onSelect: (id: string) => void; onEsc: () => void; arrows?: boolean;
}) {
  const now = useRef({ ids, sel, onSelect, onEsc, arrows });
  now.current = { ids, sel, onSelect, onEsc, arrows };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || document.querySelector(".popover")) return;
      const p = now.current;
      const typing = !!(e.target as HTMLElement).closest?.("input, textarea, select");
      if (e.key === "Escape") { if (typing) commitTyping(); else if (p.sel) p.onEsc(); return; }
      if (typing || !p.arrows || !p.ids.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
      e.preventDefault();
      const i = p.sel ? p.ids.indexOf(p.sel) : -1;
      const next = i < 0 ? 0 : Math.max(0, Math.min(p.ids.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)));
      const id = p.ids[next];
      if (id === p.sel) return;
      p.onSelect(id);
      requestAnimationFrame(() => document.querySelector(`[data-item="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest" }));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
}
