@echo off
start "Backend - Fenologia" cmd /k "cd /d %~dp0backend && npm run dev"
start "Frontend - Fenologia" cmd /k "cd /d %~dp0frontend && npm run dev"
