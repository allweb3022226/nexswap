$ErrorActionPreference = "Continue"

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[ERROR] Please right-click and Run as Administrator!" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

$nssmDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $nssmDir
$nssmExe = Join-Path $nssmDir "nssm.exe"

if (-not (Test-Path $nssmExe)) {
    Write-Host "[ERROR] nssm.exe not found in: $nssmDir" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

$backendDir = Join-Path $rootDir "uchange-backend"
$agccDir = Join-Path $rootDir "AGCC-market-news"
$caddyDir = Join-Path $rootDir "caddy"
$logDir = Join-Path $rootDir "logs"

if (-not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$nodeExe = if ($nodeCmd) { $nodeCmd.Source } elseif (Test-Path "C:\Program Files\nodejs\node.exe") { "C:\Program Files\nodejs\node.exe" } else { $null }

if (-not $nodeExe) {
    Write-Host "[ERROR] node.exe not found. Please install Node.js." -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "============================================"
Write-Host "Root   : $rootDir"
Write-Host "Backend: $backendDir"
Write-Host "Node   : $nodeExe"
Write-Host "Logs   : $logDir"
Write-Host "============================================"

Write-Host "[1/3] Installing NexswapBackend..."
& $nssmExe stop NexswapBackend 2>$null | Out-Null
& $nssmExe remove NexswapBackend confirm 2>$null | Out-Null

& $nssmExe install NexswapBackend $nodeExe "bin/www"
& $nssmExe set NexswapBackend AppDirectory $backendDir
& $nssmExe set NexswapBackend DisplayName "Nexswap Backend (Node.js)"
& $nssmExe set NexswapBackend Description "Nexswap Express API & Sync Tasks"
& $nssmExe set NexswapBackend Start SERVICE_AUTO_START
& $nssmExe set NexswapBackend AppStdout (Join-Path $logDir "backend-out.log")
& $nssmExe set NexswapBackend AppStderr (Join-Path $logDir "backend-err.log")
& $nssmExe set NexswapBackend AppRotateFiles 1
& $nssmExe set NexswapBackend AppRotateBytes 5242880
& $nssmExe start NexswapBackend

if (Test-Path (Join-Path $agccDir "bin\www")) {
    Write-Host "[2/3] Installing AgccBackend..."
    & $nssmExe stop AgccBackend 2>$null | Out-Null
    & $nssmExe remove AgccBackend confirm 2>$null | Out-Null

    & $nssmExe install AgccBackend $nodeExe "bin/www"
    & $nssmExe set AgccBackend AppDirectory $agccDir
    & $nssmExe set AgccBackend DisplayName "AGCC Market News Backend (Node.js)"
    & $nssmExe set AgccBackend Description "AGCC Market News Express API & Sync Tasks"
    & $nssmExe set AgccBackend Start SERVICE_AUTO_START
    & $nssmExe set AgccBackend AppStdout (Join-Path $logDir "agcc-out.log")
    & $nssmExe set AgccBackend AppStderr (Join-Path $logDir "agcc-err.log")
    & $nssmExe set AgccBackend AppRotateFiles 1
    & $nssmExe set AgccBackend AppRotateBytes 5242880
    & $nssmExe start AgccBackend
} else {
    Write-Host "[2/3] AGCC-market-news not found in $agccDir, skipped." -ForegroundColor Yellow
}

$caddyExe = Join-Path $caddyDir "caddy.exe"
if (Test-Path $caddyExe) {
    Write-Host "[3/3] Installing NexswapCaddy..."
    & $nssmExe stop NexswapCaddy 2>$null | Out-Null
    & $nssmExe remove NexswapCaddy confirm 2>$null | Out-Null

    & $nssmExe install NexswapCaddy $caddyExe "run --config Caddyfile"
    & $nssmExe set NexswapCaddy AppDirectory $caddyDir
    & $nssmExe set NexswapCaddy DisplayName "Nexswap Caddy Proxy"
    & $nssmExe set NexswapCaddy Description "Nexswap Reverse Proxy & Static Frontend Server"
    & $nssmExe set NexswapCaddy Start SERVICE_AUTO_START
    & $nssmExe set NexswapCaddy AppStdout (Join-Path $logDir "caddy-out.log")
    & $nssmExe set NexswapCaddy AppStderr (Join-Path $logDir "caddy-err.log")
    & $nssmExe set NexswapCaddy AppRotateFiles 1
    & $nssmExe set NexswapCaddy AppRotateBytes 5242880
    & $nssmExe start NexswapCaddy
} else {
    Write-Host "[3/3] caddy.exe not found in $caddyDir, skipped." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Service status:"
sc.exe query NexswapBackend | findstr "STATE"
if (Test-Path (Join-Path $agccDir "bin\www")) {
    sc.exe query AgccBackend | findstr "STATE"
}
if (Test-Path $caddyExe) {
    sc.exe query NexswapCaddy | findstr "STATE"
}
Write-Host ""
Write-Host "Done! If STATE is not RUNNING, check $logDir\backend-err.log, agcc-err.log and caddy-err.log."
Read-Host "Press Enter to close"
