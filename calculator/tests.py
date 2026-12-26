from django.test import TestCase
from django.urls import reverse

from accounts.models import CustomUser


class CalculatorAccessTests(TestCase):
    def setUp(self):
        self.normal_user = CustomUser.objects.create_user(
            username="normal_calc",
            password="Password123!",
            role=CustomUser.Role.NORMAL,
        )
        self.admin_user = CustomUser.objects.create_user(
            username="admin_calc",
            password="Password123!",
            role=CustomUser.Role.ADMIN,
        )
        self.superuser = CustomUser.objects.create_superuser(
            username="super_calc",
            email="super@calculadora.local",
            password="Password123!",
        )

    def test_anonymous_redirects_to_login(self):
        for name in ("calculator:basic", "calculator:scientific"):
            url = reverse(name)
            response = self.client.get(url)
            self.assertRedirects(response, f"{reverse('accounts:login')}?next={url}")

    def test_normal_user_can_access_basic_only(self):
        self.client.force_login(self.normal_user)

        basic_res = self.client.get(reverse("calculator:basic"))
        self.assertEqual(basic_res.status_code, 200)
        self.assertTemplateUsed(basic_res, "calculator/basic.html")

        sci_res = self.client.get(reverse("calculator:scientific"))
        self.assertEqual(sci_res.status_code, 403)
        self.assertTemplateUsed(sci_res, "403.html")

    def test_admin_and_superuser_can_access_both_calculators(self):
        for user in (self.admin_user, self.superuser):
            self.client.force_login(user)
            self.assertEqual(self.client.get(reverse("calculator:basic")).status_code, 200)
            self.assertEqual(self.client.get(reverse("calculator:scientific")).status_code, 200)
