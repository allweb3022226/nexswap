$ErrorActionPreference = "Stop"

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "[ERROR] Please right-click and Run as Administrator!" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit 1
}

$nssmDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $nssmDir
$nssmExe = Join-Path $nssmDir "nssm.exe"
$backendDir = Join-Path $rootDir "uchange-backend"
$frontendDir = Join-Path $rootDir "uchange-frontend"
$adminDir = Join-Path $rootDir "uchange-admin"

try {
    Write-Host "============================================"
    Write-Host "[1/5] Pulling latest code from Git..."
    Set-Location $rootDir
    git pull
    if ($LASTEXITCODE -ne 0) { throw "git pull failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "[2/5] Updating backend (uchange-backend) dependencies..."
    Set-Location $backendDir
    npm install --omit=dev
    if ($LASTEXITCODE -ne 0) { throw "backend npm install failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "[3/5] Installing & building user frontend (uchange-frontend)..."
    Set-Location $frontendDir
    npm install
    if ($LASTEXITCODE -ne 0) { throw "uchange-frontend npm install failed (exit code $LASTEXITCODE)" }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "uchange-frontend npm run build failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "[4/5] Installing & building admin frontend (uchange-admin)..."
    Set-Location $adminDir
    npm install
    if ($LASTEXITCODE -ne 0) { throw "uchange-admin npm install failed (exit code $LASTEXITCODE)" }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "uchange-admin npm run build failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "[5/5] Restarting NexswapBackend..."
    Set-Location $rootDir
    if (Test-Path $nssmExe) {
        & $nssmExe restart NexswapBackend
    } else {
        Restart-Service NexswapBackend
    }
    if ($LASTEXITCODE -ne 0) { throw "service restart failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "Service status:"
    sc.exe query NexswapBackend | findstr "STATE"
    sc.exe query NexswapCaddy | findstr "STATE"
    Write-Host ""
    Write-Host "[OK] Update and restart completed!" -ForegroundColor Green
} catch {
    Write-Host ""
    Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
}

Read-Host "Press Enter to close"
