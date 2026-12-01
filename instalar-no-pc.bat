@echo off
rem Cria (ou recria) os atalhos do Equilibrio na Area de Trabalho e no Menu Iniciar.
rem Para remover: instalar-no-pc.bat /remover
cd /d "%~dp0"
if /i "%~1"=="/remover" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalar-no-pc.ps1" -Remover
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalar-no-pc.ps1"
)
pause
