from django.contrib.auth.models import AbstractUser
from django.db import models


class CustomUser(AbstractUser):
    """Usuario personalizado con rol de acceso para el sistema RBAC."""

    class Role(models.TextChoices):
        ADMIN = "admin", "Administrador"
        NORMAL = "normal", "Usuario Normal"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.NORMAL,
        verbose_name="Rol",
    )

    class Meta:
        verbose_name = "Usuario"
        verbose_name_plural = "Usuarios"
        ordering = ["-is_superuser", "username"]

    @property
    def is_admin_role(self) -> bool:
        """Retorna True si el usuario es administrador o superusuario."""
        return bool(self.is_superuser or self.role == self.Role.ADMIN)

    def save(self, *args, **kwargs):
        if self.is_superuser:
            self.role = self.Role.ADMIN
            self.is_staff = True
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.username} ({self.get_role_display()})"
