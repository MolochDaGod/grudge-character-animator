# One-shot local deploy for grudge-game → Cloudflare Pages (mirrors deploy-grudge-game.yml)
$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

$LogFile = Join-Path $RepoRoot "artifacts\grudge-game\deploy-last-run.log"
"=== deploy-grudge-game-local $(Get-Date -Format o) ===" | Set-Content $LogFile

function Log($msg) {
  $msg | Tee-Object -FilePath $LogFile -Append
}

function Invoke-LoggedProcess {
  param([string]$Exe, [string[]]$Args)
  $proc = Start-Process -FilePath $Exe -ArgumentList $Args -NoNewWindow -Wait -PassThru
  return $proc.ExitCode
}

# --- 1. Build ---
Log "Step 1: build:production"
$buildExit = Invoke-LoggedProcess "cmd.exe" @("/c", "pnpm", "--filter", "@workspace/grudge-game", "run", "build:production")
Log "Build exit code: $buildExit"
if ($buildExit -ne 0) {
  Log "build:production failed; retrying with BASE_PATH=/game/"
  $env:PORT = "3000"
  $env:BASE_PATH = "/game/"
  $buildExit = Invoke-LoggedProcess "cmd.exe" @("/c", "pnpm", "--filter", "@workspace/grudge-game", "build")
  Log "Fallback build exit code: $buildExit"
  if ($buildExit -ne 0) { exit $buildExit }
}

# --- 2. Lay out /game/ static paths ---
$public = Join-Path $RepoRoot "artifacts\grudge-game\dist\public"
Set-Location $public
$gameDir = Join-Path $public "game"
if (-not (Test-Path $gameDir)) { New-Item -ItemType Directory -Path $gameDir | Out-Null }
$items = @(
  "assets", "skill-icons", "favicon-16.png", "favicon-32.png", "favicon.ico",
  "apple-touch-icon.png", "logo-512.png", "mastery.html", "robots.txt", "opengraph.jpg"
)
foreach ($item in $items) {
  if (Test-Path $item) {
    $dest = Join-Path $gameDir $item
    if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
    Move-Item -Path $item -Destination $gameDir -Force
    Log "Moved $item -> game/$item"
  }
}

# --- 3. Verify grudge-launch in bundle ---
Set-Location $RepoRoot
$matches = Get-ChildItem -Path "artifacts\grudge-game\dist\public" -Recurse -Filter "*.js" -ErrorAction SilentlyContinue |
  Select-String -Pattern "grudge-launch" -SimpleMatch -ErrorAction SilentlyContinue
if ($matches) {
  Log "grudge-launch: FOUND in $($matches.Count) file(s)"
  $matches | ForEach-Object { Log "  $($_.Path)" }
} else {
  Log "grudge-launch: NOT FOUND in dist JS"
}

# --- 4. Deploy ---
Log "Step 4: wrangler pages deploy"
Set-Location $RepoRoot
$stdoutLog = Join-Path $RepoRoot "artifacts\grudge-game\deploy-stdout.log"
$stderrLog = Join-Path $RepoRoot "artifacts\grudge-game\deploy-stderr.log"
$wrangler = (Get-Command wrangler.cmd -ErrorAction SilentlyContinue)?.Source ?? "wrangler"
$deploy = Start-Process -FilePath $wrangler -ArgumentList @(
  "pages", "deploy", "artifacts/grudge-game/dist/public",
  "--project-name", "grudge-game", "--commit-dirty=true"
) -NoNewWindow -Wait -PassThru -RedirectStandardOutput $stdoutLog -RedirectStandardError $stderrLog
Log "Deploy exit code: $($deploy.ExitCode)"
Get-Content $stdoutLog -ErrorAction SilentlyContinue | ForEach-Object { Log $_ }
Get-Content $stderrLog -ErrorAction SilentlyContinue | ForEach-Object { Log $_ }

exit $deploy.ExitCode