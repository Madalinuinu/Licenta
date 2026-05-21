$root = $PSScriptRoot

Write-Host "Pornesc SportLink (backend + frontend)..."
Write-Host ""

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root'; .\start-backend.ps1"
Start-Sleep -Seconds 4
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root'; .\start-frontend.ps1"

Write-Host "Backend:  http://localhost:8080"
Write-Host "Frontend: http://localhost:5173"
Write-Host ""
Write-Host "Asigura-te ca PostgreSQL ruleaza inainte de a folosi aplicatia."
Write-Host "Opreste fiecare serviciu cu Ctrl+C in fereastra lui."
