import { Ban, Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { scoreShort } from "../lib/score";
import { useTeam } from "../lib/store";
import { SLOT_ROLES, type Attack, type Game, type Scoring } from "../lib/types";
import { Portrait, RoleIcon } from "./art";
import { cx } from "./ui";

const CHIP = "inline-flex h-[22px] min-w-[26px] items-center justify-center rounded-md border px-1.5 text-[11px] font-semibold";
const GOOD = "border-good-line bg-good-bg text-good";
const BAD = "border-bad-line bg-bad-bg text-bad";
const OFF = "border-line bg-card text-faint";

/** Every scoring detail of one map, laid out for a side panel. */
export function ScoreDetail({ g, scoring }: { g: Game; scoring: Scoring }) {
  if (scoring === "control" || scoring === "flashpoint") {
    if (!g.points.length) return <span className="text-[12px] text-faint">No rounds entered</span>;
    return (
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.max(g.points.length, scoring === "control" ? 3 : 5)}, minmax(0, 1fr))` }}>
        {g.points.map((p, i) => (
          <div key={i} title={`${scoring === "control" ? "Round" : "Point"} ${i + 1}: ${p.point || "?"} · ${p.result || "–"}`} className="flex min-w-0 flex-col gap-1 rounded-lg border border-line px-2 py-1.5">
            <span className="text-[10px] text-sub">{scoring === "control" ? "R" : "P"}{i + 1}</span>
            <span className="truncate text-[12px] font-medium">{p.point || "–"}</span>
            <span className={cx(CHIP, "w-full", p.result === "W" ? GOOD : p.result === "L" ? BAD : OFF)}>{p.result || "–"}</span>
          </div>
        ))}
      </div>
    );
  }
  if (scoring === "push") {
    // Only our distance is colored: green when we won the map, red when we lost.
    const ours = g.result === "W" ? "text-good" : g.result === "L" ? "text-bad" : "text-fg";
    const box = (side: "us" | "them", m: number | null, full: boolean) => (
      <div className={cx("flex h-[40px] items-center rounded-lg border px-3", side === "us" ? "border-us-line bg-us-bg" : "border-them-line bg-them-bg")}
        title={side === "us" ? "Our push" : "Their push"}>
        <span className={cx("text-[15px] font-semibold", side === "us" ? ours : "text-fg2")}>{full ? "Full push" : m === null ? "–" : `${m}m`}</span>
      </div>
    );
    return (
      <div className="grid grid-cols-2 gap-1.5">
        {box("us", g.pushUs, g.pushUsFull)}
        {box("them", g.pushThem, g.pushThemFull)}
      </div>
    );
  }
  const side = (a: Attack, on: string, which: "us" | "them") => (
    <span className={cx("flex h-[30px] min-w-0 items-center gap-2 rounded-lg border px-1.5", which === "us" ? "border-us-line bg-us-bg" : "border-them-line bg-them-bg")}>
      <span className="flex shrink-0 gap-1">{["A", "B", "C"].map((c, i) => <span key={c} className={cx(CHIP, a.caps > i ? on : OFF)}>{c}</span>)}</span>
      <span className="truncate text-[12px] text-fg2">
        {a.caps >= 3 ? (a.time ? `Full, ${a.time} left` : "Full")
          : a.caps === 0 ? (a.meters ? `${a.meters}m short of A` : "No progress")
          : a.meters ? `+${a.meters}m past ${"ABC"[a.caps - 1]}` : `Held at ${"ABC"[a.caps - 1]}`}
      </span>
    </span>
  );
  const rounds = [{ us: g.us, them: g.them }, ...(g.ot ?? [])];
  return (
    <div className="flex flex-col gap-1">
      {rounds.map((r, i) => (
        <div key={i} className="grid grid-cols-[30px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1.5">
          <span className="text-[11px] font-medium text-sub">{i ? `OT${rounds.length > 2 ? i : ""}` : "R1"}</span>
          {side(r.us, GOOD, "us")}
          {side(r.them, BAD, "them")}
        </div>
      ))}
    </div>
  );
}

/** Both lineups as two rows (Us, then Them), one column per slot, swaps shown with ›. */
/** Both lineups plus bans. Us on top, Them below; each row ends with that side's ban.
 * Role icons sit centered over each slot's first portrait. `tint` colors each side's whole row. */
export function LineupDetail({ g, tint = true }: { g: Game; tint?: boolean }) {
  const { data } = useTeam();
  const roleOf = new Map(data.players.map((p) => [p.name, p.role]));
  const cols = "grid grid-cols-[repeat(5,minmax(0,1fr))_30px] items-center gap-x-2 px-2";
  const heroes = (list: string[]) => (
    <span className="flex min-w-0 items-center gap-0.5" title={list.length > 1 ? `Swapped: ${list.join(" › ")}` : list[0]}>
      {list.length ? list.map((h, k) => (
        <span key={h} className="flex shrink-0 items-center gap-0.5">
          {k > 0 && <span className="text-[10px] text-faint">›</span>}
          <Portrait hero={h} size={k ? 20 : 26} />
        </span>
      )) : <span className="flex w-[26px] justify-center text-[12px] text-faint">–</span>}
    </span>
  );
  const ban = (hero: string) => hero
    ? <span title={`Ban: ${hero}`}><Portrait hero={hero} size={26} /></span>
    : <span className="flex w-[26px] justify-center text-[12px] text-faint">–</span>;
  const row = (side: "us" | "them") => cx(
    cols, "rounded-lg py-1.5",
    tint ? (side === "us" ? "border border-us-line bg-us-bg" : "border border-them-line bg-them-bg") : "border border-transparent",
  );
  return (
    <div className="flex flex-col gap-1">
      <div className={cx(cols, "border border-transparent")}>
        {SLOT_ROLES.map((r, i) => (
          <span key={i} className="flex w-[26px] justify-center"><RoleIcon role={r} size={13} className="opacity-70" /></span>
        ))}
        <span className="flex w-[26px] justify-center text-sub" title="Ban"><Ban size={13} /></span>
      </div>
      <div className={row("us")}>
        {g.ours.map((s, i) => (
          <span key={i} className="flex min-w-0 flex-col gap-0.5">
            {heroes(s.heroes)}
            <span className="flex min-w-0 items-center gap-1 text-[11px] text-sub">
              {s.player && roleOf.get(s.player) !== SLOT_ROLES[i] && <RoleIcon role={roleOf.get(s.player) ?? ""} size={11} />}
              <span className="truncate">{s.player || "–"}</span>
            </span>
          </span>
        ))}
        <span className="self-start">{ban(g.ourBan)}</span>
      </div>
      <div className={row("them")}>
        {g.theirs.map((s, i) => <span key={i}>{heroes(s.heroes)}</span>)}
        {ban(g.theirBan)}
      </div>
    </div>
  );
}

/** Replay code shown as a button: click copies it. */
export function ReplayCode({ code, className, onArt }: { code: string; className?: string; onArt?: boolean }) {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1200); return () => clearTimeout(t); }, [done]);
  if (!code) return <span className={cx("inline-flex items-center text-[11px]", onArt ? "text-white/70" : "text-faint", className)}>No code</span>;
  return (
    <button
      type="button"
      title="Copy replay code"
      onClick={(e) => { e.stopPropagation(); void navigator.clipboard?.writeText(code); setDone(true); }}
      className={cx(
        "inline-flex h-[22px] shrink-0 items-center gap-1 rounded-md border px-1.5 font-mono text-[11px]",
        onArt ? "border-white/35 bg-black/35 font-semibold text-white backdrop-blur-sm hover:bg-black/55"
          : "border-line bg-card text-fg2 hover:border-sub hover:text-fg",
        className,
      )}
    >
      {done ? <Check size={13} className={onArt ? "text-white" : "text-good"} /> : <Copy size={12} className={onArt ? "text-white/80" : "text-faint"} />}
      {code}
    </button>
  );
}

/** Short score text. On Push only our distance is colored: green if we won the map, red if we lost. */
export function ScoreText({ g, scoring, onArt }: { g: Game; scoring: Scoring; onArt?: boolean }) {
  const text = scoreShort(g, scoring);
  if (!text) return <>–</>;
  if (scoring !== "push") return <>{text}</>;
  const [us, them] = text.split(" vs ");
  const tone = g.result === "W" ? (onArt ? "text-[#4ade80]" : "text-good") : g.result === "L" ? (onArt ? "text-[#f87171]" : "text-bad") : "";
  return <><span className={cx("font-semibold", tone)}>{us}</span> vs {them}</>;
}

/** Scoring type of a map, by its mode. */
export function useScoring(map: string): Scoring {
  const { cfg } = useTeam();
  const mode = cfg.maps.find((m) => m.name === map)?.mode;
  return cfg.modes.find((m) => m.name === mode)?.scoring ?? "control";
}
