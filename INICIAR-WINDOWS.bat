@echo off
title Digital Signage - Iniciando...
color 0A
cls
echo.
echo  ==========================================
echo    DIGITAL SIGNAGE - Iniciando o sistema
echo  ==========================================
echo.

:: Verifica se Node.js esta instalado
node -v >/dev/null 2>&1
IF %ERRORLEVEL% NEQ 0 (
    color 0C
    echo  [ERRO] Node.js NAO esta instalado!
    echo.
    echo  Por favor, siga estes passos:
    echo.
    echo  1. Abra o navegador
    echo  2. Acesse: https://nodejs.org
    echo  3. Clique no botao verde "LTS"
    echo  4. Instale o programa baixado
    echo  5. Reinicie o computador
    echo  6. Execute este arquivo novamente
    echo.
    pause
    exit
)

echo  [OK] Node.js encontrado!
echo.
echo  Instalando dependencias (so na primeira vez)...
call npm install --silent
echo  [OK] Dependencias prontas!
echo.
echo  Iniciando o servidor...
echo.
echo  ==========================================
echo   Acesse no navegador:
echo   http://localhost:3000
echo.
echo   Login:  admin@signage.local
echo   Senha:  admin123
echo  ==========================================
echo.
echo  NAO feche esta janela enquanto usar o sistema!
echo.

:: Abre o navegador automaticamente apos 3 segundos
timeout /t 3 /nobreak >/dev/null
start http://localhost:3000

:: Inicia o servidor
node src/server.js
pause
