#Requires -Version 7.0
<#
.SYNOPSIS
  One-shot GRUDGE production wiring: Railway api-server, GitHub secrets, MCP env.

.DESCRIPTION
  Run from repo root after refreshing credentials:
    railway login
    gh auth login

  Optional env file (not committed): scripts/go-live.env
    RAILWAY_TOKEN=
    RAILWAY_DATABASE_URL=
    RAILWAY_API_PUBLIC_URL=https://<svc>.up.railway.app
    PUTER_AUTH_TOKEN=
    VITE_AI_BASE=https://grudge-worker.grudge.workers.dev
    VITE_ASSET_BASE=https://assets.grudge-studio.com
    VITE_OBJECTSTORE_BASE=https://objectstore.grudge-studio.com
#>
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$EnvFile = Join-Path $PSScriptRoot "go-live.env"
$McpConfig = "C:\Users\david\Desktop\ObjectStore\mcp\config.json"
$McpEnvFile = "C:\Users\david\Desktop\ObjectStore\mcp\.env"

function Import-GoLiveEnv {
  if (-not (Test-Path $EnvFile)) { return }
  Get-Content $EnvFile | ForEach-Object {
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$') {
      Set-Item -Path "env:$($matches[1])" -Value $matches[2].Trim('"')
    }
  }
}

function Resolve-GhExe {
  $candidates = @(
    "${env:ProgramFiles}\GitHub CLI\gh.exe",
    (Get-ChildItem -Path "$env:TEMP\gh-cli" -Recurse -Filter "gh.exe" -ErrorAction SilentlyContinue | Select-Object -First 1)?.FullName
  ) | Where-Object { $_ -and (Test-Path $_) }
  if ($candidates.Count -gt 0) { return $candidates[0] }

  if (Get-Command gh -ErrorAction SilentlyContinue) {
    $cmd = Get-Command gh
    # npm ships a broken unrelated `gh` package — never use it.
    if ($cmd.Source -notmatch "npm[\\/]node_modules[\\/]gh[\\/]" -and $cmd.Source -notmatch "Roaming[\\/]npm[\\/]gh") {
      return $cmd.Source
    }
  }
  throw "GitHub CLI (gh) not found — install from https://cli.github.com/ (not npm install -g gh)"
}

function Require-Cmd($name) {
  if ($name -eq "gh") { return }
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    throw "Missing required command: $name"
  }
}

function Set-GhSecret($key, $value, $ghExe) {
  if ([string]::IsNullOrWhiteSpace($value)) {
    Write-Host "  skip $key (empty)"
    return
  }
  Write-Host "  set secret $key"
  $value | & $ghExe secret set $key --repo MolochDaGod/grudge-character-animator
}

Import-GoLiveEnv
Set-Location $RepoRoot

Write-Host "`n== 1) Railway api-server =="
Require-Cmd railway
if (-not $env:RAILWAY_TOKEN) {
  Write-Host "RAILWAY_TOKEN unset — opening browser login..."
  railway login
}

Write-Host "Deploying api-server (slim Docker bundle)..."
$DeployScript = Join-Path $RepoRoot "artifacts/api-server/scripts/railway-deploy.ps1"
if (-not (Test-Path $DeployScript)) { throw "Missing $DeployScript" }
& $DeployScript

$GatewayBase = "https://api.grudge-studio.com"
$RailwayBase = $env:RAILWAY_API_PUBLIC_URL
if (-not $RailwayBase) {
  $domain = (railway domain --json 2>$null | ConvertFrom-Json | Select-Object -First 1).domain
  if ($domain) { $RailwayBase = "https://$domain" }
}
# Client + MCP should use the public gateway when it is healthy.
$ApiBase = $GatewayBase
foreach ($probe in @($GatewayBase, $RailwayBase)) {
  if (-not $probe) { continue }
  try {
    $health = Invoke-RestMethod -Uri "$probe/api/healthz" -TimeoutSec 20
    Write-Host "healthz ($probe): $($health | ConvertTo-Json -Compress)"
    $ApiBase = $probe
    break
  } catch {
    Write-Warning "healthz probe failed for ${probe}: $_"
  }
}
Write-Host "API base for secrets/MCP: $ApiBase"

if ($env:RAILWAY_DATABASE_URL) {
  Write-Host "Pushing Drizzle schema..."
  $prev = $env:DATABASE_URL
  $env:DATABASE_URL = $env:RAILWAY_DATABASE_URL
  pnpm --filter @workspace/db run push
  $env:DATABASE_URL = $prev
}

Write-Host "`n== 2) GitHub Actions secrets =="
try {
  $ghExe = Resolve-GhExe
  & $ghExe auth status 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) { & $ghExe auth login }
  if ($env:RAILWAY_TOKEN) {
    Set-GhSecret "RAILWAY_TOKEN" $env:RAILWAY_TOKEN $ghExe
  } else {
    Write-Host "  skip RAILWAY_TOKEN (create at https://railway.com/account/tokens and add to scripts/go-live.env)"
  }
  $cfToken = $env:CLOUDFLARE_API_TOKEN
  if (-not $cfToken -and (Test-Path "C:\Users\david\Desktop\wow-grudge-studio\.env")) {
    $cfToken = (Get-Content "C:\Users\david\Desktop\wow-grudge-studio\.env" | Where-Object { $_ -match '^CLOUDFLARE_API_TOKEN=' }) -replace '^CLOUDFLARE_API_TOKEN=',''
  }
  if ($cfToken) { Set-GhSecret "CLOUDFLARE_API_TOKEN" $cfToken $ghExe }
  if ($env:RAILWAY_DATABASE_URL) { Set-GhSecret "RAILWAY_DATABASE_URL" $env:RAILWAY_DATABASE_URL $ghExe }
  if ($ApiBase) { Set-GhSecret "VITE_API_BASE" $ApiBase $ghExe }
  $AiBase = $env:VITE_AI_BASE
  if (-not $AiBase) { $AiBase = "https://grudge-worker.grudge.workers.dev" }
  Set-GhSecret "VITE_AI_BASE" $AiBase $ghExe
  Set-GhSecret "VITE_AI_WORKER_BASE" $AiBase $ghExe
  Set-GhSecret "VITE_ASSET_BASE" ($env:VITE_ASSET_BASE ?? "https://assets.grudge-studio.com") $ghExe
  Set-GhSecret "VITE_OBJECTSTORE_BASE" ($env:VITE_OBJECTSTORE_BASE ?? "https://objectstore.grudge-studio.com") $ghExe
} catch {
  Write-Warning $_.Exception.Message
}

Write-Host "`n== 3) MCP ObjectStore env =="
$apiForMcp = $ApiBase ?? "https://api.grudge-studio.com"
$puterToken = $env:PUTER_AUTH_TOKEN ?? $env:GRUDGE_PUTER_TOKEN
if (-not $puterToken) {
  Write-Warning "PUTER_AUTH_TOKEN unset — get_player_save will stay read-blocked until set."
}

@"
GRUDGE_API_BASE=$apiForMcp
GRUDGE_PUTER_TOKEN=$puterToken
"@ | Set-Content -Path $McpEnvFile -Encoding utf8NoBOM
Write-Host "Wrote $McpEnvFile"

if (Test-Path $McpConfig) {
  $cfg = Get-Content $McpConfig -Raw | ConvertFrom-Json
  if (-not $cfg.mcpServers.objectstore.env) {
    $cfg.mcpServers.objectstore | Add-Member -NotePropertyName env -NotePropertyValue ([ordered]@{}) -Force
  }
  $cfg.mcpServers.objectstore.env.GRUDGE_API_BASE = $apiForMcp
  if ($puterToken) { $cfg.mcpServers.objectstore.env.GRUDGE_PUTER_TOKEN = $puterToken }
  $cfg | ConvertTo-Json -Depth 10 | Set-Content $McpConfig -Encoding utf8NoBOM
  Write-Host "Updated $McpConfig"
}

Write-Host "`nDone. Rebuild grudge-game (push main or workflow_dispatch) to pick up VITE_* secrets."