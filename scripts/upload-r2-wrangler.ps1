# Bulk-upload character-viewer assets to grudge-assets via wrangler (remote).
param(
  [string]$SourceRoot,
  [string]$KeyPrefix,
  [int]$Concurrency = 6
)

$ErrorActionPreference = "Stop"
$files = Get-ChildItem -Path $SourceRoot -Recurse -File
$total = $files.Count
$done = 0
$failed = @()

Write-Host "Uploading $total files from $SourceRoot -> grudge-assets/$KeyPrefix"

$queue = [System.Collections.Concurrent.ConcurrentQueue[string]]::new()
foreach ($f in $files) { $queue.Enqueue($f.FullName) }

$jobs = 1..$Concurrency | ForEach-Object {
  Start-Job -ScriptBlock {
    param($q, $srcRoot, $prefix)
    while ($q.TryDequeue([ref]$path)) {
      $rel = $path.Substring($srcRoot.Length).TrimStart('\','/')
      $key = if ($prefix) { "$prefix/$rel" } else { $rel }
      $key = $key -replace '\\','/'
      $ext = [IO.Path]::GetExtension($path).ToLowerInvariant()
      $ctype = switch ($ext) {
        '.json' { 'application/json' }
        '.fbx'  { 'application/octet-stream' }
        '.tga'  { 'image/x-tga' }
        '.png'  { 'image/png' }
        '.webp' { 'image/webp' }
        '.glb'  { 'model/gltf-binary' }
        default { 'application/octet-stream' }
      }
      $r = & wrangler r2 object put "grudge-assets/$key" --remote --file="$path" --content-type="$ctype" 2>&1
      if ($LASTEXITCODE -ne 0) { return @{ ok=$false; path=$path; err=$r } }
    }
    return @{ ok=$true }
  } -ArgumentList $queue, $SourceRoot, $KeyPrefix
}

while (($jobs | Where-Object { $_.State -eq 'Running' }).Count -gt 0) {
  $completed = $jobs | Where-Object { $_.State -eq 'Completed' }
  foreach ($j in $completed) {
    if (-not $j.HasMoreData) { continue }
    $r = Receive-Job $j
    if ($r -and $r.ok -eq $false) { $failed += $r }
    $done++
    Remove-Job $j -Force
  }
  $jobs = $jobs | Where-Object { $_.State -eq 'Running' }
  Write-Host "Progress: ~$done / $total"
  Start-Sleep -Seconds 2
}

foreach ($j in $jobs) { Remove-Job $j -Force -ErrorAction SilentlyContinue }
Write-Host "Done. Failures: $($failed.Count)"
if ($failed.Count) { $failed | Select-Object -First 10 | Format-List }