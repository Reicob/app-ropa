#!/bin/sh
# Monta en la carpeta indicada la app con ropa dibujada, sin tocar el armario real.
# Uso: sh demo/montar.sh /tmp/demo
set -e
cd "$(dirname "$0")/.."
mkdir -p "$1/js"
cp app/index.html app/estilos.css "$1/"
cp app/js/*.js "$1/js/"
cp demo/datos.js "$1/js/datos.js"
cp demo/ropa.js "$1/ropa.js"
sed -i 's|<title>.*</title>|<title>Mi armario, rediseño</title>|; s|<claude-header></claude-header>|<small>Demo con ropa dibujada</small>|' "$1/index.html"
