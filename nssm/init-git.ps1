$ErrorActionPreference = "Stop"

$nssmDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $nssmDir
$repoUrl = "https://github.com/allweb3022226/nexswap.git"

try {
    Set-Location $rootDir
    Write-Host "============================================"
    Write-Host "Root: $rootDir"
    Write-Host "Repo: $repoUrl"
    Write-Host "============================================"

    $envFile = Join-Path $rootDir "uchange-backend\.env"
    if (Test-Path $envFile) {
        Copy-Item $envFile "$envFile.bak" -Force
        Write-Host "[Backup] Saved uchange-backend\.env.bak"
    }

    if (-not (Test-Path (Join-Path $rootDir ".git"))) {
        git init
        if ($LASTEXITCODE -ne 0) { throw "git init failed (exit code $LASTEXITCODE)" }
    }

    $hasOrigin = $false
    try {
        $null = git remote get-url origin 2>$null
        if ($LASTEXITCODE -eq 0) { $hasOrigin = $true }
    } catch {}

    if ($hasOrigin) {
        git remote set-url origin $repoUrl
    } else {
        git remote add origin $repoUrl
    }
    if ($LASTEXITCODE -ne 0) { throw "git remote config failed (exit code $LASTEXITCODE)" }

    Write-Host "[1/3] Fetching origin..."
    git fetch origin
    if ($LASTEXITCODE -ne 0) { throw "git fetch failed (exit code $LASTEXITCODE)" }

    Write-Host "[2/3] Syncing to origin/main..."
    git reset --hard origin/main
    if ($LASTEXITCODE -ne 0) { throw "git reset failed (exit code $LASTEXITCODE)" }

    Write-Host "[3/3] Setting up main branch tracking..."
    git branch -M main
    git branch --set-upstream-to=origin/main main
    if ($LASTEXITCODE -ne 0) { throw "git branch tracking failed (exit code $LASTEXITCODE)" }

    Write-Host ""
    Write-Host "[OK] Git repository bound and synced!" -ForegroundColor Green
} catch {
    Write-Host ""
    Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
}

Read-Host "Press Enter to close"
