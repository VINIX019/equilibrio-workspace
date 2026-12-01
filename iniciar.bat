@echo off
title Equilibrio
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js nao encontrado. Instale em https://nodejs.org & pause & exit /b 1)
if not exist node_modules (
  echo Instalando dependencias pela primeira vez...
  call npm install || (pause & exit /b 1)
)
echo Abrindo o Equilibrio em http://localhost:5173  (feche esta janela para encerrar)
call npm run dev
