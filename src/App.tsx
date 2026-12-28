import { useEffect, useState } from "react";
import { QuickSearch } from "./components/Search";
import { NAV, Sidebar, type Page } from "./components/Sidebar";
import { ArtStyles } from "./components/art";
import { Button, Input, UndoBar } from "./components/ui";
import { startSeries } from "./lib/entry";
import { goTo, openSeries, usePageState } from "./lib/pageState";
import { useSaveState, useStore } from "./lib/store";
import { LogPage } from "./pages/Log";
import { MapsPage } from "./pages/Maps";
import { PlayersPage } from "./pages/Players";
import { CompsPage } from "./pages/Comps";
import { BansPage } from "./pages/Bans";
import { PartnersPage } from "./pages/Partners";
import { ReviewPage } from "./pages/Review";
import { SettingsPage } from "./pages/Settings";
// Every page ships in the one bundle on purpose: split-out pages made the first visit to each page lag.

function useTheme() {
  const { cfg } = useStore();
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = cfg.theme === "dark" || (cfg.theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [cfg.theme]);
}

export function App() {
  const { ready, cfg, data, update } = useStore();
  const [page] = usePageState<Page>("page", "maps");
  useTheme();
  // Ctrl+1–8 jumps to the pages in sidebar order.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1 || n > NAV.length) return;
      const id = NAV[n - 1].id;
      if (!data && id !== "settings") return;
      e.preventDefault();
      goTo(id);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [data]);
  // Ctrl+N / Ctrl+M start a scrim or match from any page.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (!data || !e.ctrlKey || e.altKey || e.shiftKey || (k !== "n" && k !== "m")) return;
      e.preventDefault();
      if (e.repeat) return; // held down: one series is enough
      openSeries(startSeries(update, data, cfg, k === "n" ? "Scrim" : "Match"), true);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [data, cfg, update]);
  if (!ready) return null;
  return (
    <div className="flex h-full">
      <ArtStyles />
      <Sidebar page={page} setPage={goTo} />
      <main className="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden px-8 py-6">
        <SaveError />
        {!data && page !== "settings" ? <Welcome /> : <PageView page={page} />}
      </main>
      <UndoBar />
      <QuickSearch />
    </div>
  );
}

/** Says why the last save failed; saving keeps retrying while a team is open. */
function SaveError() {
  const { data } = useStore();
  const save = useSaveState();
  if (save.kind !== "error") return null;
  return (
    <div className="flex h-9 shrink-0 items-center rounded-md border border-bad-line bg-bad-bg px-3 text-[13px] text-bad">
      <span className="truncate">{save.message}{data ? " Retrying…" : ""}</span>
    </div>
  );
}

function PageView({ page }: { page: Page }) {
  switch (page) {
    case "log": return <LogPage />;
    case "maps": return <MapsPage />;
    case "players": return <PlayersPage />;
    case "comps": return <CompsPage />;
    case "bans": return <BansPage />;
    case "partners": return <PartnersPage />;
    case "review": return <ReviewPage />;
    case "settings": return <SettingsPage />;
  }
}

function Welcome() {
  const { createProfile } = useStore();
  const [name, setName] = useState("");
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="flex w-[380px] flex-col gap-4 rounded-[10px] border border-line bg-card p-6">
        <div>
          <h1 className="m-0 text-[18px] font-semibold">Create your team</h1>
          <p className="m-0 mt-1 text-[13px] text-sub">Each team is saved as its own Excel file.</p>
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void createProfile(name.trim(), false); }}>
          <Input autoFocus placeholder="Team name" value={name} onChange={(e) => setName(e.target.value)} />
          <Button variant="primary" type="submit">Create</Button>
        </form>
        <Button onClick={() => void createProfile("Sample Team", true)}>Explore with sample data</Button>
      </div>
    </div>
  );
}
