# SkoolDesk Desktop (Tauri v2)

Builds a lightweight Windows desktop app (`.msi` and `.exe` NSIS installers) wrapping the existing React web app and connecting directly to the live Render backend (`https://campuscare-o3ws.onrender.com`).

## Prerequisites (for local Windows builds)

1. Node.js 20+
2. Rust (`rustup`, stable MSVC toolchain)
3. Visual Studio C++ Build Tools (Desktop development with C++)
4. Microsoft Edge WebView2 (pre-installed on Windows 10/11)

## Build Locally on Windows

```powershell
npm ci
npx @tauri-apps/cli@2 build
```

Installers are written to:
- `src-tauri/target/release/bundle/msi/*.msi`
- `src-tauri/target/release/bundle/nsis/*.exe`

To override the backend URL for a build:

```powershell
$env:VITE_API_BASE_URL = "https://campuscare-o3ws.onrender.com"
npx @tauri-apps/cli@2 build
```

## Build on GitHub Actions (recommended, no local Rust needed)

Push these files to GitHub, open the **Actions** tab, select **Build Windows Desktop (Tauri)**, and click **Run workflow**. Download the `skooldesk-windows-installers` artifact containing both `.msi` and `.exe` files (ready to upload to `https://apps.cuttingedge-enterprises.in`).

## Backend CORS

`server.js` allows the Tauri v2 origins (`http://tauri.localhost`, `https://tauri.localhost`, `tauri://localhost`) automatically alongside `https://schools.cuttingedge-enterprises.in`. Redeploy the Render backend after pulling `server.js`.
