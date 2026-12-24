# Run on the NEW computer after cloning the repo and unzipping the setup zip. See SETUP.md.
# Windows PowerShell 5.1 compatible.
param(
    [Parameter(Mandatory = $true)][string]$ProjectPath,  # the cloned repo, e.g. C:\Projects\RiftboundDeckBuilder
    [switch]$Force                                       # overwrite an existing .env
)

$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$ProjectPath = (Resolve-Path $ProjectPath).Path.TrimEnd('\')
if (-not (Test-Path (Join-Path $ProjectPath 'brain'))) { throw "$ProjectPath has no brain\ folder. Pass the cloned repo's folder." }
Write-Host "Project: $ProjectPath"
$problems = @()

# 1. Tool checks.
function Get-Major([string]$text) { if ($text -match '(\d+)') { [int]$Matches[1] } else { 0 } }
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { $problems += 'Git is not installed.' }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { $problems += 'Node.js is not installed (need 22.18+, 24 LTS recommended).' }
else {
    $parts = (node -v).TrimStart('v').Split('.')
    if ([int]$parts[0] -lt 22 -or ([int]$parts[0] -eq 22 -and [int]$parts[1] -lt 18)) { $problems += "Node $(node -v) is too old (need 22.18+)." }
    else { Write-Host "Node $(node -v) OK" }
}
if (-not (Get-Command java -ErrorAction SilentlyContinue)) { $problems += 'Java is not installed (need JDK 21 for the Firestore emulator / rules tests).' }
else {
    $jv = (cmd /c 'java -version 2>&1' | Select-Object -First 1)
    if ((Get-Major ($jv -replace '^[^"]*"', '')) -lt 21) { $problems += "java on PATH is too old: $jv (put JDK 21's bin first on PATH)." }
    else { Write-Host "Java OK: $jv" }
}
if (-not (Get-Command firebase -ErrorAction SilentlyContinue)) { $problems += 'Firebase CLI is not installed (npm install -g firebase-tools, then firebase login).' }
else { Write-Host "Firebase CLI $(firebase --version) OK" }

# 2. Git-ignored project folders.
foreach ($pair in @(@('claude', '.claude'), @('obsidian', '.obsidian'))) {
    $src = Join-Path $here $pair[0]
    if (Test-Path $src) {
        robocopy $src (Join-Path $ProjectPath $pair[1]) /E /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
        if ($LASTEXITCODE -ge 8) { throw "robocopy $($pair[1]) failed with exit code $LASTEXITCODE" }
        Write-Host "Restored $($pair[1])"
    }
}

# 3. .env
$envSrc = Join-Path $here 'env'
$envDst = Join-Path $ProjectPath '.env'
if (Test-Path $envSrc) {
    if ((Test-Path $envDst) -and -not $Force) { Write-Warning ".env already exists; kept it (use -Force to overwrite)." }
    else { Copy-Item $envSrc $envDst -Force; Write-Host 'Restored .env' }
}

# 4. Claude memory, keyed by the project's path on this computer.
$key = $ProjectPath -replace '[^a-zA-Z0-9]', '-'
$memSrc = Join-Path $here 'claude-memory'
if (Test-Path $memSrc) {
    $memDst = Join-Path $env:USERPROFILE ".claude\projects\$key\memory"
    New-Item -ItemType Directory -Force $memDst | Out-Null
    Copy-Item (Join-Path $memSrc '*') $memDst -Recurse -Force
    Write-Host "Memory restored to $memDst"
}

# 5. Scheduled task prompts: point them at this computer's project path. Claude recreates the schedules.
$taskSrc = Join-Path $here 'scheduled-tasks'
if (Test-Path (Join-Path $taskSrc 'SCHEDULES.md')) {
    $oldPath = ((Get-Content (Join-Path $taskSrc 'SCHEDULES.md') | Where-Object { $_ -like 'Old project path:*' }) -replace '^Old project path: `(.*)`$', '$1')
    foreach ($skill in Get-ChildItem $taskSrc -Recurse -Filter 'SKILL.md') {
        if ($oldPath) { (Get-Content $skill.FullName -Raw).Replace($oldPath, $ProjectPath) | Set-Content $skill.FullName -Encoding UTF8 -NoNewline }
    }
    Write-Host "Scheduled task prompts updated to $ProjectPath. Ask Claude to recreate them (see SETUP.md)."
}

# 6. Dependencies.
if (Get-Command npm -ErrorAction SilentlyContinue) {
    foreach ($dir in 'web', 'services') {
        $p = Join-Path $ProjectPath $dir
        if (Test-Path (Join-Path $p 'package-lock.json')) {
            Write-Host "npm ci in $dir ..."
            Push-Location $p
            try { npm ci } finally { Pop-Location }
            if ($LASTEXITCODE -ne 0) { $problems += "npm ci failed in $dir." }
        }
    }
}

Write-Host ""
if ($problems.Count -gt 0) {
    Write-Warning "Fix these, then run restore.ps1 again:"
    $problems | ForEach-Object { Write-Host "  - $_" }
} else {
    Write-Host "All set. Open $ProjectPath in the Claude desktop app (Code tab)."
}
