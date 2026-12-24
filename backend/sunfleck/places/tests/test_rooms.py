"""Adding several rooms at once, and which locations have a light estimate."""

import json
from collections.abc import Callable
from datetime import time
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.places.models import Location, LocationKind, Site
from sunfleck.places.tests.factories import LocationFactory, SiteFactory, WindowFactory

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db


def send(client: Client, method: str, url: str, data: dict[str, Any]) -> Any:
    return client.generic(method, url, json.dumps(data), content_type="application/json")


@pytest.fixture
def site(household: Household) -> Site:
    return SiteFactory.create(household=household)


def test_a_gardener_adds_several_rooms_with_their_windows(client_as: ClientAs, site: Site) -> None:
    rooms = [
        {"name": "Kitchen", "direction": "E"},
        {"name": "Hallway"},
        {"name": "Balcony", "kind": "outdoor", "exposure": "part_shade"},
    ]

    answer = send(
        client_as(Role.GARDENER),
        "POST",
        f"/api/v1/sites/{site.pk}/locations/several",
        {"rooms": rooms},
    )

    assert answer.status_code == 201
    kitchen, hallway, balcony = answer.json()
    assert [room["name"] for room in (kitchen, hallway, balcony)] == [
        "Kitchen",
        "Hallway",
        "Balcony",
    ]
    assert [(light["kind"], light["direction"]) for light in kitchen["light_sources"]] == [
        ("window", "E")
    ]
    # A window's direction, or a spot's sun, is enough for an estimate.
    assert (kitchen["light_estimate"], hallway["light_estimate"], balcony["light_estimate"]) == (
        True,
        False,
        True,
    )


def test_all_or_none(client_as: ClientAs, site: Site) -> None:
    rooms = [
        {"name": "Kitchen", "direction": "E"},
        {"name": "Patio", "kind": "outdoor", "direction": "S"},
    ]

    answer = send(
        client_as(Role.GARDENER),
        "POST",
        f"/api/v1/sites/{site.pk}/locations/several",
        {"rooms": rooms},
    )

    assert answer.json()["error"]["code"] == "outdoor_window"
    assert not Location.objects.exists()


@pytest.mark.parametrize("count", [0, 13])
def test_between_one_and_twelve_at_once(client_as: ClientAs, site: Site, count: int) -> None:
    rooms = [{"name": f"Room {n}"} for n in range(count)]

    answer = send(
        client_as(Role.GARDENER),
        "POST",
        f"/api/v1/sites/{site.pk}/locations/several",
        {"rooms": rooms},
    )

    assert answer.status_code == 422
    assert not Location.objects.exists()


def test_viewers_and_other_households_cant_add_rooms(client_as: ClientAs, site: Site) -> None:
    other = SiteFactory.create()
    body = {"rooms": [{"name": "Kitchen"}]}

    viewer = send(
        client_as(Role.VIEWER), "POST", f"/api/v1/sites/{site.pk}/locations/several", body
    )
    elsewhere = send(
        client_as(Role.GARDENER), "POST", f"/api/v1/sites/{other.pk}/locations/several", body
    )

    assert viewer.status_code == 403
    assert elsewhere.status_code == 404
    assert not Location.objects.exists()


def test_which_locations_have_a_light_estimate(
    client_as: ClientAs, site: Site, django_assert_max_num_queries: Any
) -> None:
    window = LocationFactory.create(site=site, name="A window")
    window.light_sources.create(kind="window", direction="S")
    LocationFactory.create(site=site, name="B no direction").light_sources.create(kind="window")
    off = LocationFactory.create(site=site, name="C window not in use")
    off.light_sources.create(kind="window", direction="S", enabled=False)
    LocationFactory.create(site=site, name="D grow light").light_sources.create(
        kind="grow_light", ppfd=200, on_time=time(7), off_time=time(21)
    )
    LocationFactory.create(site=site, name="E grow light, hours unknown").light_sources.create(
        kind="grow_light", ppfd=200
    )
    LocationFactory.create(site=site, name="F bed", kind=LocationKind.OUTDOOR, exposure="full_sun")
    LocationFactory.create(site=site, name="G bed, sun unknown", kind=LocationKind.OUTDOOR)

    viewer = client_as(Role.VIEWER)
    # However many locations: no query per location.
    with django_assert_max_num_queries(8):
        sites = viewer.get("/api/v1/sites").json()

    estimates = {item["name"]: item["light_estimate"] for item in sites[0]["locations"]}
    assert estimates == {
        "A window": True,
        "B no direction": False,
        "C window not in use": False,
        "D grow light": True,
        "E grow light, hours unknown": False,
        "F bed": True,
        "G bed, sun unknown": False,
    }


def test_a_room_can_be_added_with_its_window(client_as: ClientAs, site: Site) -> None:
    client = client_as(Role.GARDENER)
    url = f"/api/v1/sites/{site.pk}/locations"

    study = send(
        client,
        "POST",
        url,
        {"name": "Study", "kind": "indoor", "humidity": "low", "direction": "W"},
    )
    patio = send(client, "POST", url, {"name": "Patio", "kind": "outdoor", "direction": "W"})

    assert study.status_code == 201
    assert [light["direction"] for light in study.json()["light_sources"]] == ["W"]
    assert (study.json()["humidity"], study.json()["light_estimate"]) == ("low", True)
    assert patio.json()["error"]["code"] == "outdoor_window"
    assert patio.json()["error"]["details"]["field"] == "direction"
    assert not Location.objects.filter(name="Patio").exists()


@time_machine.travel("2026-01-15 12:00Z")
def test_a_rooms_light_now_is_for_the_season_there(client_as: ClientAs, site: Site) -> None:
    room = LocationFactory.create(site=site)
    east = WindowFactory.create(location=room, direction="E")
    WindowFactory.create(location=room, direction="N", enabled=False)
    balcony = LocationFactory.create(site=site, kind=LocationKind.OUTDOOR, exposure="full_sun")
    client = client_as(Role.VIEWER)

    def light() -> dict[int, float | None]:
        [home] = client.get("/api/v1/sites").json()
        return {found["id"]: found["light_now"] for found in home["locations"]}

    winter = light()
    [source] = client.get(f"/api/v1/locations/{room.pk}/light").json()[:1]
    # Only the window in use counts, in the season it is there.
    assert winter[room.pk] == source["dli"]["winter"]
    site.latitude = -33.87
    site.save()
    summer = light()
    assert (summer[room.pk] or 0) > (winter[room.pk] or 0)
    assert (summer[balcony.pk] or 0) > (winter[balcony.pk] or 0)
    east.enabled = False
    east.save()
    assert light()[room.pk] is None
