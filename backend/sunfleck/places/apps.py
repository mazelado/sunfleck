from django.apps import AppConfig


class PlacesConfig(AppConfig):
    name = "sunfleck.places"
    label = "places"

    def ready(self) -> None:
        from sunfleck.places import time  # noqa: F401 - connects its signal receivers
