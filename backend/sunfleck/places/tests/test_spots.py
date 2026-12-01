"""Finding the best spot for a plant, or a wish, by estimated light through the year."""

from collections.abc import Callable
from datetime import time
from typing import Any

import pytest
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.tests.factories import HouseholdFactory
from sunfleck.places.models import LightSource, Location, LocationKind, Site
from sunfleck.places.tests.factories import LocationFactory, SiteFactory, WindowFactory
from sunfleck.plants.models import Plant, PlantLight, Wish
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import CareArchetype

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db


@pytest.fixture
def site(household: Household) -> Site:
    return SiteFactory.create(household=household)  # Amsterdam


def _room(site: Site, name: str, direction: str | None = None) -> Location:
    room = LocationFactory.create(site=site, name=name)
    if direction:
        WindowFactory.create(location=room, direction=direction)
    return room


@pytest.fixture
def home(site: Site) -> dict[str, Location]:
    rooms = {
        "Bedroom": _room(site, "Bedroom", "S"),
        "Kitchen": _room(site, "Kitchen", "E"),
        "Hallway": _room(site, "Hallway", "N"),
        "Landing": _room(site, "Landing", "NW"),
        "Office": _room(site, "Office"),
        "Box room": _room(site, "Box room"),  # no light estimate
    }
    LightSource.objects.create(
        location=rooms["Office"],
        kind="grow_light",
        name="Shelf light",
        ppfd=200,
        on_time=time(7),
        off_time=time(21),
    )
    return rooms


def _monty(household: Household, hallway: Location) -> Plant:
    """A tropical aroid (ideal 10 mol/m²/day) half a metre from the hallway's north window."""
    plant = PlantFactory.create(
        household=household,
        location=hallway,
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
    )
    PlantLight.objects.create(plant=plant, light_source=hallway.light_sources.get(), distance_cm=50)
    return plant


def test_the_best_spots_for_a_plant_compared_with_its_own(
    client_as: ClientAs, household: Household, home: dict[str, Location]
) -> None:
    monty = _monty(household, home["Hallway"])

    answer = client_as(Role.VIEWER).get(f"/api/v1/plants/{monty.pk}/spots").json()

    # Good all year by the south window; the grow light in 2 seasons; the east window a bit low
    # all year. The landing (north-west) is low all year: left out. So is the spot it's in now.
    assert [
        (item["location_name"], item["kind"], item["good_seasons"]) for item in answer["items"]
    ] == [
        ("Bedroom", "window", 4),
        ("Office", "grow_light", 2),
        ("Kitchen", "window", 0),
    ]
    bedroom = answer["items"][0]
    assert (bedroom["direction"], bedroom["compared_to_now"]) == ("S", 4.5)
    assert answer["items"][1]["light_name"] == "Shelf light"
    assert answer["current"]["location_name"] == "Hallway"
    assert answer["current"]["good_seasons"] == 0
    assert (answer["care_profile"], answer["count"]) == ("Tropical aroid", 3)
    # Rooms with a light estimate, the box room aside.
    assert answer["rooms"] == 5
    assert answer["site_id"] == home["Hallway"].site_id


def test_windows_are_compared_at_the_plants_own_distance(
    client_as: ClientAs, household: Household, home: dict[str, Location]
) -> None:
    monty = _monty(household, home["Hallway"])
    PlantLight.objects.filter(plant=monty).update(distance_cm=200)

    answer = client_as(Role.VIEWER).get(f"/api/v1/plants/{monty.pk}/spots").json()

    # Two metres from any window is dim all year: only the grow light is left.
    assert [item["location_name"] for item in answer["items"]] == ["Office"]


def test_a_plant_outdoors_is_compared_with_spots_outdoors(
    client_as: ClientAs, household: Household, site: Site, home: dict[str, Location]
) -> None:
    sunny = LocationFactory.create(
        site=site, name="Patio", kind=LocationKind.OUTDOOR, exposure="full_sun"
    )
    shady = LocationFactory.create(
        site=site, name="North bed", kind=LocationKind.OUTDOOR, exposure="shade"
    )
    tomato = PlantFactory.create(
        household=household,
        location=shady,
        care_profile=CareArchetype.objects.get(key="fruiting_vegetable"),
    )

    answer = client_as(Role.VIEWER).get(f"/api/v1/plants/{tomato.pk}/spots").json()

    assert [item["location_name"] for item in answer["items"]] == [sunny.name]
    assert answer["items"][0]["kind"] == "outdoor"
    assert answer["current"]["location_name"] == "North bed"


def test_where_a_wish_would_do_well(
    client_as: ClientAs,
    household: Household,
    home: dict[str, Location],
    django_assert_max_num_queries: Any,
) -> None:
    wish = Wish.objects.create(
        household=household,
        name="Monstera",
        taxon=CareArchetype.objects.get(key="tropical_aroid").taxa.filter(rank="species").first(),
    )
    viewer = client_as(Role.VIEWER)

    # However many rooms there are.
    with django_assert_max_num_queries(10):
        answer = viewer.get(f"/api/v1/wishlist/{wish.pk}/spots").json()

    # Before buying it: no spot now, and nothing to compare with. A metre from the windows, as
    # usual: the grow light is good in 2 seasons, the south window a bit low all year, and the
    # others low (left out).
    assert answer["current"] is None
    assert [item["location_name"] for item in answer["items"]] == ["Office", "Bedroom"]
    assert all(item["compared_to_now"] is None for item in answer["items"])


def test_without_a_care_profile_there_is_nothing_to_compare_with(
    client_as: ClientAs, household: Household, home: dict[str, Location]
) -> None:
    plant = PlantFactory.create(household=household)
    wish = Wish.objects.create(household=household, name="Something green")
    viewer = client_as(Role.VIEWER)

    for url in (f"/api/v1/plants/{plant.pk}/spots", f"/api/v1/wishlist/{wish.pk}/spots"):
        answer = viewer.get(url).json()
        assert (answer["care_profile"], answer["items"], answer["count"]) == (None, [], 0)


def test_other_households_plants_and_wishes_arent_found(client_as: ClientAs) -> None:
    other = HouseholdFactory.create()
    plant = PlantFactory.create(household=other)
    wish = Wish.objects.create(household=other, name="Theirs")
    viewer = client_as(Role.VIEWER)

    assert viewer.get(f"/api/v1/plants/{plant.pk}/spots").status_code == 404
    assert viewer.get(f"/api/v1/wishlist/{wish.pk}/spots").status_code == 404
