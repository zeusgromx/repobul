@echo off
title Repo Arama
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js gerekli: https://nodejs.org & pause & exit /b 1)
start "" /min cmd /c "timeout /t 2 >nul & (start chrome http://localhost:4870 || start http://localhost:4870)"
echo Kapatmak icin bu pencereyi kapat.
node server.js
pause
