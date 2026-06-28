# Build + deploy api-server to Railway via slim Docker bundle (avoids 250MB+ monorepo upload).
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "../../..")
$Dist = Join-Path $Root "artifacts/api-server/dist"

Set-Location $Root
pnpm --filter @workspace/api-server run build

@'
FROM node:24-alpine
WORKDIR /app
COPY . .
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "--enable-source-maps", "index.mjs"]
'@ | Set-Content (Join-Path $Dist "Dockerfile") -Encoding ascii

Set-Location (Join-Path $Root "artifacts/api-server")
railway up ./dist --path-as-root --detach -s api-server
Write-Host "Deployed. Health: https://api-server-production-245f.up.railway.app/api/healthz"