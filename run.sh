#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [[ -f .venv/bin/activate ]]; then
    source .venv/bin/activate
elif [[ -f "$HOME/miniconda3/etc/profile.d/conda.sh" ]]; then
    source "$HOME/miniconda3/etc/profile.d/conda.sh"
    conda activate basic_dev
fi

if ! python -c 'import fastapi, pydantic, uvicorn' 2>/dev/null; then
    printf '\nDependensi Python belum tersedia. Jalankan: pip install -r requirements.txt\n' >&2
    exit 1
fi
if ! command -v npm >/dev/null; then
    printf '\nNode.js dan npm diperlukan untuk membangun frontend.\n' >&2
    exit 1
fi
if [[ ! -d frontend/node_modules ]]; then
    npm ci --prefix frontend
fi
npm run build --prefix frontend
printf '\nLaras siap di http://127.0.0.1:%s — hentikan dengan Ctrl+C.\n\n' "${PORT:-8000}"
exec python -m uvicorn backend.main:app --host 127.0.0.1 --port "${PORT:-8000}"
