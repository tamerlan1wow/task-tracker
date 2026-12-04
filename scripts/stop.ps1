$ErrorActionPreference = 'Stop'
$projectPath = Split-Path -Parent $PSScriptRoot
$pidFile = Join-Path $projectPath '.runtime/app.json'
if (-not (Test-Path -LiteralPath $pidFile)) { Write-Host 'No app process tracked by scripts/start.ps1.'; exit 0 }
$saved = Get-Content -LiteralPath $pidFile -Raw | ConvertFrom-Json
$server = Get-Process -Id $saved.Id -ErrorAction SilentlyContinue
if (-not $server) { Remove-Item -LiteralPath $pidFile; Write-Host 'Tracked app has exited.'; exit 0 }
if ($server.StartTime.ToUniversalTime().Ticks.ToString() -ne $saved.StartTicks) { throw 'PID was reused. Refusing to stop another process.' }
$processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $($saved.Id)"
$expectedNext = Join-Path $projectPath 'node_modules/next/dist/bin/next'
if (-not $processInfo.CommandLine -or -not $processInfo.CommandLine.Contains($expectedNext)) { throw 'Command line does not match this app. No process stopped.' }
& taskkill /PID $saved.Id /T /F
if ($LASTEXITCODE -ne 0) { throw 'Could not stop the tracked app.' }
Remove-Item -LiteralPath $pidFile
Write-Host 'Tracked app stopped; PostgreSQL remains running.'
