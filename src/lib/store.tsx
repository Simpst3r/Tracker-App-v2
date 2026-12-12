import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as be from "./backend";
import { defaultConfig } from "./defaults";
import { defaultFilter, type Filter } from "./stats";
import type { Config, TeamData } from "./types";
import { fromWorkbook, toWorkbook } from "./workbook";
import { sheetViews } from "./sheetViews";

export type SaveState = { kind: "idle" | "saving" | "saved" | "error"; message?: string; at?: number; backupAt?: number };

interface Store {
  ready: boolean;
  cfg: Config;
  setCfg: (fn: (c: Config) => Config) => void;
  profiles: be.ProfileInfo[];
  file: string | null;
  data: TeamData | null;
  update: (fn: (d: TeamData) => void) => void;
  save: SaveState;
  filter: Filter;
  setFilter: (f: Filter) => void;
  openProfile: (file: string) => Promise<void>;
  createProfile: (name: string, sample: boolean) => Promise<void>;
  removeProfile: (file: string) => Promise<void>;
  reloadProfile: () => Promise<void>;
  refreshProfiles: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("Store missing");
  return s;
};
/** For pages that only render with a team open. */
export const useTeam = () => {
  const s = useStore();
  return { ...s, data: s.data as TeamData };
};

export const emptyTeam = (name: string): TeamData => ({
  teamName: name, players: [], series: [], games: [], reviews: [], partners: [], comps: [],
});

/** Fill in keys added in later versions, keep the user's values. */
function mergeConfig(raw: Partial<Config> | null): Config {
  const d = defaultConfig();
  if (!raw) return d;
  return {
    ...d, ...raw,
    legend: { ...d.legend, ...(raw.legend ?? {}) },
    worth: {
      lowPct: { ...d.worth.lowPct, ...(raw.worth?.lowPct ?? {}) },
      streak: { ...d.worth.streak, ...(raw.worth?.streak ?? {}) },
      dropping: { ...d.worth.dropping, ...(raw.worth?.dropping ?? {}) },
      problemHero: { ...d.worth.problemHero, ...(raw.worth?.problemHero ?? {}) },
    },
    roleIcons: raw.roleIcons ?? {},
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [cfg, setCfgState] = useState<Config>(defaultConfig);
  const [profiles, setProfiles] = useState<be.ProfileInfo[]>([]);
  const [file, setFile] = useState<string | null>(null);
  const [data, setData] = useState<TeamData | null>(null);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [filter, setFilter] = useState<Filter>(defaultFilter);
  const dirty = useRef(false);
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  const modeOf = useCallback((map: string) => cfgRef.current.maps.find((m) => m.name === map)?.mode ?? "", []);

  const writeNow = useCallback(async (f: string, d: TeamData) => {
    setSave((s) => ({ ...s, kind: "saving" }));
    try {
      const backup = await be.saveProfile(f, toWorkbook(d, modeOf), cfgRef.current.backupsKept, sheetViews(d, cfgRef.current));
      dirty.current = false;
      setSave((s) => ({ kind: "saved", at: Date.now(), backupAt: backup ? Date.now() : s.backupAt }));
    } catch (e) {
      setSave({ kind: "error", message: String(e) });
    }
  }, [modeOf]);

  // Debounced autosave; retries while the file is locked (e.g. open in Excel).
  useEffect(() => {
    if (!file || !data || !dirty.current) return;
    const t = setTimeout(() => void writeNow(file, data), save.kind === "error" ? 4000 : 500);
    return () => clearTimeout(t);
  }, [data, file, writeNow, save.kind]);

  const setCfg = useCallback((fn: (c: Config) => Config) => {
    setCfgState((c) => {
      const next = fn(c);
      void be.saveConfigRaw(JSON.stringify(next));
      return next;
    });
  }, []);

  const update = useCallback((fn: (d: TeamData) => void) => {
    setData((d) => {
      if (!d) return d;
      const next = structuredClone(d);
      fn(next);
      dirty.current = true;
      return next;
    });
  }, []);

  const refreshProfiles = useCallback(async () => setProfiles(await be.listProfiles()), []);

  const openProfile = useCallback(async (f: string) => {
    const wb = await be.loadProfile(f);
    const d = fromWorkbook(wb);
    if (!d.teamName) d.teamName = f.replace(/\.xlsx$/i, "");
    setFile(f);
    setData(d);
    setSave({ kind: "idle" });
    setFilter(defaultFilter());
    setCfg((c) => ({ ...c, lastProfile: f }));
  }, [setCfg]);

  const reloadProfile = useCallback(async () => { if (file) await openProfile(file); }, [file, openProfile]);

  const createProfile = useCallback(async (name: string, sample: boolean) => {
    let f = be.fileNameFor(name);
    const existing = new Set((await be.listProfiles()).map((p) => p.file.toLowerCase()));
    for (let i = 2; existing.has(f.toLowerCase()); i++) f = be.fileNameFor(`${name} ${i}`);
    let d = emptyTeam(name);
    if (sample) {
      const { generateSample } = await import("./sample"); // only needed for sample teams
      const s = generateSample(cfgRef.current);
      d = { ...s.data, teamName: name };
      if (cfgRef.current.patches.length === 0) setCfg((c) => ({ ...c, patches: s.patches }));
    }
    await be.saveProfile(f, toWorkbook(d, modeOf), cfgRef.current.backupsKept, sheetViews(d, cfgRef.current));
    await refreshProfiles();
    await openProfile(f);
  }, [modeOf, openProfile, refreshProfiles, setCfg]);

  const removeProfile = useCallback(async (f: string) => {
    await be.deleteProfile(f);
    const list = await be.listProfiles();
    setProfiles(list);
    if (f === file) {
      if (list[0]) await openProfile(list[0].file);
      else { setFile(null); setData(null); }
    }
  }, [file, openProfile]);

  useEffect(() => {
    (async () => {
      let raw: Partial<Config> | null = null;
      try { const s = await be.loadConfigRaw(); raw = s ? JSON.parse(s) : null; } catch { raw = null; }
      const c = mergeConfig(raw);
      setCfgState(c);
      cfgRef.current = c;
      const list = await be.listProfiles();
      setProfiles(list);
      const pick = list.find((p) => p.file === c.lastProfile) ?? list[0];
      if (pick) {
        try { await openProfile(pick.file); } catch (e) { setSave({ kind: "error", message: String(e) }); }
      }
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save pending changes before the window closes.
  useEffect(() => {
    const h = () => { if (dirty.current && file && data) void writeNow(file, data); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [file, data, writeNow]);

  const value = useMemo<Store>(() => ({
    ready, cfg, setCfg, profiles, file, data, update, save, filter, setFilter,
    openProfile, createProfile, removeProfile, reloadProfile, refreshProfiles,
  }), [ready, cfg, setCfg, profiles, file, data, update, save, filter, openProfile, createProfile, removeProfile, reloadProfile, refreshProfiles]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
