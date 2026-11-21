# Prime Fitness Stop Script
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===================================================" -ForegroundColor Cyan
Write-Host "      Остановка серверов Prime Fitness             " -ForegroundColor Cyan
Write-Host "===================================================" -ForegroundColor Cyan

$p8000 = Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue
if ($p8000) {
    $p8000 | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
    Write-Host "-> Бэкенд (порт 8000) остановлен." -ForegroundColor Green
} else {
    Write-Host "-> Бэкенд на порту 8000 не запущен." -ForegroundColor DarkGray
}

$p5173 = Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue
if ($p5173) {
    $p5173 | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
    Write-Host "-> Фронтенд (порт 5173) остановлен." -ForegroundColor Green
} else {
    Write-Host "-> Фронтенд на порту 5173 не запущен." -ForegroundColor DarkGray
}

Write-Host "`nВсе серверы успешно остановлены!" -ForegroundColor Green
Start-Sleep -Seconds 2
