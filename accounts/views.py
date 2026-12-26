from django.contrib import messages
from django.contrib.auth.views import LoginView
from django.db.models import Q
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils.http import url_has_allowed_host_and_scheme

from .decorators import admin_role_required
from .forms import CustomAuthenticationForm, UserCreateForm, UserUpdateForm
from .models import CustomUser

RESTRICTED_NORMAL_PREFIXES = (
    "/calculadora/cientifica",
    "/usuarios",
    "/admin",
)


def home_redirect(request):
    """Redirige al login o a la calculadora correspondiente según el rol."""
    if not request.user.is_authenticated:
        return redirect("accounts:login")
    if request.user.is_admin_role:
        return redirect("calculator:scientific")
    return redirect("calculator:basic")


class RoleBasedLoginView(LoginView):
    """Inicio de sesión con redirección automática según el rol del usuario."""

    template_name = "accounts/login.html"
    authentication_form = CustomAuthenticationForm
    redirect_authenticated_user = True

    def get_success_url(self):
        user = self.request.user
        redirect_to = self.get_redirect_url()
        if redirect_to and url_has_allowed_host_and_scheme(
            url=redirect_to,
            allowed_hosts={self.request.get_host()},
            require_https=self.request.is_secure(),
        ):
            if user.is_admin_role:
                return redirect_to
            if not any(redirect_to.startswith(prefix) for prefix in RESTRICTED_NORMAL_PREFIXES):
                return redirect_to

        if user.is_admin_role:
            return reverse("calculator:scientific")
        return reverse("calculator:basic")


@admin_role_required
def user_list(request):
    """Lista y filtra usuarios desde el panel propio de administración."""
    query = request.GET.get("q", "").strip()
    role_filter = request.GET.get("role", "").strip()

    users = CustomUser.objects.all().order_by("-is_superuser", "username")
    if query:
        users = users.filter(
            Q(username__icontains=query)
            | Q(email__icontains=query)
            | Q(first_name__icontains=query)
            | Q(last_name__icontains=query)
        )
    if role_filter in {CustomUser.Role.ADMIN, CustomUser.Role.NORMAL}:
        if role_filter == CustomUser.Role.ADMIN:
            users = users.filter(Q(role=CustomUser.Role.ADMIN) | Q(is_superuser=True))
        else:
            users = users.filter(role=CustomUser.Role.NORMAL, is_superuser=False)

    all_users = CustomUser.objects.all()
    total_users = all_users.count()
    admin_count = all_users.filter(Q(role=CustomUser.Role.ADMIN) | Q(is_superuser=True)).count()
    normal_count = total_users - admin_count

    return render(
        request,
        "accounts/user_list.html",
        {
            "users": users,
            "query": query,
            "role_filter": role_filter,
            "total_users": total_users,
            "admin_count": admin_count,
            "normal_count": normal_count,
        },
    )


@admin_role_required
def user_create(request):
    """Crea un nuevo usuario asignando rol admin o normal."""
    if request.method == "POST":
        form = UserCreateForm(request.POST)
        if form.is_valid():
            user = form.save()
            messages.success(request, f"Usuario '{user.username}' creado correctamente.")
            return redirect("accounts:user_list")
    else:
        form = UserCreateForm()

    return render(
        request,
        "accounts/user_form.html",
        {
            "form": form,
            "page_title": "Crear usuario",
            "submit_label": "Crear usuario",
            "is_edit": False,
        },
    )


@admin_role_required
def user_edit(request, pk):
    """Edita datos, estado, rol y opcionalmente contraseña de un usuario."""
    target = get_object_or_404(CustomUser, pk=pk)
    if target.is_superuser and not request.user.is_superuser:
        return render(request, "403.html", status=403)

    if request.method == "POST":
        form = UserUpdateForm(request.POST, instance=target, request_user=request.user)
        if form.is_valid():
            user = form.save()
            messages.success(request, f"Usuario '{user.username}' actualizado correctamente.")
            return redirect("accounts:user_list")
    else:
        form = UserUpdateForm(instance=target, request_user=request.user)

    return render(
        request,
        "accounts/user_form.html",
        {
            "form": form,
            "target_user": target,
            "page_title": f"Editar usuario: {target.username}",
            "submit_label": "Guardar cambios",
            "is_edit": True,
        },
    )


@admin_role_required
def user_delete(request, pk):
    """Elimina un usuario con confirmación previa y protecciones de seguridad."""
    target = get_object_or_404(CustomUser, pk=pk)
    if target.is_superuser and not request.user.is_superuser:
        return render(request, "403.html", status=403)
    if target.pk == request.user.pk:
        messages.error(request, "No puedes eliminar tu propia cuenta mientras tienes la sesión iniciada.")
        return redirect("accounts:user_list")

    if request.method == "POST":
        username = target.username
        target.delete()
        messages.success(request, f"Usuario '{username}' eliminado correctamente.")
        return redirect("accounts:user_list")

    return render(
        request,
        "accounts/user_confirm_delete.html",
        {"target_user": target},
    )
