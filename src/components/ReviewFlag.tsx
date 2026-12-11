import { useTeam } from "../lib/store";
import { today } from "../lib/stats";
import type { Game, Priority } from "../lib/types";
import { uid } from "../lib/workbook";
import { cx, Label, Select } from "./ui";

/** Review priority (click again to clear) plus who asked and who it is for. */
export function ReviewFlag({ g }: { g: Game }) {
  const { data, update } = useTeam();
  const r = data.reviews.find((x) => x.gameId === g.id);
  const people = ["Coach", ...data.players.filter((p) => p.active).map((p) => p.name)];
  const setPri = (p: Priority) => update((d) => {
    const ex = d.reviews.find((x) => x.gameId === g.id);
    if (ex && ex.priority === p && ex.notes.length === 0) d.reviews = d.reviews.filter((x) => x !== ex);
    else if (ex) ex.priority = p;
    else d.reviews.push({ id: uid(), gameId: g.id, priority: p, requestedBy: "Coach", forWho: "Team", done: false, created: today(), notes: [] });
  });
  const edit = (fn: (x: NonNullable<typeof r>) => void) => update((d) => { const x = d.reviews.find((y) => y.gameId === g.id); if (x) fn(x); });
  return (
    <div className="flex h-[34px] items-center gap-3">
      <Label className="w-12 shrink-0">Review</Label>
      <div className="flex gap-1">
        {(["High", "Medium", "Low"] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPri(p)}
            className={cx(
              "h-[28px] rounded-md border px-2.5 text-[12px] font-medium",
              r?.priority === p
                ? p === "High" ? "border-bad bg-bad-bg text-bad" : p === "Medium" ? "border-mid bg-mid-bg text-mid" : "border-sub bg-muted text-fg"
                : "border-line bg-card text-sub hover:bg-muted",
            )}
          >
            {p}
          </button>
        ))}
      </div>
      {r && (
        <>
          <Select aria-label="Requested by" value={r.requestedBy} onChange={(e) => edit((x) => (x.requestedBy = e.target.value))} className="h-[28px] w-[120px]">
            {[...new Set([...people, r.requestedBy])].map((p) => <option key={p} value={p}>By {p}</option>)}
          </Select>
          <Select aria-label="For" value={r.forWho} onChange={(e) => edit((x) => (x.forWho = e.target.value))} className="h-[28px] w-[120px]">
            {[...new Set(["Team", ...people.slice(1), r.forWho])].map((p) => <option key={p} value={p}>For {p}</option>)}
          </Select>
        </>
      )}
    </div>
  );
}
