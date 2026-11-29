#!/usr/bin/env bash
# GR Frames · baixa o que o gerador de molduras precisa (fica fora do git):
# - modelos 3D (CC BY, autores em app/CREDITOS.md), na versão otimizada do projeto
#   aberto mok (github.com/newomp4/mok), que só converteu as texturas;
# - luz de estúdio (HDRI CC0, Poly Haven);
# - o decodificador de texturas do three.js.
set -euo pipefail
cd "$(dirname "$0")"
TMP=$(mktemp -d)
git -c gc.auto=0 clone -q --depth 1 --filter=blob:none --no-checkout https://github.com/newomp4/mok.git "$TMP/mok"
(cd "$TMP/mok" && git -c gc.auto=0 checkout -q HEAD -- \
  public/models/iphone-17-pro.glb public/models/macbook-pro-14.glb \
  public/hdri/studio_small_09.hdr CREDITS.md)
mkdir -p models hdri basis
cp "$TMP/mok/public/models/"*.glb models/
cp "$TMP/mok/public/hdri/studio_small_09.hdr" hdri/
cp "$TMP/mok/CREDITS.md" models/CREDITS-mok.md
cp ../../node_modules/three/examples/jsm/libs/basis/basis_transcoder.* basis/
rm -rf "$TMP"
echo "Pronto: $(ls models | tr '\n' ' ')"
