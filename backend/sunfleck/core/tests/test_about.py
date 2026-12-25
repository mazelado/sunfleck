from collections.abc import Callable

import pytest
from django.test import Client
from pytest_django.fixtures import Settings

from sunfleck import __version__
from sunfleck.accounts.models import Role
from sunfleck.core.api import release_name
from sunfleck.taxonomy.models import CareDataset

ClientAs = Callable[[Role], Client]


@pytest.mark.django_db
def test_about_shows_the_version_and_where_the_source_is(client_as: ClientAs) -> None:
    CareDataset.objects.all().delete()
    CareDataset.objects.create(version="2026.10.0")

    data = client_as(Role.VIEWER).get("/api/v1/about").json()

    assert data["version"] == __version__
    assert data["release_name"] == release_name(__version__)
    assert data["care_dataset"] == "2026.10.0"
    assert data["source_url"].startswith("https://")
    assert data["release_notes_url"].endswith(f"/releases/tag/v{__version__}")
    assert data["public_url"] is None


@pytest.mark.django_db
def test_about_gives_the_public_address_when_its_set(
    client_as: ClientAs, settings: Settings
) -> None:
    settings.PUBLIC_URL = "https://plants.example.com"

    data = client_as(Role.VIEWER).get("/api/v1/about").json()

    assert data["public_url"] == "https://plants.example.com"


@pytest.mark.django_db
def test_about_needs_sign_in(client: Client) -> None:
    assert client.get("/api/v1/about").status_code == 401


@pytest.mark.parametrize(
    ("version", "name"),
    [
        ("0.4.0", "Dahlia"),
        ("0.4.2", "Dahlia"),
        ("1.0.0", "Jasmine"),
        ("1.3.0", "Monstera"),
        ("1.4.0", "Nasturtium"),
        ("1.5.0", "Orchid"),
        ("1.6.0", "Peony"),
        ("2.0.0", "Quince"),
        ("2.0.3", "Quince"),
        ("2.1.0", "Rose"),
        ("2.2.0", "Sunflower"),
        ("2.3.0", "Tulip"),
        ("2.4.0", "Uvularia"),
        ("2.5.0", "Verbena"),
        ("2.6.0", "Wisteria"),
        ("2.7.0", "Xerochrysum"),
        ("2.8.0", "Yucca"),
        ("2.9.0", "Zinnia"),
        # After Zinnia the alphabet starts again (and 2.10 isn't 2.1, Rose).
        ("2.10.0", "Agave"),
        ("2.11.0", "Begonia"),
        # The next minor version has no name until it's released.
        ("2.12.0", "Calathea"),
        ("2.13.0", None),
    ],
)
def test_release_name_comes_from_the_minor_version(version: str, name: str | None) -> None:
    assert release_name(version) == name


def test_the_released_version_has_its_plant_name() -> None:
    # A new minor version needs its name in RELEASE_NAMES (see docs/development.md, Releasing);
    # 1.1 and 1.2 went without one. Development versions (e.g. 1.4.0.dev0) don't need it yet.
    if "dev" in __version__:
        pytest.skip("a development version")
    assert release_name(__version__) is not None
