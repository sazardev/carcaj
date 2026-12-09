# Installs the latest Carcaj release on Windows.
# Usage: irm https://carcaj.sazardev.stream/install.ps1 | iex
$ErrorActionPreference = "Stop"

$repo = if ($env:CARCAJ_REPO) { $env:CARCAJ_REPO } else { "sazardev/carcaj" }
$release = Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest"
$asset = $release.assets | Where-Object { $_.name -like "*x64-setup.exe" } | Select-Object -First 1

if (-not $asset) {
    throw "No Windows installer found in the latest release of $repo"
}
if ($env:CARCAJ_DRY_RUN -eq "1") {
    Write-Output $asset.browser_download_url
    return
}

$file = Join-Path $env:TEMP $asset.name
Write-Host "Downloading $($asset.name)..."
Invoke-WebRequest $asset.browser_download_url -OutFile $file

# Tauri needs the WebView2 runtime; the installer bundles a bootstrapper, but
# install it first when it is missing and winget is available.
$webview = Get-ItemProperty "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" -ErrorAction SilentlyContinue
if (-not $webview -and (Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Host "Installing the WebView2 runtime..."
    winget install --id Microsoft.EdgeWebView2Runtime -e --silent --accept-package-agreements --accept-source-agreements
}

Write-Host "Installing (the installer may ask for permission)..."
Start-Process -FilePath $file -Wait
Write-Host "Carcaj installed."
