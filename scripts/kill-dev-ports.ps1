$ErrorActionPreference = 'Stop'

$ports = @(5173, 4001)
$listeners = Get-NetTCPConnection -State Listen -LocalPort $ports -ErrorAction SilentlyContinue
$processIds = $listeners | Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -and $_ -gt 0 }

if (-not $processIds) {
  Write-Host "No dev listeners found on ports $($ports -join ', ')."
  exit 0
}

foreach ($processId in $processIds) {
  $portsForProcess = ($listeners | Where-Object { $_.OwningProcess -eq $processId } | Select-Object -ExpandProperty LocalPort -Unique) -join ', '
  try {
    $process = Get-Process -Id $processId -ErrorAction Stop
    Write-Host "Stopping PID $processId ($($process.ProcessName)) listening on port(s): $portsForProcess"
    Stop-Process -Id $processId -Force
  } catch {
    Write-Warning "Could not stop PID $processId listening on port(s): $portsForProcess. $($_.Exception.Message)"
  }
}
