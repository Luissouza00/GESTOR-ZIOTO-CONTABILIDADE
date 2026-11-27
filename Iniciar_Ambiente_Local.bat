@echo off
chcp 65001 >nul
title ZGESTOR - Ambiente Local de Testes (Homologacao)
cd /d "%~dp0"
echo ==============================================================
echo   Iniciando ZGESTOR - Ambiente Local de Testes (Isolado)
echo   Nenhuma alteracao feita aqui afeta o sistema do escritorio!
echo ==============================================================
start "" "http://localhost:3080"
node servidor-local.cjs
pause
