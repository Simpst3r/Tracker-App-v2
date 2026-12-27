# Team Tracker

Overwatch team stats for coaches and analysts. Windows desktop app (Tauri + React).

## Install

No build tools needed. GitHub builds the installer:

- **Latest build:** open the [Actions tab](../../actions), pick the newest green "Build Windows installer" run, and download `Team-Tracker-installer` at the bottom. Unzip and run the `.exe`.
- **Releases:** pushing a tag like `v0.1.0` publishes the installer on the [Releases page](../../releases).

## Where data lives

- Each team is one Excel file in `Documents\Team Tracker\` (open it in Excel any time; close it before entering data in the app).
- Dated backups go to `Documents\Team Tracker\Backups\<team>\`: one before the first save of each day, plus any you make in Settings → Data & backups. Removing a team moves its file there too.
- App settings (maps, heroes, art, colors, patches) live in the app's config folder and apply to every team.

## Sheets in a team file

`Team` (name, league and their short versions), `Players`, `Series`, `Maps` (one row per map played, with score columns), `Heroes` (one row per player slot per map, up to 3 heroes), `Reviews`, `Notes`, `Partners`, `Partner players`, `Comps`.

## Develop

```
npm install
npm run dev        # browser preview (data kept in localStorage)
npm test           # scoring rules, sample data, spreadsheet round trip
npx tauri dev      # desktop app (needs Rust)
```
