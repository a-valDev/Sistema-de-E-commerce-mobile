@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Instala Node.js 24 o superior. & pause & exit /b 1)
call npm ci
if errorlevel 1 (pause & exit /b 1)
call npm start
if errorlevel 1 pause
