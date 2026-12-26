#!/usr/bin/env bash
set -o errexit

if [ -n "${DATABASE_URL:-}" ]; then
    echo "Esperando conexión a la base de datos..."
    python - <<'PY'
import os
import time
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.db import connections
from django.db.utils import OperationalError

for attempt in range(1, 31):
    try:
        connections["default"].ensure_connection()
        print("Base de datos disponible.")
        break
    except OperationalError as exc:
        if attempt == 30:
            raise SystemExit(f"No se pudo conectar a la base de datos: {exc}")
        time.sleep(1)
PY
fi

python manage.py migrate --noinput
python manage.py ensure_superuser

exec "$@"
