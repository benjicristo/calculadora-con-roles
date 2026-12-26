import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = "Crea el primer superusuario de forma idempotente leyendo variables de entorno."

    def handle(self, *args, **options):
        username = os.getenv("DJANGO_SUPERUSER_USERNAME", "").strip()
        email = os.getenv("DJANGO_SUPERUSER_EMAIL", "").strip()
        password = os.getenv("DJANGO_SUPERUSER_PASSWORD", "")

        if not username or not password:
            self.stdout.write(
                self.style.WARNING(
                    "ensure_superuser: faltan DJANGO_SUPERUSER_USERNAME o DJANGO_SUPERUSER_PASSWORD; se omite."
                )
            )
            return

        User = get_user_model()
        if User.objects.filter(username=username).exists():
            self.stdout.write(
                self.style.SUCCESS(
                    f"ensure_superuser: el usuario '{username}' ya existe; no se realizaron cambios."
                )
            )
            return

        User.objects.create_superuser(
            username=username,
            email=email,
            password=password,
            role=User.Role.ADMIN,
        )
        self.stdout.write(
            self.style.SUCCESS(
                f"ensure_superuser: superusuario '{username}' creado correctamente."
            )
        )
