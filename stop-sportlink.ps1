$ports = @(8080, 5173)

Write-Host "Opreste procesele SportLink pe porturile: $($ports -join ', ')..."
Write-Host ""

foreach ($port in $ports) {
  $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
  if (-not $connections) {
    Write-Host "Port $port - liber (nimic nu ruleaza)."
    continue
  }

  $pids = $connections | Select-Object -ExpandProperty OwningProcess -Unique
  foreach ($pid in $pids) {
    if ($pid -le 0) { continue }
    try {
      $proc = Get-Process -Id $pid -ErrorAction Stop
      Write-Host "Port $port - opresc $($proc.ProcessName) (PID $pid)..."
      Stop-Process -Id $pid -Force -ErrorAction Stop
      Write-Host "Port $port - eliberat."
    } catch {
      Write-Host "Port $port - nu am putut opri PID $pid : $($_.Exception.Message)"
    }
  }
}

Write-Host ""
Write-Host "Gata. Backend: 8080 | Frontend: 5173"
