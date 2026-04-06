#!/bin/bash
clear
echo ""
echo "=========================================="
echo "  DIGITAL SIGNAGE - Iniciando o sistema"
echo "=========================================="
echo ""

# Verifica Node.js
if ! command -v node &> /dev/null; then
    echo "  [ERRO] Node.js NAO esta instalado!"
    echo ""
    echo "  Para instalar:"
    echo "  - Mac: Acesse nodejs.org e baixe o instalador LTS"
    echo "  - Linux: sudo apt install nodejs npm"
    echo ""
    read -p "Pressione ENTER para sair..."
    exit 1
fi

echo "  [OK] Node.js encontrado: $(node -v)"
echo ""
echo "  Instalando dependencias (so na primeira vez)..."
npm install --silent
echo "  [OK] Dependencias prontas!"
echo ""
echo "  Iniciando o servidor..."
echo ""
echo "=========================================="
echo "  Acesse no navegador:"
echo "  http://localhost:3000"
echo ""
echo "  Login:  admin@signage.local"
echo "  Senha:  admin123"
echo "=========================================="
echo ""
echo "  NAO feche este terminal enquanto usar o sistema!"
echo ""

# Abre navegador automaticamente
sleep 2
if [[ "$OSTYPE" == "darwin"* ]]; then
    open http://localhost:3000
else
    xdg-open http://localhost:3000 2>/dev/null || true
fi

node src/server.js
