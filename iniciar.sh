#!/bin/sh
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Instale o Node.js 20 ou mais novo: https://nodejs.org"; exit 1; }
[ -f .env ] || { cp .env.example .env; echo "Preencha a IA_CHAVE no arquivo .env e rode de novo."; exit 1; }
node server.mjs
