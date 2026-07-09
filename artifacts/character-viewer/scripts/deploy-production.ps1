# Build + deploy character-viewer to Cloudflare Pages (character.grudge-studio.com)
$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
Set-Location $Root

Write-Host "==> Building character-viewer (production env)..."
pnpm --filter @workspace/character-viewer run build:production
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> Smoke UI assets (local dist)..."
node artifacts/character-viewer/scripts/smoke-ui-assets.mjs --local
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "==> Deploying to Cloudflare Pages (toon-rts-character-viewer)..."
Set-Location (Join-Path $Root "artifacts\character-viewer")
wrangler pages deploy dist/public --project-name toon-rts-character-viewer --commit-dirty=true
exit $LASTEXITCODE