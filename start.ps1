# Prime Fitness One-Click Launcher
$Host.UI.RawUI.WindowTitle = "Prime Fitness — Запуск системы"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "===================================================" -ForegroundColor Cyan
Write-Host "  Запуск системы Prime Fitness (Бэкенд + Фронтенд) " -ForegroundColor Cyan
Write-Host "===================================================" -ForegroundColor Cyan
Write-Host ""

$RootPath = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RootPath

# 1. Проверка базы данных
$DbPath = Join-Path $RootPath "database\fitness_club.db"
if (-not (Test-Path $DbPath)) {
    Write-Host "[1/4] База данных не найдена. Создание и наполнение..." -ForegroundColor Yellow
    python database\test_db.py
} else {
    Write-Host "[1/4] База данных найдена (fitness_club.db) — ОК" -ForegroundColor Green
}

# 2. Конфигурация бэкенда
$EnvPath = Join-Path $RootPath "backend\.env"
$EnvExample = Join-Path $RootPath "backend\.env.example"
if (-not (Test-Path $EnvPath)) {
    Write-Host "[2/4] Создание backend\.env из шаблона..." -ForegroundColor Yellow
    Copy-Item $EnvExample $EnvPath
} else {
    Write-Host "[2/4] Конфигурация бэкенда (.env) — ОК" -ForegroundColor Green
}

# 3. Библиотеки фронтенда
$NodeModules = Join-Path $RootPath "frontend\node_modules"
if (-not (Test-Path $NodeModules)) {
    Write-Host "[3/4] Установка библиотек фронтенда (npm install)..." -ForegroundColor Yellow
    Set-Location (Join-Path $RootPath "frontend")
    npm install
    Set-Location $RootPath
} else {
    Write-Host "[3/4] Библиотеки фронтенда (node_modules) — ОК" -ForegroundColor Green
}

# 4. Запуск серверов
Write-Host "`n[4/4] Запуск серверов в фоновых окнах..." -ForegroundColor Cyan

# Бэкенд
$BackendPath = Join-Path $RootPath "backend"
Start-Process cmd.exe -ArgumentList "/k", "cd /d `"$BackendPath`" && uvicorn app.main:app --reload --port 8000"

# Фронтенд
$FrontendPath = Join-Path $RootPath "frontend"
Start-Process cmd.exe -ArgumentList "/k", "cd /d `"$FrontendPath`" && npm run dev"

Write-Host "  -> Бэкенд запущен на http://localhost:8000" -ForegroundColor Gray
Write-Host "  -> Фронтенд запущен на http://localhost:5173" -ForegroundColor Gray

Write-Host "`nОжидание готовности серверов (3 сек)..." -ForegroundColor Yellow
Start-Sleep -Seconds 3

# Открытие сайта в браузере
Write-Host "Открываем сайт в браузере..." -ForegroundColor Green
Start-Process "http://localhost:5173"

Write-Host "`n===================================================" -ForegroundColor Green
Write-Host "  СИСТЕМА УСПЕШНО ЗАПУЩЕНА И РАБОТАЕТ!             " -ForegroundColor Green
Write-Host "  * Админ-панель: http://localhost:5173            " -ForegroundColor White
Write-Host "  * Документация API: http://localhost:8000/docs   " -ForegroundColor White
Write-Host "===================================================" -ForegroundColor Green
Write-Host "`n(Окна консолей с серверами не закрывайте во время работы)`n" -ForegroundColor DarkGray
Write-Host "Для остановки запустите stop.bat или закройте окна." -ForegroundColor Gray
Write-Host "`nНажмите Enter, чтобы закрыть это информационное окно..." -ForegroundColor Yellow
$null = Read-Host
