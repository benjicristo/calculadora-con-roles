from functools import wraps

from django.contrib.auth.decorators import login_required
from django.shortcuts import render


def admin_role_required(view_func):
    """Permite el acceso únicamente a usuarios con rol admin o superusuario."""

    @login_required
    @wraps(view_func)
    def _wrapped_view(request, *args, **kwargs):
        if not request.user.is_admin_role:
            return render(request, "403.html", status=403)
        return view_func(request, *args, **kwargs)

    return _wrapped_view
