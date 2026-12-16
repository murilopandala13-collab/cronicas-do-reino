@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instale o Node.js 20 ou mais novo: https://nodejs.org && pause && exit /b)
if not exist .env copy .env.example .env >nul
if not exist node_modules\node-edge-tts\package.json (
  echo Instalando a dependencia de voz...
  call npm install
  if errorlevel 1 (echo Falha ao instalar dependencias. && pause && exit /b 1)
)
start "" http://localhost:8080
node server.mjs
pause
