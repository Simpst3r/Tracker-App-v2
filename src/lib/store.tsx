import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as be from "./backend";
import { defaultConfig } from "./defaults";
import { defaultFilter, type Filter } from "./stats";
import type { Config, TeamData } from "./types";
import { fromWorkbook, toWorkbook } from "./workbook";
import { sheetViews } from "./sheetViews";
import { clearPageState, commitTyping } from "./pageState";
import { applyRenames } from "./renames";
import { undoConfig, undoData } from "./undo";

export type SaveState = { kind: "idle" | "pending" | "saving" | "saved" | "error"; message?: string; at?: number; backupAt?: number };

interface Store {
  ready: boolean;
  cfg: Config;
  setCfg: (fn: (c: Config) => Config) => void;
  profiles: be.ProfileInfo[];
  file: string | null;
  data: TeamData | null;
  update: (fn: (d: TeamData) => void) => void;
  /** Deletes right away and offers Undo for a few seconds. */
  remove: (label: string, fn: (d: TeamData) => void) => void;
  removeCfg: (label: string, fn: (c: Config) => Config) => void;
  undo: { label: string; run: () => void; key: number } | null;
  dismissUndo: () => void;
  /** Writes anything not saved yet. False when the file could not be written. */
  flush: () => Promise<boolean>;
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
/** Save progress changes three times per edit. It is kept apart so only the parts that show it draw again. */
const SaveCtx = createContext<SaveState>({ kind: "idle" });
export const useSaveState = () => useContext(SaveCtx);
/** For big lists next to an editor: what is inside follows a moment later, in the background,
 *  so a click or key in the editor never waits for the whole list to draw again. Children must be memoized. */
export function Background({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useDeferredValue(useStore())}>{children}</Ctx.Provider>;
}
/** For pages that only render with a team open. */
export const useTeam = () => {
  const s = useStore();
  return { ...s, data: s.data as TeamData };
};

export const emptyTeam = (name: string): TeamData => ({
  teamName: name, event: "", shortName: "", shortEvent: "", players: [], series: [], games: [], reviews: [], partners: [], comps: [],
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
  const [undo, setUndo] = useState<Store["undo"]>(null);
  // Every edit bumps `edits`; a save records the number it wrote. They only match when the file has everything.
  const edits = useRef(0);
  const written = useRef(0);
  const running = useRef<Promise<boolean> | null>(null);
  const dataRef = useRef<TeamData | null>(null);
  const fileRef = useRef<string | null>(null);
  const saveKind = useRef(save.kind);
  saveKind.current = save.kind;
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  const modeOf = useCallback((map: string) => cfgRef.current.maps.find((m) => m.name === map)?.mode ?? "", []);

  /** One write at a time. Edits made while it runs stay marked as unsaved. */
  const writeNow = useCallback((): Promise<boolean> => {
    if (running.current) return running.current;
    const f = fileRef.current, d = dataRef.current;
    if (!f || !d || edits.current === written.current) return Promise.resolve(true);
    const upTo = edits.current;
    setSave((s) => ({ ...s, kind: "saving" }));
    const job = (async () => {
      try {
        const backup = await be.saveProfile(f, toWorkbook(d, modeOf), cfgRef.current.backupsKept, sheetViews(d, cfgRef.current));
        written.current = upTo;
        setSave((s) => ({ kind: edits.current === upTo ? "saved" : "pending", at: Date.now(), backupAt: backup ? Date.now() : s.backupAt }));
        return true;
      } catch (e) {
        setSave({ kind: "error", message: String(e) });
        return false;
      } finally {
        running.current = null;
      }
    })();
    running.current = job;
    return job;
  }, [modeOf]);

  const flush = useCallback(async () => {
    while (fileRef.current && (running.current || edits.current !== written.current)) if (!(await writeNow())) return false;
    return true;
  }, [writeNow]);

  // Debounced autosave; retries while the file is locked (e.g. open in Excel).
  useEffect(() => {
    if (!file || !data || edits.current === written.current) return;
    const t = setTimeout(() => void writeNow(), save.kind === "error" ? 4000 : 500);
    return () => clearTimeout(t);
  }, [data, file, writeNow, save.kind, save.at]);

  const setCfg = useCallback((fn: (c: Config) => Config) => {
    const next = fn(cfgRef.current);
    cfgRef.current = next;
    setCfgState(next);
    void be.saveConfigRaw(JSON.stringify(next));
  }, []);

  const update = useCallback((fn: (d: TeamData) => void) => {
    if (!dataRef.current) return;
    const next = structuredClone(dataRef.current);
    fn(next);
    dataRef.current = next;
    edits.current++;
    setData(next);
  }, []);

  const offerUndo = useCallback((label: string, run: () => void) => {
    setUndo((u) => ({ label, key: (u?.key ?? 0) + 1, run: () => { run(); setUndo(null); } }));
  }, []);
  const dismissUndo = useCallback(() => setUndo(null), []);
  const remove = useCallback((label: string, fn: (d: TeamData) => void) => {
    const before = dataRef.current;
    if (!before) return;
    update(fn);
    const back = undoData(before, dataRef.current!);
    offerUndo(label, () => update(back));
  }, [update, offerUndo]);
  const removeCfg = useCallback((label: string, fn: (c: Config) => Config) => {
    const before = cfgRef.current;
    setCfg(fn);
    const back = undoConfig(before, cfgRef.current);
    offerUndo(label, () => setCfg(back));
  }, [setCfg, offerUndo]);

  const refreshProfiles = useCallback(async () => setProfiles(await be.listProfiles()), []);

  const load = useCallback(async (f: string) => {
    const wb = await be.loadProfile(f);
    const d = applyRenames(fromWorkbook(wb), cfgRef.current);
    if (!d.teamName) d.teamName = f.replace(/\.xlsx$/i, "");
    fileRef.current = f;
    dataRef.current = d;
    written.current = edits.current;
    setUndo(null);
    clearPageState();
    setFile(f);
    setData(d);
    setSave({ kind: "idle" });
    setFilter(defaultFilter());
    setCfg((c) => ({ ...c, lastProfile: f }));
  }, [setCfg]);

  /** Saves the open team first, so its last edits are never left behind. */
  const openProfile = useCallback(async (f: string) => { if (await flush()) await load(f); }, [flush, load]);
  /** Reads the file again as it is on disk (after a restore). */
  const reloadProfile = useCallback(async () => { if (file) await load(file); }, [file, load]);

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
    if (f === fileRef.current && !(await flush())) return;
    await be.deleteProfile(f);
    const list = await be.listProfiles();
    setProfiles(list);
    if (f === file) {
      if (list[0]) await openProfile(list[0].file);
      else { fileRef.current = null; dataRef.current = null; setUndo(null); setFile(null); setData(null); }
    }
  }, [file, openProfile, flush]);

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
      // Map names are measured to fit their tiles, so the font has to be there first.
      try { await document.fonts.load('500 13px "Inter Variable"'); } catch { /* the fallback font still works */ }
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Closing waits for the last save. If the file can't be written, the first try stays open and says why.
  useEffect(() => be.onClose(async () => {
    commitTyping();
    const stuck = saveKind.current === "error";
    if ((await flush()) || stuck) return true;
    setSave((s) => ({ ...s, message: `${s.message} Close again to quit without saving.` }));
    return false;
  }), [flush]);

  const value = useMemo<Store>(() => ({
    ready, cfg, setCfg, profiles, file, data, update, remove, removeCfg, undo, dismissUndo, flush, filter, setFilter,
    openProfile, createProfile, removeProfile, reloadProfile, refreshProfiles,
  }), [ready, cfg, setCfg, profiles, file, data, update, remove, removeCfg, undo, dismissUndo, flush, filter, openProfile, createProfile, removeProfile, reloadProfile, refreshProfiles]);

  return <Ctx.Provider value={value}><SaveCtx.Provider value={save}>{children}</SaveCtx.Provider></Ctx.Provider>;
}
