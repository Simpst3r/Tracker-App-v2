import { lazy, Suspense, useEffect, useState } from "react";
import { Sidebar, type Page } from "./components/Sidebar";
import { Button, Input } from "./components/ui";
import { useStore } from "./lib/store";
import { LogPage } from "./pages/Log";

// The Match log opens first, so it ships in the main bundle. Other pages (and the chart library,
// used only on Maps) load as their own chunks, then get warmed up once the app is idle.
const load = {
  maps: () => import("./pages/Maps").then((m) => ({ default: m.MapsPage })),
  players: () => import("./pages/Players").then((m) => ({ default: m.PlayersPage })),
  comps: () => import("./pages/Comps").then((m) => ({ default: m.CompsPage })),
  bans: () => import("./pages/Bans").then((m) => ({ default: m.BansPage })),
  partners: () => import("./pages/Partners").then((m) => ({ default: m.PartnersPage })),
  review: () => import("./pages/Review").then((m) => ({ default: m.ReviewPage })),
  settings: () => import("./pages/Settings").then((m) => ({ default: m.SettingsPage })),
};
const MapsPage = lazy(load.maps);
const PlayersPage = lazy(load.players);
const CompsPage = lazy(load.comps);
const BansPage = lazy(load.bans);
const PartnersPage = lazy(load.partners);
const ReviewPage = lazy(load.review);
const SettingsPage = lazy(load.settings);

function usePreload() {
  useEffect(() => {
    const idle = (window as { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300));
    idle(() => { for (const f of Object.values(load)) void f(); });
  }, []);
}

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
  const { ready, data, save } = useStore();
  const [page, setPage] = useState<Page>("log");
  useTheme();
  usePreload();
  if (!ready) return null;
  return (
    <div className="flex h-full">
      <Sidebar page={page} setPage={setPage} />
      <main className="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden px-8 py-6">
        {save.kind === "error" && (
          <div className="flex h-9 shrink-0 items-center rounded-md border border-bad-line bg-bad-bg px-3 text-[13px] text-bad">
            <span className="truncate">{save.message} Retrying…</span>
          </div>
        )}
        {!data && page !== "settings" ? <Welcome /> : <Suspense fallback={null}><PageView page={page} /></Suspense>}
      </main>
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
