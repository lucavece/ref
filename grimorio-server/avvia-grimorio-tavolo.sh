#!/usr/bin/env sh
set -e
DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
PORT="${1:-8765}"

if ! command -v node >/dev/null 2>&1; then
  echo "[ERRORE] Node.js non trovato. Installa Node.js 18+ da https://nodejs.org/"
  exit 1
fi

URL="http://localhost:${PORT}/grimorio-master-web/index.html"
echo "Avvio Il Grimorio Server sulla porta ${PORT}..."
(sleep 1 && (open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null || true)) &
exec node "$DIR/server.js" --port "$PORT"
