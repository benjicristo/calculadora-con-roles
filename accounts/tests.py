import io
import os
from unittest import mock

from django.core.management import call_command
from django.test import TestCase
from django.urls import reverse

from .models import CustomUser


class CustomUserModelTests(TestCase):
    def test_default_role_is_normal(self):
        user = CustomUser.objects.create_user(username="usuario1", password="Password123!")
        self.assertEqual(user.role, CustomUser.Role.NORMAL)
        self.assertFalse(user.is_admin_role)

    def test_admin_role_flag(self):
        admin_user = CustomUser.objects.create_user(
            username="admin_rol",
            password="Password123!",
            role=CustomUser.Role.ADMIN,
        )
        self.assertTrue(admin_user.is_admin_role)

    def test_superuser_forces_admin_role_and_staff(self):
        superuser = CustomUser.objects.create_superuser(
            username="root",
            email="root@calculadora.local",
            password="Password123!",
        )
        self.assertEqual(superuser.role, CustomUser.Role.ADMIN)
        self.assertTrue(superuser.is_staff)
        self.assertTrue(superuser.is_admin_role)


class EnsureSuperuserCommandTests(TestCase):
    def test_creates_superuser_idempotently(self):
        env = {
            "DJANGO_SUPERUSER_USERNAME": "super_init",
            "DJANGO_SUPERUSER_EMAIL": "super@calculadora.local",
            "DJANGO_SUPERUSER_PASSWORD": "SuperPassword123!",
        }
        with mock.patch.dict(os.environ, env, clear=False):
            out1 = io.StringIO()
            call_command("ensure_superuser", stdout=out1)
            self.assertIn("creado correctamente", out1.getvalue())
            self.assertEqual(CustomUser.objects.filter(username="super_init").count(), 1)
            user = CustomUser.objects.get(username="super_init")
            self.assertTrue(user.is_superuser)
            self.assertEqual(user.role, CustomUser.Role.ADMIN)

            out2 = io.StringIO()
            call_command("ensure_superuser", stdout=out2)
            self.assertIn("ya existe", out2.getvalue())
            self.assertEqual(CustomUser.objects.filter(username="super_init").count(), 1)

    def test_skips_when_env_vars_missing(self):
        with mock.patch.dict(
            os.environ,
            {
                "DJANGO_SUPERUSER_USERNAME": "",
                "DJANGO_SUPERUSER_PASSWORD": "",
            },
            clear=False,
        ):
            out = io.StringIO()
            call_command("ensure_superuser", stdout=out)
            self.assertIn("se omite", out.getvalue())
            self.assertEqual(CustomUser.objects.count(), 0)


class AuthAndUserManagementTests(TestCase):
    def setUp(self):
        self.normal_user = CustomUser.objects.create_user(
            username="normal",
            email="normal@calculadora.local",
            password="NormalPassword123!",
            role=CustomUser.Role.NORMAL,
        )
        self.admin_user = CustomUser.objects.create_user(
            username="admin_panel",
            email="admin@calculadora.local",
            password="AdminPassword123!",
            role=CustomUser.Role.ADMIN,
        )
        self.superuser = CustomUser.objects.create_superuser(
            username="super_root",
            email="root@calculadora.local",
            password="RootPassword123!",
        )

    def test_home_redirect_by_auth_and_role(self):
        response = self.client.get(reverse("accounts:home"))
        self.assertRedirects(response, reverse("accounts:login"))

        self.client.force_login(self.normal_user)
        response = self.client.get(reverse("accounts:home"))
        self.assertRedirects(response, reverse("calculator:basic"))

        self.client.force_login(self.admin_user)
        response = self.client.get(reverse("accounts:home"))
        self.assertRedirects(response, reverse("calculator:scientific"))

    def test_login_redirect_by_role_and_logout_post(self):
        response = self.client.post(
            reverse("accounts:login"),
            {"username": "normal", "password": "NormalPassword123!"},
        )
        self.assertRedirects(response, reverse("calculator:basic"))

        response = self.client.post(reverse("accounts:logout"))
        self.assertRedirects(response, reverse("accounts:login"))

        response = self.client.post(
            reverse("accounts:login"),
            {"username": "admin_panel", "password": "AdminPassword123!"},
        )
        self.assertRedirects(response, reverse("calculator:scientific"))

    def test_normal_user_ignores_restricted_next_url_on_login(self):
        response = self.client.post(
            f"{reverse('accounts:login')}?next=/usuarios/",
            {"username": "normal", "password": "NormalPassword123!"},
        )
        self.assertRedirects(response, reverse("calculator:basic"))

    def test_normal_user_denied_user_management(self):
        self.client.force_login(self.normal_user)
        for url in (
            reverse("accounts:user_list"),
            reverse("accounts:user_create"),
            reverse("accounts:user_edit", args=[self.normal_user.pk]),
            reverse("accounts:user_delete", args=[self.normal_user.pk]),
        ):
            response = self.client.get(url)
            self.assertEqual(response.status_code, 403)
            self.assertTemplateUsed(response, "403.html")

    def test_admin_can_crud_users_and_filter(self):
        self.client.force_login(self.admin_user)

        list_response = self.client.get(reverse("accounts:user_list"), {"q": "normal"})
        self.assertEqual(list_response.status_code, 200)
        self.assertContains(list_response, "normal")
        self.assertNotContains(list_response, "super_root")

        create_response = self.client.post(
            reverse("accounts:user_create"),
            {
                "username": "nuevo_user",
                "email": "nuevo@calculadora.local",
                "first_name": "Nuevo",
                "last_name": "Usuario",
                "role": CustomUser.Role.NORMAL,
                "is_active": "on",
                "password1": "FuertePass2026!",
                "password2": "FuertePass2026!",
            },
        )
        self.assertRedirects(create_response, reverse("accounts:user_list"))
        created = CustomUser.objects.get(username="nuevo_user")
        self.assertEqual(created.role, CustomUser.Role.NORMAL)

        edit_response = self.client.post(
            reverse("accounts:user_edit", args=[created.pk]),
            {
                "username": "nuevo_user",
                "email": "nuevo@calculadora.local",
                "first_name": "Editado",
                "last_name": "Usuario",
                "role": CustomUser.Role.ADMIN,
                "is_active": "on",
                "new_password": "",
            },
        )
        self.assertRedirects(edit_response, reverse("accounts:user_list"))
        created.refresh_from_db()
        self.assertEqual(created.role, CustomUser.Role.ADMIN)
        self.assertEqual(created.first_name, "Editado")

        confirm_response = self.client.get(reverse("accounts:user_delete", args=[created.pk]))
        self.assertEqual(confirm_response.status_code, 200)

        delete_response = self.client.post(reverse("accounts:user_delete", args=[created.pk]))
        self.assertRedirects(delete_response, reverse("accounts:user_list"))
        self.assertFalse(CustomUser.objects.filter(pk=created.pk).exists())

    def test_admin_cannot_edit_or_delete_superuser(self):
        self.client.force_login(self.admin_user)
        self.assertEqual(
            self.client.get(reverse("accounts:user_edit", args=[self.superuser.pk])).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(reverse("accounts:user_delete", args=[self.superuser.pk])).status_code,
            403,
        )
        self.assertTrue(CustomUser.objects.filter(pk=self.superuser.pk).exists())

    def test_admin_cannot_delete_self_or_remove_own_admin_role(self):
        self.client.force_login(self.admin_user)
        response = self.client.post(reverse("accounts:user_delete", args=[self.admin_user.pk]))
        self.assertRedirects(response, reverse("accounts:user_list"))
        self.assertTrue(CustomUser.objects.filter(pk=self.admin_user.pk).exists())

        edit_response = self.client.post(
            reverse("accounts:user_edit", args=[self.admin_user.pk]),
            {
                "username": self.admin_user.username,
                "email": self.admin_user.email,
                "first_name": "",
                "last_name": "",
                "role": CustomUser.Role.NORMAL,
                "is_active": "on",
                "new_password": "",
            },
        )
        self.assertEqual(edit_response.status_code, 200)
        self.admin_user.refresh_from_db()
        self.assertEqual(self.admin_user.role, CustomUser.Role.ADMIN)
