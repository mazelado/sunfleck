"""Too cold or too hot for plants outside: the forecast against each plant's own profile."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Membership, Role
from sunfleck.care.warnings import weather_warnings
from sunfleck.notifications.digest import compose
from sunfleck.notifications.models import NotificationKind
from sunfleck.places.models import Location, LocationKind, Site
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import ContainerMaterial, Plant, PlantStatus
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.plugins import DayForecast, PluginInfo, SiteConditions, hookimpl
from sunfleck.plugins import services as plugin_services
from sunfleck.plugins.registry import registry
from sunfleck.taxonomy.models import CareArchetype

ClientAs = Callable[[Role], Client]
NOW = datetime(2026, 4, 15, 6, 15, tzinfo=UTC)

pytestmark = pytest.mark.django_db

# Tropical aroids take 13 °C to 32 °C (their profile's `min` and `max`).
FORECAST = (
    DayForecast(date(2026, 4, 15), min_c=2, max_c=25),  # today: its low has passed
    DayForecast(date(2026, 4, 16), min_c=9, max_c=28),
    DayForecast(date(2026, 4, 17), min_c=5.5, max_c=35),
    DayForecast(date(2026, 4, 18), min_c=5.5, max_c=40),  # beyond the 3 days looked at for heat
    DayForecast(date(2026, 4, 19), min_c=-2, max_c=40),  # beyond the 3 nights
)


class Weather:
    @hookimpl
    def site_conditions(self, site: Any) -> SiteConditions:
        return SiteConditions(attribution="Test weather", updated_at=NOW, days=FORECAST)


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


@pytest.fixture
def weather(household: Household) -> Iterator[None]:
    registry.add(PluginInfo("weather", "Weather", "1", "1"), Weather())
    plugin_services.update(household, "weather", True, {})
    yield
    registry.remove("weather")


@pytest.fixture
def balcony(household: Household) -> Location:
    return LocationFactory.create(
        site__household=household, site__name="Home", name="Balcony", kind=LocationKind.OUTDOOR
    )


def plant_in(location: Location, nickname: str, **fields: Any) -> Plant:
    fields.setdefault("care_profile", CareArchetype.objects.get(key="tropical_aroid"))
    return PlantFactory.create(
        household=location.site.household, location=location, nickname=nickname, **fields
    )


def forecasts(household: Household) -> dict[int, SiteConditions]:
    return {
        site.pk: Weather().site_conditions(site)
        for site in Site.objects.filter(household=household)
    }


def test_a_plant_outside_in_a_pot_is_warned_of_its_first_cold_and_hot_days(
    household: Household, balcony: Location
) -> None:
    monty = plant_in(balcony, "Monty", container_material=ContainerMaterial.TERRACOTTA)

    warnings = weather_warnings(household, forecasts(household))

    assert [(w.kind, w.plant, w.on, w.temperature_c, w.limit_c) for w in warnings] == [
        ("cold", monty, date(2026, 4, 16), 9, 13),
        ("hot", monty, date(2026, 4, 17), 35, 32),
    ]


def test_plants_in_the_ground_get_only_the_cold_warning(
    household: Household, balcony: Location
) -> None:
    plant_in(balcony, "Bed", container_material=ContainerMaterial.IN_GROUND)

    assert [w.kind for w in weather_warnings(household, forecasts(household))] == ["cold"]


def test_each_plant_against_its_own_profile(household: Household, balcony: Location) -> None:
    # Succulents take 5 °C to 35 °C: a low of 5.5 °C and a high of 35 °C are fine for them.
    plant_in(balcony, "Aloe", care_profile=CareArchetype.objects.get(key="succulent"))

    assert weather_warnings(household, forecasts(household)) == []


def test_no_warnings_for_plants_inside_gone_or_without_a_profile(
    household: Household, balcony: Location
) -> None:
    inside = LocationFactory.create(site=balcony.site, name="Kitchen", kind=LocationKind.INDOOR)
    plant_in(inside, "Indoors")
    plant_in(balcony, "Gone", status=PlantStatus.DECEASED)
    plant_in(balcony, "Unknown", care_profile=None)

    assert weather_warnings(household, forecasts(household)) == []


def test_no_warnings_without_a_forecast(household: Household, balcony: Location) -> None:
    plant_in(balcony, "Monty")

    assert weather_warnings(household, {}) == []


def test_today_shows_them_first_and_they_cant_be_put_aside(
    client_as: ClientAs, balcony: Location, weather: None
) -> None:
    plant_in(balcony, "Monty", container_material=ContainerMaterial.PLASTIC)

    gardener = client_as(Role.GARDENER).get("/api/v1/today").json()
    viewer = client_as(Role.VIEWER).get("/api/v1/today").json()

    cold, hot = gardener["warnings"]
    assert {k: cold[k] for k in ("kind", "on", "temperature_c", "limit_c", "can_put_aside")} == {
        "kind": "cold",
        "on": "2026-04-16",
        "temperature_c": 9.0,
        "limit_c": 13.0,
        "can_put_aside": False,
    }
    assert (hot["kind"], hot["on"]) == ("hot", "2026-04-17")
    assert viewer["warnings"] == []


def test_the_digest_says_which_plants_outside_are_too_cold_or_hot(
    member_of: Callable[[Role], Membership], household: Household, balcony: Location, weather: None
) -> None:
    ada = member_of(Role.GARDENER).user
    plant_in(balcony, "Monty", container_material=ContainerMaterial.PLASTIC)
    plant_in(balcony, "Basil", container_material=ContainerMaterial.IN_GROUND)

    message = compose(ada, household, NotificationKind.DIGEST)
    reminder = compose(ada, household, NotificationKind.REMINDER)

    assert message is not None
    assert (message.title, message.body.split("\n")) == (
        "Plants outside: too cold or too hot",
        [
            "Too cold tonight at Home for Basil and Monty (a low of 9°C).",
            "Too hot on Friday at Home for Monty (a high of 35°C).",
        ],
    )
    assert reminder is None
