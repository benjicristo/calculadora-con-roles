"""
URL configuration for Calculadora con Roles project.
"""
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("calculadora/", include(("calculator.urls", "calculator"), namespace="calculator")),
    path("", include(("accounts.urls", "accounts"), namespace="accounts")),
]
