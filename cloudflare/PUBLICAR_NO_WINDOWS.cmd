@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Instale o Node.js LTS em https://nodejs.org/ e abra este arquivo novamente.
 pause
 exit /b 1
)
call npm ci --include=dev --ignore-scripts
if errorlevel 1 (
 echo Nao foi possivel instalar as dependencias. Confira a conexao e tente novamente.
 pause
 exit /b 1
)
node verificar-instalacao.mjs
if errorlevel 1 (
 echo A ferramenta da Cloudflare ainda nao ficou disponivel. Copie esta tela para conferir a instalacao.
 pause
 exit /b 1
)
node publicar.mjs
pause
