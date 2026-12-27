# Packs only what git does NOT carry, so a new computer can clone the repo and add this. See SKILL.md.
# Windows PowerShell 5.1 compatible.
param(
    [string]$OutDir,
    # Markdown lines describing each scheduled task's schedule (filled in by Claude from list_scheduled_tasks).
    [string]$ScheduleNotes
)

$ErrorActionPreference = 'Stop'
$project = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path.TrimEnd('\')
$name = Split-Path $project -Leaf
if (-not $OutDir) { $OutDir = Split-Path $project -Parent }
$OutDir = (Resolve-Path $OutDir).Path
$stamp = Get-Date -Format 'yyyy-MM-dd_HHmm'
$zip = Join-Path $OutDir "$name-setup-$stamp.zip"
$stage = Join-Path $env:TEMP "$name-setup-$stamp"
New-Item -ItemType Directory -Force $stage | Out-Null

Write-Host "Project: $project"

# 1. Warn about work that git will not carry to the new computer.
$warnings = @()
$changes = git -C $project status --porcelain
if ($changes) { $warnings += "Uncommitted changes in the project ($(@($changes).Count) file(s)). Commit and push them, or they stay here." }
$unpushed = git -C $project log --branches --not --remotes --oneline
if ($unpushed) { $warnings += "$(@($unpushed).Count) commit(s) not pushed to GitHub (git log --branches --not --remotes). Push the branches you need." }
$wtLines = git -C $project worktree list --porcelain | Where-Object { $_ -like 'worktree *' }
foreach ($line in $wtLines) {
    $wt = $line.Substring(9)
    if ((Resolve-Path $wt).Path.TrimEnd('\') -eq $project) { continue }
    if (git -C $wt status --porcelain) {
        $warnings += "Worktree $wt [$(git -C $wt rev-parse --abbrev-ref HEAD)] has uncommitted changes."
    }
}

# 2. .claude\ (git-ignored): agents, commands, skills, launch.json. Session worktrees stay behind,
#    and so do skills listed in skills-lock.json (npx skills install restores them) and symlinks.
$skip = @((Join-Path $project '.claude\worktrees'))
$lock = Join-Path $project 'skills-lock.json'
if (Test-Path $lock) {
    (Get-Content $lock -Raw | ConvertFrom-Json).skills.PSObject.Properties.Name |
        ForEach-Object { $skip += (Join-Path $project ".claude\skills\$_") }
}
robocopy (Join-Path $project '.claude') (Join-Path $stage 'claude') /E /XJ /XD $skip /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy .claude failed with exit code $LASTEXITCODE" }

# 3. .obsidian\ (git-ignored), minus the per-device window layout.
$obs = Join-Path $project '.obsidian'
if (Test-Path $obs) {
    robocopy $obs (Join-Path $stage 'obsidian') /E /XF 'workspace*.json' /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "robocopy .obsidian failed with exit code $LASTEXITCODE" }
}

# 4. .env (secrets).
$envFile = Join-Path $project '.env'
if (Test-Path $envFile) { Copy-Item $envFile (Join-Path $stage 'env') } else { $warnings += 'No .env found; the new computer will need one.' }

# 5. Claude's project memory.
$key = $project -replace '[^a-zA-Z0-9]', '-'
$memory = Join-Path $env:USERPROFILE ".claude\projects\$key\memory"
if (Test-Path $memory) {
    New-Item -ItemType Directory -Force (Join-Path $stage 'claude-memory') | Out-Null
    Copy-Item (Join-Path $memory '*') (Join-Path $stage 'claude-memory') -Recurse -Force
    Write-Host "Memory: $(@(Get-ChildItem $memory -File).Count) file(s)"
} else { $warnings += "No Claude memory found at $memory" }

# 6. Scheduled task prompts that mention this project. The schedule itself lives in the Claude app,
#    so it is written to SCHEDULES.md from -ScheduleNotes and recreated by Claude on the new computer.
$tasksRoot = Join-Path $env:USERPROFILE '.claude\scheduled-tasks'
$taskStage = Join-Path $stage 'scheduled-tasks'
if (Test-Path $tasksRoot) {
    foreach ($dir in Get-ChildItem $tasksRoot -Directory) {
        $skill = Join-Path $dir.FullName 'SKILL.md'
        if ((Test-Path $skill) -and (Select-String -Path $skill -SimpleMatch $project -Quiet)) {
            New-Item -ItemType Directory -Force (Join-Path $taskStage $dir.Name) | Out-Null
            Copy-Item $skill (Join-Path $taskStage $dir.Name)
            Write-Host "Scheduled task: $($dir.Name)"
        }
    }
}
if (Test-Path $taskStage) {
    $notes = if ($ScheduleNotes) { $ScheduleNotes } else { '(Schedules were not recorded. Check the Claude app on the old computer.)' }
    "# Scheduled tasks`n`nOld project path: ``$project```n`n$notes`n" | Set-Content (Join-Path $taskStage 'SCHEDULES.md') -Encoding UTF8
}

# 7. Setup guide and restore script.
Copy-Item (Join-Path $PSScriptRoot 'setup-readme.md') (Join-Path $stage 'SETUP.md')
Copy-Item (Join-Path $PSScriptRoot 'restore.ps1') (Join-Path $stage 'restore.ps1')

# 8. Zip with Windows' built-in bsdtar (-a picks zip from the extension).
$items = Get-ChildItem $stage | ForEach-Object { $_.Name }
& "$env:SystemRoot\System32\tar.exe" -a -c -f $zip -C $stage @items
if ($LASTEXITCODE -ne 0) { throw "tar failed with exit code $LASTEXITCODE" }
Remove-Item $stage -Recurse -Force

$sizeKb = [math]::Round((Get-Item $zip).Length / 1KB)
Write-Host ""
Write-Host "Done: $zip ($sizeKb KB)"
Write-Host "It contains .env (Riot API key). Keep it on your own devices."
if ($warnings.Count -gt 0) {
    Write-Host ""
    Write-Warning "Not carried over:"
    $warnings | ForEach-Object { Write-Host "  - $_" }
}
exit 0
