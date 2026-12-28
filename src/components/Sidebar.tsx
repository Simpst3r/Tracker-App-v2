import { Ban, Check, ChevronsLeft, ClipboardList, LayoutDashboard, List, Phone, Plus, PlayCircle, Search, SlidersHorizontal, User, Users } from "lucide-react";
import { Fragment, useEffect, useState, type CSSProperties } from "react";
import { useSaveState, useStore } from "../lib/store";
import type { TeamData } from "../lib/types";
import { newestFirst } from "../lib/stats";
import { openSearch } from "../lib/pageState";
import { abbreviate } from "./art";
import { Button, cx, Input, onPress, Popover } from "./ui";

export type Page = "log" | "maps" | "players" | "comps" | "bans" | "partners" | "review" | "settings";

export const NAV: { id: Page; label: string; icon: typeof List }[] = [
  { id: "maps", label: "Dashboard", icon: LayoutDashboard },
  { id: "log", label: "Log", icon: ClipboardList },
  { id: "players", label: "Heroes", icon: User },
  { id: "comps", label: "Compositions", icon: Users },
  { id: "bans", label: "Bans", icon: Ban },
  { id: "review", label: "Review", icon: PlayCircle },
  { id: "partners", label: "Partners", icon: Phone },
  { id: "settings", label: "Settings", icon: SlidersHorizontal },
];

/** The league or event under the team name: set in Settings, else the tournament of the newest match. */
export function teamEvent(d: TeamData | null): string {
  if (!d) return "";
  if (d.event?.trim()) return d.event.trim();
  return newestFirst(d.series).find((s) => s.type === "Match" && s.tournament)?.tournament ?? "";
}

/** Largest size, up to max, at which the code fits the 37px inside the badge. Goes by letter width: "OWCSO" needs far more room than "FLS6". */
const codeSize = (s: string, max: number) => {
  const em = [...s.toUpperCase()].reduce((a, c) => a + (/[MW]/.test(c) ? 1 : /[CDGHNOQU]/.test(c) ? 0.8 : /[IJ1]/.test(c) ? 0.5 : 0.72), 0);
  return Math.min(max, Math.floor((36 / em) * 10) / 10);
};

function ago(t?: number) {
  if (!t) return "";
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function Sidebar({ page, setPage }: { page: Page; setPage: (p: Page) => void }) {
  const { cfg, setCfg, data, file, profiles, openProfile, createProfile } = useStore();
  const save = useSaveState();
  const open = cfg.sidebarOpen;
  const [menu, setMenu] = useState(false);
  const [newName, setNewName] = useState<string | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);

  const openReviews = data ? data.reviews.filter((r) => !r.done).length : 0;
  const team = data?.teamName || "No team";
  const event = teamEvent(data);
  const teamCode = data?.shortName?.trim() || abbreviate(team);
  const eventCode = data?.shortEvent?.trim() || abbreviate(event);
  const saveText = save.kind === "error" ? "Not saved" : save.kind === "saving" || save.kind === "pending" ? "Saving…" : save.at ? `Saved ${ago(save.at)}` : "Saved";

  // Icons never move: every row keeps the same left padding open or collapsed (icon centered in the 64px rail),
  // and labels stay rendered, fading out and getting clipped as the width shrinks. Nothing re-centers mid-animation.
  const fade = cx("shrink-0 whitespace-nowrap text-clip transition-opacity duration-150", open ? "opacity-100" : "pointer-events-none opacity-0");
  return (
    <aside style={data?.color ? ({ "--team": data.color } as CSSProperties) : undefined} className={cx(data?.color && "team", "flex h-full shrink-0 flex-col border-r border-line bg-card px-3 py-4 transition-[width] duration-150 ease-out", open ? "w-[220px]" : "w-[64px]")}>
      <div className="relative">
        <button
          type="button"
          {...onPress(() => setMenu(!menu))}
          title={[team, event, file].filter(Boolean).join(" · ")}
          className="flex h-[46px] w-full items-center gap-2.5 overflow-hidden rounded-lg hover:bg-muted"
        >
          {/* Collapsed, the codes are the whole label; expanded, the full names take over next to them. */}
          <span className="flex h-[46px] w-[39px] shrink-0 flex-col items-center justify-center gap-[3px] rounded-lg border border-line bg-muted leading-none team-badge">
            <span className="text-clip font-bold" style={{ fontSize: codeSize(teamCode, 13) }}>{teamCode}</span>
            {eventCode && <span className="text-clip font-semibold text-sub" style={{ fontSize: codeSize(eventCode, 10.5) }}>{eventCode}</span>}
          </span>
          <span className={cx(fade, "flex w-[146px] flex-col items-start")}>
            <span className="w-full truncate text-left text-[13px] font-medium">{team}</span>
            <span className="w-full truncate text-left text-[11px] text-sub">{event}</span>
          </span>
        </button>
        <Popover open={menu} onClose={() => { setMenu(false); setNewName(null); }} className="top-12 left-0 w-[260px]">
          <div className="px-2 pt-1 pb-2 text-[12px] font-medium text-sub">Teams</div>
          <div className="scroll-y max-h-[260px]">
            {profiles.map((p) => (
              <button
                key={p.file}
                type="button"
                onClick={() => { void openProfile(p.file); setMenu(false); }}
                className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-muted"
              >
                <span className="flex h-6 w-[44px] shrink-0 items-center justify-center rounded-md bg-muted text-[10px] font-semibold">{abbreviate(p.name)}</span>
                <span className="flex-1 truncate">{p.name}</span>
                {p.file === file && <Check size={14} className="text-sub" />}
              </button>
            ))}
          </div>
          <div className="mt-2 border-t border-line pt-2">
            {newName === null ? (
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={() => setNewName("")}><Plus size={14} />New team</Button>
                <Button size="sm" className="flex-1" onClick={() => { void createProfile("Sample Team", true); setMenu(false); }}>Sample team</Button>
              </div>
            ) : (
              <form
                className="flex gap-2"
                onSubmit={(e) => { e.preventDefault(); if (newName.trim()) { void createProfile(newName.trim(), false); setMenu(false); setNewName(null); } }}
              >
                <Input autoFocus placeholder="Team name" value={newName} onChange={(e) => setNewName(e.target.value)} className="h-[28px]" />
                <Button size="sm" variant="primary" type="submit">Create</Button>
              </form>
            )}
          </div>
        </Popover>
      </div>

      <nav className="mt-4 flex flex-col gap-1">
        {NAV.map(({ id, label, icon: Icon }) => (
          <Fragment key={id}>
          <button
            type="button"
            title={`${open ? "" : id === "review" && openReviews ? `${label} · ${openReviews} open` : label}${open ? "" : " · "}Ctrl+${NAV.findIndex((n) => n.id === id) + 1}`}
            onClick={() => setPage(id)}
            disabled={!data && id !== "settings"}
            className={cx(
              "press relative flex items-center gap-2.5 rounded-md px-[11px] text-[13px]",
              // The Dashboard is the main page: always tinted, solid when open, set apart by a line.
              id === "maps" ? cx("h-10 font-semibold", page === id ? "team-dash-on bg-[color:var(--dash)] text-white" : "team-dash bg-[color:var(--dash)]/12 text-[color:var(--match)] hover:bg-[color:var(--dash)]/20")
                : cx("h-9", page === id ? "bg-muted font-semibold text-fg" : "text-sub hover:bg-muted hover:text-fg"),
            )}
          >
            <Icon size={18} strokeWidth={2} className="shrink-0" />
            <span className={cx(fade, "flex-1 overflow-hidden text-left")}>{label}</span>
            {id === "review" && openReviews > 0 && (
              open
                ? <span className="rounded-full bg-bad-bg px-1.5 text-[11px] font-semibold text-bad">{openReviews}</span>
                : <span className="absolute -top-0.5 left-[22px] flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-bad px-1 text-[10px] leading-none font-semibold text-white ring-2 ring-card">{openReviews > 99 ? "99+" : openReviews}</span>
            )}
          </button>
          {id === "maps" && <div className="my-1.5 h-px bg-line" />}
          </Fragment>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-2">
        <div
          title={save.kind === "error" ? save.message : save.backupAt ? `Backup ${ago(save.backupAt)}` : "Backups are made once a day"}
          className={cx("flex h-7 items-center gap-2 overflow-hidden pl-4 text-[11px]", save.kind === "error" ? "text-bad" : "text-sub")}
        >
          <span className={cx("h-2 w-2 shrink-0 rounded-full", save.kind === "error" ? "bg-bad" : save.kind === "saving" || save.kind === "pending" ? "bg-mid" : "bg-good")} />
          <span className={fade}>{saveText}</span>
        </div>
        {data && (
          <button type="button" onClick={openSearch} title={open ? "Ctrl+K" : "Search · Ctrl+K"} className="flex h-9 items-center gap-2.5 overflow-hidden rounded-md px-[11px] text-[13px] text-sub hover:bg-muted hover:text-fg">
            <Search size={18} className="shrink-0" />
            <span className={fade}>Search</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setCfg((c) => ({ ...c, sidebarOpen: !c.sidebarOpen }))}
          className="flex h-9 items-center gap-2.5 overflow-hidden rounded-md px-[11px] text-[13px] text-sub hover:bg-muted hover:text-fg"
          title={open ? "Collapse" : "Expand"}
        >
          <ChevronsLeft size={18} className={cx("shrink-0 transition-transform duration-150", !open && "rotate-180")} />
          <span className={fade}>Collapse</span>
        </button>
      </div>
    </aside>
  );
}
