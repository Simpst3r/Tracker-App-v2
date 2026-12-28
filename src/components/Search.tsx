import { Hash, LayoutGrid, Phone, Search as SearchIcon, User, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { goTo, openSearch, openSeries, SEARCH, setPageState, usePageState } from "../lib/pageState";
import { find, searchItems, type Found } from "../lib/search";
import { defaultFilter } from "../lib/stats";
import { useStore } from "../lib/store";
import { ModeIcon, Portrait, RoleIcon, useMapDef } from "./art";
import { cx, Kbd } from "./ui";

/** Ctrl+K: jump to a map, hero, player, team, comp, page or replay code. */
export function QuickSearch() {
  const [open] = usePageState<boolean>(SEARCH, false);
  const { data } = useStore();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      if (open) setPageState(SEARCH, false); else if (data) openSearch();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, data]);
  return open && data ? <Panel /> : null;
}

const close = () => setPageState(SEARCH, false);

function Panel() {
  const { data, cfg, setFilter } = useStore();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const items = useMemo(() => (data ? searchItems(data, cfg) : []), [data, cfg]);
  const found = useMemo(() => find(items, q), [items, q]);
  useEffect(() => { list.current?.querySelector("[data-on=true]")?.scrollIntoView({ block: "nearest" }); }, [at, found]);

  const go = (x: Found | undefined) => {
    if (!x) return;
    close();
    // The filters could hide what was searched for, so stat pages open on everything.
    if (x.kind === "map" || x.kind === "hero" || x.kind === "ban" || x.kind === "player" || x.kind === "comp") setFilter(defaultFilter());
    if (x.kind === "map") { setPageState("maps.sel", x.id); goTo("maps"); }
    else if (x.kind === "player" || x.kind === "hero") {
      setPageState("players.player", x.player);
      setPageState("players.hero", x.kind === "hero" ? x.id : null);
      setPageState("players.map", null);
      goTo("players");
    }
    else if (x.kind === "ban") { setPageState("bans.sel", x.id); goTo("bans"); }
    else if (x.kind === "comp") { setPageState("comps.sel", x.id); goTo("comps"); }
    else if (x.kind === "partner") { setPageState("partners.sel", x.id); goTo("partners"); }
    else if (x.kind === "team") { setFilter({ ...defaultFilter(), opponent: x.id }); setPageState("log.sel", null); goTo("log"); }
    else openSeries(x.id);
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div role="dialog" aria-label="Search" className="popover flex h-[min(560px,100%)] w-[760px] flex-col overflow-hidden rounded-xl border border-[color:var(--sel)] bg-card shadow-[0_24px_80px_rgba(0,0,0,.55)]">
        <label className="flex h-16 shrink-0 items-center gap-3.5 border-b border-line px-5">
          <SearchIcon size={22} className="shrink-0 text-sub" />
          <input
            autoFocus
            value={q}
            aria-label="Search"
            placeholder="Map, hero, player, team, comp or replay code"
            onChange={(e) => { setQ(e.target.value); setAt(0); }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(found.length - 1, at + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(0, at - 1)); }
              else if (e.key === "Enter") { e.preventDefault(); go(found[at]); }
              else if (e.key === "Escape") { e.stopPropagation(); close(); }
            }}
            className="h-full min-w-0 flex-1 bg-transparent text-[18px] !outline-none placeholder:text-faint"
          />
          <Kbd>Esc</Kbd>
        </label>
        {q.trim() ? (
          <div ref={list} className="scroll-fit min-h-0 p-2">
            {found.map((x, i) => (
              <button
                key={`${x.kind}:${x.id}:${x.player ?? ""}`}
                type="button"
                data-on={i === at}
                onMouseMove={() => setAt(i)}
                onClick={() => go(x)}
                className={cx("flex h-12 w-full items-center gap-3.5 rounded-lg px-3 text-left text-[14px]", i === at && "bg-muted")}
              >
                <span className="flex w-8 shrink-0 justify-center"><Icon x={x} /></span>
                <span className="min-w-0 flex-1 truncate font-medium">{x.label}</span>
                <span className="shrink-0 text-[13px] text-sub">{x.sub}</span>
              </button>
            ))}
            {!found.length && <div className="flex h-10 items-center justify-center text-[13px] text-faint">Nothing found</div>}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-[13px] text-sub">
            <span>Start typing to jump anywhere</span>
            <span className="flex items-center gap-1.5 text-faint"><Kbd>↑</Kbd><Kbd>↓</Kbd> move · <Kbd>Enter</Kbd> open</span>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Icon({ x }: { x: Found }): ReactNode {
  const def = useMapDef(x.kind === "map" ? x.id : "");
  if (x.kind === "map") return def ? <ModeIcon mode={def.mode} size={20} /> : <LayoutGrid size={16} className="text-sub" />;
  if (x.hero) return <Portrait hero={x.hero} size={30} />;
  if (x.kind === "player") return x.role ? <RoleIcon role={x.role} /> : <User size={16} className="text-sub" />;
  if (x.kind === "comp") return <Users size={16} className="text-sub" />;
  if (x.kind === "partner" || x.kind === "team") return <Phone size={16} className="text-sub" />;
  return <Hash size={16} className="text-sub" />;
}
