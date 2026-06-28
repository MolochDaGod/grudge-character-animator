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
  if (Get-Command gh -ErrorAction SilentlyContinue) {
    $cmd = Get-Command gh
    if ($cmd.Source -notmatch "npm\\node_modules\\gh\\") { return $cmd.Source }
  }
  $cached = Get-ChildItem -Path "$env:TEMP\gh-cli" -Recurse -Filter "gh.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cached) { return $cached.FullName }
  throw "GitHub CLI (gh) not found — install from https://cli.github.com/"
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

Write-Host "Deploying api-server..."
railway up --detach

$ApiBase = $env:RAILWAY_API_PUBLIC_URL
if (-not $ApiBase) {
  $ApiBase = (railway domain --json 2>$null | ConvertFrom-Json | Select-Object -First 1).domain
  if ($ApiBase) { $ApiBase = "https://$ApiBase" }
}
if ($ApiBase) {
  Write-Host "API base: $ApiBase"
  try {
    $health = Invoke-RestMethod -Uri "$ApiBase/api/healthz" -TimeoutSec 20
    Write-Host "healthz: $($health | ConvertTo-Json -Compress)"
  } catch {
    Write-Warning "healthz probe failed: $_"
  }
}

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
  $railwayToken = $env:RAILWAY_TOKEN
  if (-not $railwayToken) {
    $railwayToken = (railway tokens create --json 2>$null | ConvertFrom-Json).token
  }
  if ($railwayToken) { Set-GhSecret "RAILWAY_TOKEN" $railwayToken $ghExe }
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