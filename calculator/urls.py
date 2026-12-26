from django.urls import path

from . import views

app_name = "calculator"

urlpatterns = [
    path("basica/", views.basic_calculator, name="basic"),
    path("cientifica/", views.scientific_calculator, name="scientific"),
]
