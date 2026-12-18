@echo off
setlocal
title Il Grimorio — Server del Tavolo Live
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERRORE] Node.js non trovato nel PATH di sistema.
  echo Installa Node.js LTS da https://nodejs.org/ e riavvia questo script.
  echo.
  pause
  exit /b 1
)

set "PORT=8765"
if not "%~1"=="" set "PORT=%~1"

echo ============================================================
echo   Il Grimorio v4 — Avvio Server Tavolo Condiviso (porta %PORT%)
echo ============================================================
echo   Premi CTRL+C in questa finestra per chiudere il server.
echo.

start "" "http://localhost:%PORT%/grimorio-master-web/index.html"
node server.js --port %PORT%
pause
