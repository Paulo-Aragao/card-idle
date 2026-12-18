@echo off
title Sacred Cards Idle - servidor local
rem Sobe o servidor HTTP da raiz do projeto e abre o jogo no navegador.
rem Fecha esta janela para parar o servidor.

cd /d "%~dp0"

set PORT=8080

where python >nul 2>nul
if errorlevel 1 (
    echo Python nao encontrado no PATH.
    echo Instale em https://www.python.org/ marcando "Add python.exe to PATH".
    pause
    exit /b 1
)

echo Iniciando servidor em http://localhost:%PORT%
echo Para parar, feche esta janela.
echo.

rem Abre o navegador depois de 2 segundos, dando tempo do servidor subir.
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:%PORT%'"

python -m http.server %PORT%

echo.
echo O servidor parou.
pause
