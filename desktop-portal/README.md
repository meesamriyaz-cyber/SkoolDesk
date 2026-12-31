# SkoolDesk Download Portal (`apps.cuttingedge-enterprises.in`)

This folder is a standalone static site with zero build step. Upload its contents together with the files from your GitHub Actions `skooldesk-windows-installers` artifact.

## Publish a Release

1. Download **`skooldesk-windows-installers.zip`** from **GitHub → Actions → Build Windows Desktop (Tauri) → Summary → Artifacts** and extract it.
2. Upload these files to the web root of `https://apps.cuttingedge-enterprises.in`:
   - `index.html` (from `desktop-portal/`)
   - `skooldesk-icon.png` (from `desktop-portal/`)
   - `latest.json` (use the newly generated one from the artifact zip — it has the exact version, file sizes, and SHA-256 hashes)
   - `SHA256SUMS.txt` (from the artifact zip)
   - The `.exe` (NSIS) installer (from the artifact zip)
   - The `.msi` installer (from the artifact zip)
3. Open `https://apps.cuttingedge-enterprises.in` and verify the `.exe` and `.msi` download links work.

## Optional: Remove Windows SmartScreen Warnings (Code Signing)

When you obtain an OV/EV code-signing `.pfx` certificate (or switch to Azure Trusted Signing), add these two repository secrets in **GitHub → Settings → Secrets and variables → Actions**:

- `WINDOWS_CERTIFICATE_BASE64`: base64-encoded `.pfx` file contents
- `WINDOWS_CERTIFICATE_PASSWORD`: password for the `.pfx` file

The workflow automatically signs both `.exe` and `.msi` installers before generating `latest.json` and `SHA256SUMS.txt`, and flips `signed` to `true` so the download page shows a verified badge.

## Optional: Tagged GitHub Releases

Push a version tag to build and attach installers directly to a GitHub Release:

```bash
git tag tauri-v1.0.0
git push origin tauri-v1.0.0
```
