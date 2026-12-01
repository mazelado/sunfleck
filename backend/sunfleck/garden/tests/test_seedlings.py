"""Hardening off seedlings sown indoors: when to start, and each day's step."""

import json
from collections.abc import Callable
from datetime import UTC, date, datetime
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.garden import seedlings
from sunfleck.garden.models import Sowing
from sunfleck.places.models import FrostSource, Location, Site
from sunfleck.places.tests.factories import LocationFactory, SiteFactory
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import Taxon
from sunfleck.taxonomy.selectors import seedling_rules

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db

# From a last frost on 15 April, tomatoes are planted out from 22 April to 6 May, so hardening
# off starts on 8 April.
START = date(2027, 4, 8)


def on(day: date) -> time_machine.travel:
    return time_machine.travel(datetime(day.year, day.month, day.day, 10, tzinfo=UTC), tick=False)


def send(client: Client, method: str, url: str, data: dict[str, Any]) -> Any:
    return client.generic(method, url, json.dumps(data), content_type="application/json")


@pytest.fixture
def site(household: Household) -> Site:
    household.garden = True
    household.save(update_fields=["garden"])
    return SiteFactory.create(
        household=household,
        last_frost=date(2000, 4, 15),
        first_frost=date(2000, 10, 25),
        frost_source=FrostSource.ESTIMATED,
    )


@pytest.fixture
def windowsill(site: Site) -> Location:
    return LocationFactory.create(site=site)


def _tomatoes(location: Location, **sowing: Any) -> Plant:
    plant = PlantFactory.create(
        household=location.site.household,
        location=location,
        nickname="Tomatoes",
        taxon=Taxon.objects.get(scientific_name="Solanum lycopersicum"),
    )
    fields: dict[str, Any] = {"sown_on": date(2027, 3, 1), "indoors": True, **sowing}
    Sowing.objects.create(plant=plant, **fields)
    return plant


@pytest.mark.parametrize(
    ("day", "hours"),
    [
        (1, (2, 3)),
        (3, (2, 3)),
        # A little longer each day.
        (4, (3, 4)),
        (8, (6, 8)),
        (11, (9, 11)),
        (12, (10, 12)),
        (13, (10, 12)),
        # The last day, and after: all day and night.
        (14, None),
        (20, None),
    ],
)
def test_hours_outside_grow_each_day(day: int, hours: tuple[int, int] | None) -> None:
    rules = seedling_rules()
    assert rules is not None

    assert seedlings.hours_outside(day, rules) == hours


def test_hours_outside_only_grow() -> None:
    rules = seedling_rules()
    assert rules is not None
    hours = [seedlings.hours_outside(day, rules) for day in range(1, 14)]

    assert hours == sorted(hours)  # type: ignore[type-var]


def test_its_time_to_start_from_two_weeks_before_planting_out(windowsill: Location) -> None:
    _tomatoes(windowsill)
    household = windowsill.site.household

    with on(date(2027, 4, 7)):
        before = seedlings.hardening_off(household)
    with on(START):
        start = seedlings.hardening_off(household)
    with on(date(2027, 5, 7)):
        after = seedlings.hardening_off(household)

    assert before == []
    assert [(item.state, item.plant_out.starts_on) for item in start] == [
        ("start", date(2027, 4, 22))
    ]
    # Planting out is over: next year's season isn't these seedlings'.
    assert after == []


def test_once_started_each_day_has_its_step(windowsill: Location) -> None:
    _tomatoes(windowsill, hardening_from=date(2027, 4, 10))

    with on(date(2027, 4, 12)):
        (item,) = seedlings.hardening_off(windowsill.site.household)

    assert (item.state, item.day, item.days, item.hours) == ("hardening", 3, 14, (2, 3))


@pytest.mark.parametrize(
    "sowing",
    [{"indoors": False}, {"planted_out_on": date(2027, 4, 1)}],
)
def test_nothing_to_harden_off_when_sown_outdoors_or_planted_out(
    windowsill: Location, sowing: dict[str, Any]
) -> None:
    _tomatoes(windowsill, **sowing)

    with on(START):
        assert seedlings.hardening_off(windowsill.site.household) == []


def test_nothing_without_the_garden_area(windowsill: Location) -> None:
    _tomatoes(windowsill)
    household = windowsill.site.household
    household.garden = False
    household.save(update_fields=["garden"])

    with on(START):
        assert seedlings.hardening_off(household) == []


def test_today_lists_seedlings_to_harden_off(client_as: ClientAs, windowsill: Location) -> None:
    _tomatoes(windowsill)
    _tomatoes(windowsill, hardening_from=date(2027, 4, 1))

    with on(START):
        answer = client_as(Role.VIEWER).get("/api/v1/hardening-off").json()

    assert answer["count"] == 2
    started = next(item for item in answer["items"] if item["state"] == "hardening")
    assert started | {"plant_id": 0} == {
        "plant_id": 0,
        "nickname": "Tomatoes",
        "state": "hardening",
        "days": 14,
        "day": 8,
        "hours": [6, 8],
        "plant_out_from": "2027-04-22",
        "plant_out_until": "2027-05-06",
        "nights_min_c": 10.0,
    }


def test_a_plants_page_shows_its_hardening_off(client_as: ClientAs, windowsill: Location) -> None:
    plant = _tomatoes(windowsill)

    with on(START):
        answer = client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sowing").json()

    assert answer["hardening_off"]["state"] == "start"


def test_a_gardener_starts_hardening_off_and_can_take_it_back(
    client_as: ClientAs, windowsill: Location
) -> None:
    plant = _tomatoes(windowsill, came_up_on=date(2027, 3, 9))
    url = f"/api/v1/plants/{plant.pk}/sowing/hardening-off"

    with on(START):
        client = client_as(Role.GARDENER)
        started = send(client, "PUT", url, {"hardening_from": "2027-04-08"})
        early = send(client, "PUT", url, {"hardening_from": "2027-03-08"})
        future = send(client, "PUT", url, {"hardening_from": "2027-04-09"})
        undone = send(client, "PUT", url, {"hardening_from": None})
        viewer = send(client_as(Role.VIEWER), "PUT", url, {"hardening_from": None})

    assert started.json()["hardening_from"] == "2027-04-08"
    assert early.json()["error"]["code"] == "hardening_too_early"
    assert future.json()["error"]["code"] == "hardening_in_future"
    assert undone.json()["hardening_from"] is None
    assert viewer.status_code == 403


def test_seedlings_sown_outdoors_arent_hardened_off(
    client_as: ClientAs, windowsill: Location
) -> None:
    plant = _tomatoes(windowsill, indoors=False)

    with on(START):
        answer = send(
            client_as(Role.GARDENER),
            "PUT",
            f"/api/v1/plants/{plant.pk}/sowing/hardening-off",
            {"hardening_from": "2027-04-08"},
        )

    assert answer.json()["error"]["code"] == "sown_outdoors"
