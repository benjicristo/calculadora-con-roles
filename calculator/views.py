from django.contrib.auth.decorators import login_required
from django.shortcuts import render

from accounts.decorators import admin_role_required


@login_required
def basic_calculator(request):
    """Calculadora básica accesible para usuarios normal, admin y superusuario."""
    return render(request, "calculator/basic.html")


@admin_role_required
def scientific_calculator(request):
    """Calculadora científica exclusiva para rol admin o superusuario."""
    return render(request, "calculator/scientific.html")
