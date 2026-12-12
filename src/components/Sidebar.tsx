import { Ban, Check, ChevronsLeft, ClipboardList, List, Map as MapIcon, Phone, Plus, PlayCircle, SlidersHorizontal, User, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import { initials } from "./art";
import { Button, cx, Input, Popover } from "./ui";

export type Page = "log" | "maps" | "players" | "comps" | "bans" | "partners" | "review" | "settings";

export const NAV: { id: Page; label: string; icon: typeof List }[] = [
  { id: "log", label: "Match log", icon: ClipboardList },
  { id: "maps", label: "Maps & Modes", icon: MapIcon },
  { id: "players", label: "Player heroes", icon: User },
  { id: "comps", label: "Team comps", icon: Users },
  { id: "bans", label: "Bans", icon: Ban },
  { id: "review", label: "Review queue", icon: PlayCircle },
  { id: "partners", label: "Scrim partners", icon: Phone },
  { id: "settings", label: "Settings", icon: SlidersHorizontal },
];

function ago(t?: number) {
  if (!t) return "";
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function Sidebar({ page, setPage }: { page: Page; setPage: (p: Page) => void }) {
  const { cfg, setCfg, data, file, profiles, openProfile, createProfile, save } = useStore();
  const open = cfg.sidebarOpen;
  const [menu, setMenu] = useState(false);
  const [newName, setNewName] = useState<string | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);

  const openReviews = data ? data.reviews.filter((r) => !r.done).length : 0;
  const team = data?.teamName || "No team";
  const saveText = save.kind === "error" ? "Not saved" : save.kind === "saving" ? "Saving…" : save.at ? `Saved ${ago(save.at)}` : "Saved";

  // Icons never move: every row keeps the same left padding open or collapsed (icon centered in the 64px rail),
  // and labels stay rendered, fading out and getting clipped as the width shrinks. Nothing re-centers mid-animation.
  const fade = cx("shrink-0 whitespace-nowrap text-clip transition-opacity duration-150", open ? "opacity-100" : "pointer-events-none opacity-0");
  return (
    <aside className={cx("flex h-full shrink-0 flex-col border-r border-line bg-card px-3 py-4 transition-[width] duration-150 ease-out", open ? "w-[220px]" : "w-[64px]")}>
      <div className="flex h-8 items-center gap-2.5 overflow-hidden pl-1">
        <img src="/app-icon.png" alt="" className="h-8 w-8 shrink-0 rounded-lg" />
        <span className={cx(fade, "text-[14px] font-semibold")}>Team Tracker</span>
      </div>

      <div className="relative mt-4">
        <button
          type="button"
          onClick={() => setMenu(!menu)}
          title={`${team}${file ? ` · ${file}` : ""}`}
          className="flex h-11 w-full items-center gap-2.5 overflow-hidden rounded-lg px-1 hover:bg-muted"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-fg2">{initials(team)}</span>
          <span className={cx(fade, "flex w-[140px] flex-col items-start")}>
            <span className="w-full truncate text-left text-[13px] font-medium">{team}</span>
            <span className="w-full truncate text-left text-[11px] text-sub">{file ?? ""}</span>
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
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-semibold">{initials(p.name)}</span>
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

      <nav className="mt-3 flex flex-col gap-1">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            title={`${open ? "" : id === "review" && openReviews ? `${label} · ${openReviews} open` : label}${open ? "" : " · "}Ctrl+${NAV.findIndex((n) => n.id === id) + 1}`}
            onClick={() => setPage(id)}
            disabled={!data && id !== "settings"}
            className={cx(
              "relative flex h-9 items-center gap-2.5 rounded-md px-[11px] text-[13px]",
              page === id ? "bg-muted font-semibold text-fg" : "text-sub hover:bg-muted hover:text-fg",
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
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-2">
        <div
          title={save.kind === "error" ? save.message : save.backupAt ? `Backup ${ago(save.backupAt)}` : "Backups are made once a day"}
          className={cx("flex h-7 items-center gap-2 overflow-hidden pl-4 text-[11px]", save.kind === "error" ? "text-bad" : "text-sub")}
        >
          <span className={cx("h-2 w-2 shrink-0 rounded-full", save.kind === "error" ? "bg-bad" : save.kind === "saving" ? "bg-mid" : "bg-good")} />
          <span className={fade}>{saveText}</span>
        </div>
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
