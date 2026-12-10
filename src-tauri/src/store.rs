//! One .xlsx per team profile, plus dated backups under `Backups/<team>/`.

use calamine::{open_workbook_auto, Data, Reader};
use rust_xlsxwriter::{Format, Workbook};
use serde::Serialize;
use serde_json::{Map, Value};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

/// Sheet name -> rows (first row = headers). Key order is kept.
pub type Book = Map<String, Value>;

#[derive(Serialize)]
pub struct ProfileInfo {
    pub name: String,
    pub file: String,
    pub modified: u64,
}

#[derive(Serialize)]
pub struct BackupInfo {
    pub file: String,
    pub name: String,
    pub modified: u64,
    pub bytes: u64,
}

fn check_name(file: &str) -> Result<(), String> {
    let bad = file.is_empty()
        || file.contains(['/', '\\', ':'])
        || file.contains("..")
        || !file.to_lowercase().ends_with(".xlsx");
    if bad {
        Err(format!("Not a valid team file name: {file}"))
    } else {
        Ok(())
    }
}

fn stem(file: &str) -> &str {
    &file[..file.len() - 5]
}

fn mtime(p: &Path) -> u64 {
    std::fs::metadata(p)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn friendly(e: std::io::Error, path: &Path) -> String {
    if e.kind() == std::io::ErrorKind::PermissionDenied || e.raw_os_error() == Some(32) {
        format!(
            "{} is open in another program (Excel?). Close it and your changes will save.",
            path.file_name().unwrap_or_default().to_string_lossy()
        )
    } else {
        e.to_string()
    }
}

pub fn list_profiles(root: &Path) -> Result<Vec<ProfileInfo>, String> {
    let mut out = vec![];
    for entry in std::fs::read_dir(root).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let file = entry.file_name().to_string_lossy().into_owned();
        if file.starts_with("~$") || file.starts_with('.') || !file.to_lowercase().ends_with(".xlsx") {
            continue;
        }
        out.push(ProfileInfo { name: stem(&file).to_string(), modified: mtime(&entry.path()), file });
    }
    out.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(out)
}

fn cell(d: &Data) -> Value {
    match d {
        Data::Empty | Data::Error(_) => Value::Null,
        Data::String(s) => Value::String(s.clone()),
        Data::Int(i) => Value::from(*i),
        Data::Float(f) => serde_json::Number::from_f64(*f).map(Value::Number).unwrap_or(Value::Null),
        Data::Bool(b) => Value::Bool(*b),
        Data::DateTime(dt) => Value::from(dt.as_f64()),
        Data::DateTimeIso(s) | Data::DurationIso(s) => Value::String(s.clone()),
    }
}

pub fn load(root: &Path, file: &str) -> Result<Book, String> {
    check_name(file)?;
    let path = root.join(file);
    let mut book = Book::new();
    if !path.exists() {
        return Ok(book);
    }
    let mut wb = open_workbook_auto(&path).map_err(|e| format!("Could not read {file}: {e}"))?;
    for name in wb.sheet_names() {
        let range = match wb.worksheet_range(&name) {
            Ok(r) => r,
            Err(_) => continue,
        };
        let (r0, c0) = range.start().unwrap_or((0, 0));
        let mut rows: Vec<Value> = (0..r0).map(|_| Value::Array(vec![])).collect();
        for row in range.rows() {
            let mut cells: Vec<Value> = (0..c0).map(|_| Value::Null).collect();
            cells.extend(row.iter().map(cell));
            rows.push(Value::Array(cells));
        }
        book.insert(name, Value::Array(rows));
    }
    Ok(book)
}

fn write_book(path: &Path, book: &Book) -> Result<(), String> {
    let mut wb = Workbook::new();
    let head = Format::new().set_bold();
    for (name, rows) in book {
        let ws = wb.add_worksheet();
        ws.set_name(name).map_err(|e| e.to_string())?;
        let rows = rows.as_array().cloned().unwrap_or_default();
        let mut width = 0u16;
        for (r, row) in rows.iter().enumerate() {
            let cells = row.as_array().cloned().unwrap_or_default();
            width = width.max(cells.len() as u16);
            for (c, v) in cells.iter().enumerate() {
                let (r, c) = (r as u32, c as u16);
                let res = match v {
                    Value::Null => continue,
                    Value::Bool(b) => ws.write_string(r, c, if *b { "Yes" } else { "No" }).map(|_| ()),
                    Value::Number(n) => ws.write_number(r, c, n.as_f64().unwrap_or(0.0)).map(|_| ()),
                    Value::String(s) if r == 0 => ws.write_string_with_format(r, c, s, &head).map(|_| ()),
                    Value::String(s) => ws.write_string(r, c, s).map(|_| ()),
                    other => ws.write_string(r, c, other.to_string()).map(|_| ()),
                };
                res.map_err(|e| e.to_string())?;
            }
        }
        if !rows.is_empty() && width > 0 {
            ws.set_freeze_panes(1, 0).map_err(|e| e.to_string())?;
            ws.autofilter(0, 0, (rows.len() - 1) as u32, width - 1).map_err(|e| e.to_string())?;
            ws.autofit();
        }
    }
    let tmp = path.with_file_name(format!(".{}.tmp", path.file_name().unwrap_or_default().to_string_lossy()));
    wb.save(&tmp).map_err(|e| e.to_string())?;
    if let Err(e) = std::fs::rename(&tmp, path) {
        let _ = std::fs::remove_file(&tmp);
        return Err(friendly(e, path));
    }
    Ok(())
}

/// Saves the team file. Before the first save of each day the previous file
/// is copied to Backups. Returns the backup name when one was made.
pub fn save(root: &Path, file: &str, book: &Book, keep: usize) -> Result<Option<String>, String> {
    check_name(file)?;
    let made = backup(root, file, keep, false)?;
    write_book(&root.join(file), book)?;
    Ok(made)
}

fn backup_dir(root: &Path, file: &str) -> PathBuf {
    root.join("Backups").join(stem(file))
}

pub fn list_backups(root: &Path, file: &str) -> Result<Vec<BackupInfo>, String> {
    check_name(file)?;
    let dir = backup_dir(root, file);
    let mut out = vec![];
    if let Ok(rd) = std::fs::read_dir(&dir) {
        for entry in rd.flatten() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if !name.to_lowercase().ends_with(".xlsx") {
                continue;
            }
            let p = entry.path();
            out.push(BackupInfo {
                file: name.clone(),
                name: stem(&name).to_string(),
                modified: mtime(&p),
                bytes: std::fs::metadata(&p).map(|m| m.len()).unwrap_or(0),
            });
        }
    }
    // Names carry "yyyy-mm-dd HHMMSS", so name order is time order.
    out.sort_by(|a, b| b.file.cmp(&a.file));
    Ok(out)
}

/// Copies the team file into Backups. Unless `force`, only when there is no backup from today yet.
pub fn backup(root: &Path, file: &str, keep: usize, force: bool) -> Result<Option<String>, String> {
    check_name(file)?;
    let src = root.join(file);
    if !src.exists() {
        return Ok(None);
    }
    let now = chrono::Local::now();
    let today = now.format("%Y-%m-%d").to_string();
    let dir = backup_dir(root, file);
    let existing = list_backups(root, file)?;
    if !force && existing.iter().any(|b| b.file.starts_with(&format!("{} {}", stem(file), today))) {
        return Ok(None);
    }
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let name = format!("{} {}.xlsx", stem(file), now.format("%Y-%m-%d %H%M%S"));
    std::fs::copy(&src, dir.join(&name)).map_err(|e| e.to_string())?;
    let all = list_backups(root, file)?;
    for old in all.iter().skip(keep.max(1)) {
        let _ = std::fs::remove_file(dir.join(&old.file));
    }
    Ok(Some(name))
}

pub fn restore(root: &Path, file: &str, backup_file: &str) -> Result<(), String> {
    check_name(file)?;
    check_name(backup_file)?;
    let src = backup_dir(root, file).join(backup_file);
    if !src.exists() {
        return Err("That backup no longer exists.".into());
    }
    backup(root, file, usize::MAX, true)?;
    let dst = root.join(file);
    std::fs::copy(&src, &dst).map_err(|e| friendly(e, &dst))?;
    Ok(())
}

/// Removing a team moves its file into Backups instead of deleting it.
pub fn retire(root: &Path, file: &str) -> Result<(), String> {
    check_name(file)?;
    let src = root.join(file);
    if !src.exists() {
        return Ok(());
    }
    let dir = backup_dir(root, file);
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let name = format!("{} {} removed.xlsx", stem(file), chrono::Local::now().format("%Y-%m-%d %H%M%S"));
    std::fs::rename(&src, dir.join(name)).map_err(|e| friendly(e, &src))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn book() -> Book {
        let v = json!({
            "Series": [["ID", "Date", "Type"], ["s1", "2026-12-10", "Scrim"], ["s2", "2026-12-11", "Match"]],
            "Maps": [["ID", "Order", "Us meters"], ["g1", 1, 53.5], ["g2", 2, null]],
            "Empty": [["ID"]]
        });
        v.as_object().unwrap().clone()
    }

    #[test]
    fn round_trip_keeps_values_and_sheet_order() {
        let dir = tempfile::tempdir().unwrap();
        save(dir.path(), "Team A.xlsx", &book(), 5).unwrap();
        let back = load(dir.path(), "Team A.xlsx").unwrap();
        let names: Vec<_> = back.keys().cloned().collect();
        assert_eq!(names, vec!["Series", "Maps", "Empty"]);
        assert_eq!(back["Series"][1][1], json!("2026-12-10"));
        assert_eq!(back["Maps"][1][2].as_f64(), Some(53.5));
        assert!(back["Maps"][2][2].is_null());
        let profiles = list_profiles(dir.path()).unwrap();
        assert_eq!(profiles.len(), 1);
        assert_eq!(profiles[0].name, "Team A");
    }

    #[test]
    fn daily_backup_once_then_forced() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(save(dir.path(), "T.xlsx", &book(), 5).unwrap(), None);
        assert!(save(dir.path(), "T.xlsx", &book(), 5).unwrap().is_some());
        assert_eq!(save(dir.path(), "T.xlsx", &book(), 5).unwrap(), None);
        std::thread::sleep(std::time::Duration::from_millis(1100));
        assert!(backup(dir.path(), "T.xlsx", 5, true).unwrap().is_some());
        assert_eq!(list_backups(dir.path(), "T.xlsx").unwrap().len(), 2);
        std::thread::sleep(std::time::Duration::from_millis(1100));
        backup(dir.path(), "T.xlsx", 1, true).unwrap();
        assert_eq!(list_backups(dir.path(), "T.xlsx").unwrap().len(), 1);
    }

    #[test]
    fn rejects_paths() {
        let dir = tempfile::tempdir().unwrap();
        assert!(load(dir.path(), "../x.xlsx").is_err());
        assert!(load(dir.path(), "a/b.xlsx").is_err());
        assert!(load(dir.path(), "notes.txt").is_err());
    }
}
