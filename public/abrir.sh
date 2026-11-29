#!/usr/bin/env bash
# GR Frames: sobe um servidor local (se ainda não estiver no ar) e abre o app.
# O app precisa de http://localhost (ou https) para o service worker ler pastas;
# aberto direto como arquivo (file://), o navegador não deixa.
cd "$(dirname "$0")" || exit 1
PORT=4747
URL="http://localhost:$PORT/"
if ! curl -fs -o /dev/null "$URL"; then
  nohup python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
  for _ in $(seq 30); do curl -fs -o /dev/null "$URL" && break; sleep 0.1; done
fi
if command -v open >/dev/null; then open "$URL"; else xdg-open "$URL" >/dev/null 2>&1 & fi
echo "GR Frames em $URL"
