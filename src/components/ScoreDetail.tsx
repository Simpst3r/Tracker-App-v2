import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { payloadSummary } from "../lib/score";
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
    const side = (label: string, m: number | null, full: boolean, win: boolean) => (
      <div className="flex h-[46px] flex-col justify-center rounded-lg border border-line px-3">
        <span className="text-[11px] text-sub">{label} pushed</span>
        <span className={cx("text-[15px] font-semibold", win ? "text-good" : "text-fg")}>{full ? "Full push" : m === null ? "–" : `${m}m`}</span>
      </div>
    );
    const us = g.pushUsFull ? Infinity : g.pushUs ?? -1, them = g.pushThemFull ? Infinity : g.pushThem ?? -1;
    return (
      <div className="grid grid-cols-2 gap-1.5">
        {side("We", g.pushUs, g.pushUsFull, us > them)}
        {side("They", g.pushThem, g.pushThemFull, them > us)}
      </div>
    );
  }
  const sum = payloadSummary(g);
  const row = (label: string, a: Attack, on: string) => (
    <div className="grid h-[30px] grid-cols-[40px_auto_minmax(0,1fr)] items-center gap-2">
      <span className="text-[12px] text-sub">{label}</span>
      <span className="flex gap-1">{["A", "B", "C"].map((c, i) => <span key={c} className={cx(CHIP, a.caps > i ? on : OFF)}>{c}</span>)}</span>
      <span className="truncate text-[12px] text-fg2">
        {a.caps >= 3 ? (a.time ? `Finished, ${a.time} left` : "Finished")
          : a.caps === 0 ? (a.meters ? `${a.meters}m short of A` : "No progress")
          : a.meters ? `+${a.meters}m past ${"ABC"[a.caps - 1]}` : `Held at ${"ABC"[a.caps - 1]}`}
      </span>
    </div>
  );
  return (
    <div className="flex flex-col gap-1">
      {row("Us", g.us, GOOD)}
      {row("Them", g.them, BAD)}
      {sum.res && <span className={cx("text-[12px] font-medium", sum.res === "W" ? "text-good" : sum.res === "L" ? "text-bad" : "text-sub")}>{sum.text}</span>}
    </div>
  );
}

/** Both lineups as two rows (Us, then Them), one column per slot, swaps shown with ›. */
export function LineupDetail({ g }: { g: Game }) {
  const { data } = useTeam();
  const roleOf = new Map(data.players.map((p) => [p.name, p.role]));
  const cols = "grid grid-cols-[40px_repeat(5,minmax(0,1fr))] items-center gap-x-2";
  const heroes = (list: string[]) => (
    <span className="flex min-w-0 items-center gap-0.5" title={list.length > 1 ? `Swapped: ${list.join(" › ")}` : list[0]}>
      {list.length ? list.map((h, k) => (
        <span key={h} className="flex items-center gap-0.5">
          {k > 0 && <span className="text-[10px] text-faint">›</span>}
          <Portrait hero={h} size={k ? 20 : 26} />
        </span>
      )) : <span className="text-[12px] text-faint">–</span>}
    </span>
  );
  return (
    <div className="flex flex-col gap-1.5">
      <div className={cols}>
        <span />
        {SLOT_ROLES.map((r, i) => <RoleIcon key={i} role={r} size={13} className="opacity-70" />)}
      </div>
      <div className={cols}>
        <span className="text-[12px] text-sub">Us</span>
        {g.ours.map((s, i) => (
          <span key={i} className="flex min-w-0 flex-col gap-0.5">
            {heroes(s.heroes)}
            <span className="flex min-w-0 items-center gap-1 text-[11px] text-sub">
              {s.player && roleOf.get(s.player) !== SLOT_ROLES[i] && <RoleIcon role={roleOf.get(s.player) ?? ""} size={11} />}
              <span className="truncate">{s.player || "–"}</span>
            </span>
          </span>
        ))}
      </div>
      <div className={cols}>
        <span className="text-[12px] text-sub">Them</span>
        {g.theirs.map((s, i) => <span key={i}>{heroes(s.heroes)}</span>)}
      </div>
    </div>
  );
}

/** Replay code shown as a button: click copies it. */
export function ReplayCode({ code, className }: { code: string; className?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1200); return () => clearTimeout(t); }, [done]);
  if (!code) return <span className={cx("text-[11px] text-faint", className)}>No code</span>;
  return (
    <button
      type="button"
      title="Copy replay code"
      onClick={(e) => { e.stopPropagation(); void navigator.clipboard?.writeText(code); setDone(true); }}
      className={cx("inline-flex h-[22px] items-center gap-1 rounded-md border border-line bg-card px-1.5 font-mono text-[11px] text-fg2 hover:border-sub hover:text-fg", className)}
    >
      {done ? <Check size={12} className="text-good" /> : <Copy size={11} className="text-faint" />}
      {code}
    </button>
  );
}

/** Scoring type of a map, by its mode. */
export function useScoring(map: string): Scoring {
  const { cfg } = useTeam();
  const mode = cfg.maps.find((m) => m.name === map)?.mode;
  return cfg.modes.find((m) => m.name === mode)?.scoring ?? "control";
}
