/* File access. In the desktop app this calls Rust (xlsx read/write + backups).
   In a plain browser (dev preview) it falls back to localStorage. */
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Workbook } from "./workbook";
import type { ViewSheet } from "./sheetViews";

export interface ProfileInfo { name: string; file: string; modified: number }
export interface BackupInfo { file: string; name: string; modified: number; bytes: number }

export const isDesktop = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const ls = {
  get<T>(k: string, fallback: T): T {
    try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
  },
  set(k: string, v: unknown) { localStorage.setItem(k, JSON.stringify(v)); },
};

/** Runs before the window closes; the window stays open when `ready` returns false. */
export function onClose(ready: () => Promise<boolean>): () => void {
  if (!isDesktop) {
    const h = () => void ready();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }
  const off = getCurrentWindow().onCloseRequested(async (e) => { if (!(await ready())) e.preventDefault(); });
  return () => void off.then((f) => f());
}

export async function dataDir(): Promise<string> {
  return isDesktop ? invoke<string>("data_dir") : "(browser storage)";
}

export async function listProfiles(): Promise<ProfileInfo[]> {
  if (isDesktop) return invoke<ProfileInfo[]>("list_profiles");
  return ls.get<ProfileInfo[]>("tt:profiles", []);
}

export async function loadProfile(file: string): Promise<Workbook> {
  if (isDesktop) return invoke<Workbook>("load_profile", { file });
  return ls.get<Workbook>(`tt:wb:${file}`, {});
}

/** Writes the workbook. Returns the backup file name when a dated backup was made. */
/** Styled view sheets (read-only, rebuilt each save) go first; the browser preview keeps only the data. */
export async function saveProfile(file: string, workbook: Workbook, keep: number, styled: Record<string, ViewSheet> = {}): Promise<string | null> {
  if (isDesktop) return invoke<string | null>("save_profile", { file, workbook: { ...styled, ...workbook }, keep });
  ls.set(`tt:wb:${file}`, workbook);
  const list = ls.get<ProfileInfo[]>("tt:profiles", []);
  const name = file.replace(/\.xlsx$/i, "");
  const next = [...list.filter((p) => p.file !== file), { name, file, modified: Date.now() }];
  ls.set("tt:profiles", next.sort((a, b) => a.name.localeCompare(b.name)));
  return null;
}

export async function deleteProfile(file: string): Promise<void> {
  if (isDesktop) return invoke("delete_profile", { file });
  localStorage.removeItem(`tt:wb:${file}`);
  ls.set("tt:profiles", ls.get<ProfileInfo[]>("tt:profiles", []).filter((p) => p.file !== file));
}

export async function backupNow(file: string, keep: number): Promise<string | null> {
  if (isDesktop) return invoke<string | null>("backup_now", { file, keep });
  return null;
}

export async function listBackups(file: string): Promise<BackupInfo[]> {
  if (isDesktop) return invoke<BackupInfo[]>("list_backups", { file });
  return [];
}

export async function restoreBackup(file: string, backup: string): Promise<void> {
  if (isDesktop) return invoke("restore_backup", { file, backup });
}

export async function openFolder(which: "data" | "backups"): Promise<void> {
  if (isDesktop) return invoke("open_folder", { which });
}

export async function loadConfigRaw(): Promise<string | null> {
  if (isDesktop) return invoke<string | null>("load_config");
  return localStorage.getItem("tt:config");
}

export async function saveConfigRaw(json: string): Promise<void> {
  if (isDesktop) return invoke("save_config", { json });
  try { localStorage.setItem("tt:config", json); } catch { /* quota: art too large for browser preview */ }
}

export function fileNameFor(name: string): string {
  const clean = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").trim() || "Team";
  return `${clean}.xlsx`;
}
