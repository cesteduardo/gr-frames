#!/usr/bin/env bash
# GR Frames: sobe um servidorzinho local (se ainda não estiver no ar) e abre o app.
# O app precisa de http://localhost para o service worker funcionar; aberto
# direto como arquivo (file://) o navegador não deixa ler pastas desse jeito.
cd "$(dirname "$0")" || exit 1
PORT=4747
URL="http://localhost:$PORT/"

if ! curl -fs -o /dev/null "$URL"; then
  nohup python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
  for _ in $(seq 20); do curl -fs -o /dev/null "$URL" && break; sleep 0.1; done
fi

xdg-open "$URL" >/dev/null 2>&1 &
echo "GR Frames em $URL"
