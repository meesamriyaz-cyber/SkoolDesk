param(
  [Parameter(Mandatory = $true)]
  [string]$FilePath
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $FilePath)) {
  throw "File to sign not found: $FilePath"
}

# Skip internal helper DLLs (e.g., NSIS plugin DLLs) to keep signing fast and avoid cloud HSM quota spikes.
if ($FilePath -match '\.dll$') {
  Write-Host "[sign-windows] Skipping internal DLL: $FilePath"
  exit 0
}

$certPath = $env:WINDOWS_CERT_PATH
$certPassword = $env:WINDOWS_CERTIFICATE_PASSWORD

if ([string]::IsNullOrWhiteSpace($certPath) -or [string]::IsNullOrWhiteSpace($certPassword)) {
  Write-Host "[sign-windows] No certificate env vars set — skipping: $FilePath"
  exit 0
}

$signtool = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin" -Recurse -Filter "signtool.exe" -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -like "*\x64\signtool.exe" } |
  Sort-Object FullName -Descending |
  Select-Object -First 1

if (-not $signtool) {
  throw "[sign-windows] signtool.exe (x64) was not found in Windows Kits."
}

Write-Host "[sign-windows] Signing: $FilePath"
& $signtool.FullName sign `
  /fd sha256 `
  /tr "http://timestamp.digicert.com" `
  /td sha256 `
  /d "SkoolDesk" `
  /du "https://apps.cuttingedge-enterprises.in" `
  /f $certPath `
  /p $certPassword `
  "$FilePath"

if ($LASTEXITCODE -ne 0) {
  throw "[sign-windows] signtool exited with code $LASTEXITCODE for $FilePath"
}
