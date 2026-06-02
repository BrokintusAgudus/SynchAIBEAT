@echo off
title SynchroBeat AI - Servidor Spotify
echo ======================================================
echo [SynchroBeat AI] Inicializando Servidor...
echo ======================================================
echo.

cd /d "%~dp0"

if not exist node_modules (
    echo [Setup] Pasta node_modules nao encontrada. Instalando dependencias...
    call npm install
    if %errorlevel% neq 0 (
        echo [Erro] Falha ao instalar dependencias. Verifique se o Node.js esta instalado!
        pause
        exit /b %errorlevel%
    )
)

echo [Servidor] Iniciando Node.js...
start http://localhost:8888
node spotify_controller.js
pause
