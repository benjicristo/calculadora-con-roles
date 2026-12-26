from django import forms
from django.contrib.auth import password_validation
from django.contrib.auth.forms import AuthenticationForm, UserCreationForm

from .models import CustomUser


class CustomAuthenticationForm(AuthenticationForm):
    """Formulario de inicio de sesión estilizado para modo oscuro."""

    username = forms.CharField(
        label="Usuario",
        widget=forms.TextInput(
            attrs={
                "class": "form-control",
                "placeholder": "Ingresa tu usuario",
                "autocomplete": "username",
                "autofocus": True,
            }
        ),
    )
    password = forms.CharField(
        label="Contraseña",
        strip=False,
        widget=forms.PasswordInput(
            attrs={
                "class": "form-control",
                "placeholder": "Ingresa tu contraseña",
                "autocomplete": "current-password",
            }
        ),
    )


class UserCreateForm(UserCreationForm):
    """Formulario para crear usuarios desde el panel propio."""

    class Meta(UserCreationForm.Meta):
        model = CustomUser
        fields = ("username", "email", "first_name", "last_name", "role", "is_active")
        labels = {
            "username": "Usuario",
            "email": "Correo electrónico",
            "first_name": "Nombre",
            "last_name": "Apellido",
            "role": "Rol",
            "is_active": "Cuenta activa",
        }
        widgets = {
            "username": forms.TextInput(attrs={"class": "form-control", "placeholder": "ej. juan_perez"}),
            "email": forms.EmailInput(attrs={"class": "form-control", "placeholder": "usuario@correo.com"}),
            "first_name": forms.TextInput(attrs={"class": "form-control", "placeholder": "Nombre"}),
            "last_name": forms.TextInput(attrs={"class": "form-control", "placeholder": "Apellido"}),
            "role": forms.Select(attrs={"class": "form-control"}),
            "is_active": forms.CheckboxInput(attrs={"class": "form-checkbox"}),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["password1"].label = "Contraseña"
        self.fields["password2"].label = "Confirmar contraseña"
        self.fields["password1"].widget.attrs.update(
            {"class": "form-control", "placeholder": "Mínimo 8 caracteres"}
        )
        self.fields["password2"].widget.attrs.update(
            {"class": "form-control", "placeholder": "Repite la contraseña"}
        )


class UserUpdateForm(forms.ModelForm):
    """Formulario para editar usuarios y opcionalmente cambiar su contraseña."""

    new_password = forms.CharField(
        label="Nueva contraseña (opcional)",
        required=False,
        strip=False,
        widget=forms.PasswordInput(
            attrs={
                "class": "form-control",
                "placeholder": "Deja vacío para mantener la actual",
                "autocomplete": "new-password",
            }
        ),
        help_text="Si ingresas una contraseña, reemplazará la contraseña actual del usuario.",
    )

    class Meta:
        model = CustomUser
        fields = ("username", "email", "first_name", "last_name", "role", "is_active")
        labels = {
            "username": "Usuario",
            "email": "Correo electrónico",
            "first_name": "Nombre",
            "last_name": "Apellido",
            "role": "Rol",
            "is_active": "Cuenta activa",
        }
        widgets = {
            "username": forms.TextInput(attrs={"class": "form-control"}),
            "email": forms.EmailInput(attrs={"class": "form-control"}),
            "first_name": forms.TextInput(attrs={"class": "form-control"}),
            "last_name": forms.TextInput(attrs={"class": "form-control"}),
            "role": forms.Select(attrs={"class": "form-control"}),
            "is_active": forms.CheckboxInput(attrs={"class": "form-checkbox"}),
        }

    def __init__(self, *args, request_user=None, **kwargs):
        super().__init__(*args, **kwargs)
        self.request_user = request_user

    def clean_role(self):
        role = self.cleaned_data["role"]
        if (
            self.request_user
            and self.instance.pk == self.request_user.pk
            and role != CustomUser.Role.ADMIN
            and not self.instance.is_superuser
        ):
            raise forms.ValidationError("No puedes quitarte a ti mismo el rol de Administrador.")
        if self.instance.is_superuser:
            return CustomUser.Role.ADMIN
        return role

    def clean_is_active(self):
        is_active = self.cleaned_data["is_active"]
        if self.request_user and self.instance.pk == self.request_user.pk and not is_active:
            raise forms.ValidationError("No puedes desactivar tu propia cuenta mientras tienes la sesión iniciada.")
        return is_active

    def clean_new_password(self):
        new_password = self.cleaned_data.get("new_password")
        if new_password:
            password_validation.validate_password(new_password, user=self.instance)
        return new_password

    def save(self, commit=True):
        user = super().save(commit=False)
        new_password = self.cleaned_data.get("new_password")
        if new_password:
            user.set_password(new_password)
        if commit:
            user.save()
        return user
