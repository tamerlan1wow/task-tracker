param([int]$Port = 3000)
$ErrorActionPreference = 'Stop'
$projectPath = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectPath
$nextExecutable = Join-Path $projectPath 'node_modules/next/dist/bin/next'
if (-not (Test-Path -LiteralPath (Join-Path $projectPath '.next/BUILD_ID'))) { throw 'Run npm run build first.' }
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) { throw "Port $Port is occupied. Existing processes were not stopped." }
$runtimePath = Join-Path $projectPath '.runtime'
New-Item -ItemType Directory -Force -Path $runtimePath | Out-Null
$pidFile = Join-Path $runtimePath 'app.json'
if (Test-Path -LiteralPath $pidFile) {
  $saved = Get-Content -LiteralPath $pidFile -Raw | ConvertFrom-Json
  $previous = Get-Process -Id $saved.Id -ErrorAction SilentlyContinue
  if ($previous -and $previous.StartTime.ToUniversalTime().Ticks.ToString() -eq $saved.StartTicks) { throw 'Tracked app is already running. Run scripts/stop.ps1 first.' }
}
$nodeExecutable = (Get-Command node -ErrorAction Stop).Source
$server = Start-Process -FilePath $nodeExecutable -ArgumentList "`"$nextExecutable`" start --hostname 127.0.0.1 --port $Port" -WorkingDirectory $projectPath -WindowStyle Hidden -RedirectStandardOutput (Join-Path $runtimePath 'app.log') -RedirectStandardError (Join-Path $runtimePath 'app-error.log') -PassThru
@{ Id = $server.Id; StartTicks = $server.StartTime.ToUniversalTime().Ticks.ToString(); NextPath = $nextExecutable } | ConvertTo-Json | Set-Content -LiteralPath $pidFile
for ($attempt = 0; $attempt -lt 45; $attempt++) {
  $server.Refresh()
  if ($server.HasExited) { throw 'App exited. Check .runtime/app-error.log.' }
  try {
    $response = Invoke-WebRequest "http://127.0.0.1:$Port/login" -UseBasicParsing -TimeoutSec 2
    if ($response.StatusCode -eq 200) { Write-Host "Task Tracker: http://localhost:$Port"; exit 0 }
  } catch {}
  Start-Sleep -Milliseconds 500
}
throw 'Readiness timed out. See .runtime logs; scripts/stop.ps1 stops only the tracked app.'
