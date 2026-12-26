#!/usr/bin/env bash
# Script de build y automatización sin SSH para despliegue en Render
set -o errexit

pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate --noinput
python manage.py ensure_superuser
