mod store;

use std::path::PathBuf;
use tauri::Manager;

fn data_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let docs = app
        .path()
        .document_dir()
        .or_else(|_| app.path().home_dir())
        .map_err(|e| e.to_string())?;
    let dir = docs.join("Team Tracker");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn config_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("config.json"))
}

#[tauri::command]
fn data_dir(app: tauri::AppHandle) -> Result<String, String> {
    Ok(data_root(&app)?.to_string_lossy().into_owned())
}

#[tauri::command]
fn list_profiles(app: tauri::AppHandle) -> Result<Vec<store::ProfileInfo>, String> {
    store::list_profiles(&data_root(&app)?)
}

#[tauri::command]
fn load_profile(app: tauri::AppHandle, file: String) -> Result<store::Book, String> {
    store::load(&data_root(&app)?, &file)
}

#[tauri::command]
fn save_profile(app: tauri::AppHandle, file: String, workbook: store::Book, keep: usize) -> Result<Option<String>, String> {
    store::save(&data_root(&app)?, &file, &workbook, keep)
}

#[tauri::command]
fn delete_profile(app: tauri::AppHandle, file: String) -> Result<(), String> {
    store::retire(&data_root(&app)?, &file)
}

#[tauri::command]
fn backup_now(app: tauri::AppHandle, file: String, keep: usize) -> Result<Option<String>, String> {
    store::backup(&data_root(&app)?, &file, keep, true)
}

#[tauri::command]
fn list_backups(app: tauri::AppHandle, file: String) -> Result<Vec<store::BackupInfo>, String> {
    store::list_backups(&data_root(&app)?, &file)
}

#[tauri::command]
fn restore_backup(app: tauri::AppHandle, file: String, backup: String) -> Result<(), String> {
    store::restore(&data_root(&app)?, &file, &backup)
}

#[tauri::command]
fn open_folder(app: tauri::AppHandle, which: String) -> Result<(), String> {
    let root = data_root(&app)?;
    let dir = if which == "backups" { root.join("Backups") } else { root };
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    #[cfg(target_os = "windows")]
    let cmd = "explorer";
    #[cfg(target_os = "macos")]
    let cmd = "open";
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    let cmd = "xdg-open";
    std::process::Command::new(cmd).arg(dir).spawn().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_config(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let p = config_path(&app)?;
    if !p.exists() {
        return Ok(None);
    }
    std::fs::read_to_string(p).map(Some).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_config(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let p = config_path(&app)?;
    let tmp = p.with_extension("json.tmp");
    std::fs::write(&tmp, json).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &p).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Remembers window size, position and maximized state between runs.
        // The window starts hidden; the plugin restores it and shows it, so it
        // never flashes at the default size first.
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .setup(|app| {
            if let Some(w) = app.get_webview_window("main") {
                // First run (no saved state yet): open maximized.
                if !w.is_visible().unwrap_or(false) {
                    let _ = w.maximize();
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            data_dir,
            list_profiles,
            load_profile,
            save_profile,
            delete_profile,
            backup_now,
            list_backups,
            restore_backup,
            open_folder,
            load_config,
            save_config
        ])
        .run(tauri::generate_context!())
        .expect("error while running Team Tracker");
}
