@echo off
title SynchroBeat AI - Sensor GPA
echo ======================================================
echo [SynchroBeat AI] Inicializando GPA Sensor...
echo ======================================================
echo.

cd /d "%~dp0"

powershell -ExecutionPolicy Bypass -File .\perception_agent.ps1
pause
