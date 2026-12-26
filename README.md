# Calculadora con Roles

Aplicación web en **Django** con control de acceso basado en roles (**RBAC**), interfaz moderna en modo oscuro, **PostgreSQL/SQLite/MySQL** intercambiable vía Django ORM, contenedores **Docker** y automatización lista para desplegarse en **Render** sin acceso SSH.

## Funcionalidades por rol

- **Rol `normal` (Usuario estándar):**
  - Acceso exclusivo a la **Calculadora Básica** (`+`, `−`, `×`, `÷`, `%`, `±`, `C`, `⌫`, historial local y soporte de teclado).
  - Si intenta entrar a la calculadora científica o al panel de usuarios, recibe una respuesta **HTTP 403** (`templates/403.html`).
- **Rol `admin` / Superusuario:**
  - Acceso a la **Calculadora Científica** (operaciones básicas + `sin`, `cos`, `tan`, inversas, selector `DEG/RAD`, `log`, `ln`, potencias `x²/x³/xʸ/10ˣ/eˣ`, raíces `√/∛`, factorial `n!`, paréntesis, `|x|`, `1/x`, `Ans`, `π`, `e`).
  - Parser matemático recursivo propio en JavaScript (**sin `eval()` ni `new Function()`**).
  - **Panel de Gestión de Usuarios** (`/usuarios/`) para crear, listar, buscar, filtrar por rol, editar y eliminar usuarios, además del `/admin/` de Django.

## Estructura de carpetas

```text
calculadora-con-roles/
├── config/                    # Configuración del proyecto (settings, urls, wsgi, asgi)
├── accounts/                  # Modelo CustomUser con roles, login/logout, CRUD y ensure_superuser
│   └── management/commands/
│       └── ensure_superuser.py
├── calculator/                # Vistas y rutas de calculadora básica y científica
├── templates/                 # Plantillas HTML5 (base, 403, accounts, calculator)
├── static/                    # CSS oscuro responsivo y JS de ambas calculadoras
├── build.sh                   # Script de build y migración automática para Render
├── docker-entrypoint.sh       # Espera a BD, migra y crea el superusuario en Docker
├── Dockerfile                 # Imagen ligera python:3.12-slim + Gunicorn + WhiteNoise
├── docker-compose.yml         # Servicio web + PostgreSQL 16
├── .env.example               # Plantilla de variables de entorno
└── requirements.txt           # Dependencias de Python
```

## Ejecución local con SQLite

```bash
python3 -m venv .venv
source .venv/bin/activate   # En Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
python manage.py migrate
python manage.py ensure_superuser
python manage.py runserver
```

Abre `http://127.0.0.1:8000` en tu navegador. Si `DATABASE_URL` no está definida en `.env`, Django usa automáticamente `db.sqlite3`.

## Ejecución con Docker (PostgreSQL)

```bash
cp .env.example .env   # Opcional: personaliza contraseñas y SECRET_KEY
docker compose up --build
```

El contenedor `web` espera a que PostgreSQL esté saludable, ejecuta `migrate`, crea el superusuario inicial de forma idempotente con `ensure_superuser` y arranca Gunicorn en `http://localhost:8000`.

## Despliegue automático en Render (sin SSH)

1. Crea un **PostgreSQL** en Render y copia su **Internal Database URL**.
2. Crea un **Web Service** conectado a este repositorio:
   - **Runtime:** Python 3 (o Docker usando el `Dockerfile` incluido).
   - **Build Command:** `./build.sh`
   - **Start Command:** `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --threads 2`
3. Configura las siguientes **variables de entorno** en Render:

| Variable | Ejemplo / Descripción |
| --- | --- |
| `SECRET_KEY` | Clave secreta larga y aleatoria |
| `DEBUG` | `False` |
| `ALLOWED_HOSTS` | `tu-app.onrender.com` (`RENDER_EXTERNAL_HOSTNAME` se añade automáticamente) |
| `DATABASE_URL` | Internal Database URL de PostgreSQL en Render |
| `DB_SSL_REQUIRE` | `True` (por defecto cuando `RENDER` está presente) |
| `DJANGO_SUPERUSER_USERNAME` | `admin` |
| `DJANGO_SUPERUSER_EMAIL` | `admin@tu-dominio.com` |
| `DJANGO_SUPERUSER_PASSWORD` | Contraseña segura para el primer superusuario |

`build.sh` ejecuta en orden: `pip install -r requirements.txt`, `collectstatic --noinput`, `migrate --noinput` y `ensure_superuser` (idempotente: si el usuario ya existe, no lo duplica ni sobrescribe).

## Rutas principales

| Ruta | Descripción | Acceso |
| --- | --- | --- |
| `/` | Redirección automática según autenticación y rol | Público |
| `/login/` | Inicio de sesión | Público |
| `/logout/` | Cierre de sesión (`POST` con CSRF) | Autenticado |
| `/calculadora/basica/` | Calculadora Básica | `normal`, `admin`, superusuario |
| `/calculadora/cientifica/` | Calculadora Científica | Solo `admin` / superusuario |
| `/usuarios/` | Panel de Gestión de Usuarios (CRUD) | Solo `admin` / superusuario |
| `/admin/` | Panel clásico de Django Admin | Staff / superusuario |

## Credenciales de ejemplo (solo desarrollo local)

Las credenciales de muestra definidas en `.env.example` son:

- **Usuario:** `admin`
- **Correo:** `admin@calculadora.local`
- **Contraseña:** `Admin12345!`

> Cambia estas credenciales en `.env` y en Render antes de usar la aplicación en producción.

## Pruebas automatizadas

```bash
python manage.py test -v 2
```
