"""What's wrong? The symptom guide's signals from a plant's data, and its causes ranked by them."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care.glance import LightLevel
from sunfleck.care.models import CareSchedule, Feedback, ScheduleAdjustment
from sunfleck.care.symptoms import light_signal, plant_signals
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.places.models import Humidity, Location, LocationKind
from sunfleck.places.tests.factories import LocationFactory, WindowFactory
from sunfleck.plants.models import Plant, PlantLight, PlantStatus
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.plugins import DayForecast, SiteConditions
from sunfleck.taxonomy.models import CareArchetype

ClientAs = Callable[[Role], Client]
NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)
TODAY = date(2026, 4, 15)

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


@pytest.fixture
def room(household: Household) -> Location:
    return LocationFactory.create(site__household=household, name="Hall")


def aroid(location: Location, **fields: Any) -> Plant:
    """A tropical aroid (6 to 14 mol/m²/day of light, 13 °C to 32 °C, medium-high humidity),
    added half a year ago."""
    plant = PlantFactory.create(
        household=location.site.household,
        location=location,
        nickname="Monty",
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
        **fields,
    )
    Plant.objects.filter(pk=plant.pk).update(created_at=NOW - timedelta(days=180))
    plant.refresh_from_db()
    return plant


def schedule(plant: Plant, key: str, interval: int) -> CareSchedule:
    """A schedule whose prediction has said every `interval` days since the start of the year."""
    made = CareSchedule.objects.create(
        plant=plant, care_type=builtin(key), started_on=date(2026, 1, 1), interval_days=interval
    )
    ScheduleAdjustment.objects.create(
        schedule=made,
        calculated_at=datetime(2026, 1, 1, tzinfo=UTC),
        interval_days=interval,
        next_due=date(2026, 1, 1),
    )
    return made


def cared(plant: Plant, key: str, *days_ago: int, feedback: str = "") -> None:
    """Care on those days, each followed by a new prediction: due again after the interval."""
    made = CareSchedule.objects.get(plant=plant, care_type=builtin(key))
    for ago in days_ago:
        done = NOW - timedelta(days=ago)
        CareEventFactory.create(
            plant=plant, care_type=builtin(key), performed_at=done, feedback=feedback
        )
        ScheduleAdjustment.objects.create(
            schedule=made,
            calculated_at=done + timedelta(minutes=1),
            interval_days=made.interval_days,
            next_due=done.date() + timedelta(days=made.interval_days or 0),
        )


def window(plant: Plant, direction: str, distance_cm: int) -> None:
    assert plant.location is not None
    PlantLight.objects.create(
        plant=plant,
        light_source=WindowFactory.create(location=plant.location, direction=direction),
        distance_cm=distance_cm,
    )


# --- Signals ----------------------------------------------------------------------------------


def test_soil_answers_and_watering_more_often_than_suggested(room: Location) -> None:
    monty = aroid(room)
    schedule(monty, "water", 9)
    cared(monty, "water", 30, 27, 24, 21, 18)
    cared(monty, "water", 15, 12, 9, feedback=Feedback.STILL_WET)

    found = plant_signals(monty)

    assert found.true["soil_still_wet"].details == {"count": 3, "of": 3}
    assert found.true["watered_often"].details == {"every_days": 3.0, "suggested_days": 9.0}
    assert "soil_too_dry" not in found.true
    assert "watered_late" not in found.true


def test_old_soil_answers_dont_count(room: Location) -> None:
    monty = aroid(room)
    schedule(monty, "water", 9)
    cared(monty, "water", 90, 80, 70, feedback=Feedback.TOO_DRY)

    found = plant_signals(monty)

    assert "soil_too_dry" not in found.true
    assert "soil_too_dry" in found.unchecked


def test_watering_later_than_suggested(room: Location) -> None:
    monty = aroid(room)
    schedule(monty, "water", 5)
    cared(monty, "water", 56, 42, 28, 14, 0)

    assert plant_signals(monty).true["watered_late"].details == {
        "every_days": 14.0,
        "suggested_days": 5.0,
    }


def test_light_against_the_profile(room: Location) -> None:
    dark, sunny = aroid(room), aroid(room)
    window(dark, "N", 300)
    window(sunny, "S", 10)

    assert plant_signals(dark).true["low_light"].details["location"] == "Hall"
    assert "high_light" in plant_signals(sunny).true
    assert {"low_light", "high_light"} <= set(plant_signals(aroid(room)).unchecked)


@pytest.mark.parametrize(
    ("dli", "ideal", "code"),
    [
        # In spring, as the profile says: 6 to 14, ideally 10.
        (5.9, 10.0, "low_light"),
        (6.1, 10.0, None),
        # In winter at 45°, 5.5 is ideal: 5 is enough, though it's under the profile's 6.
        (5.0, 5.5, None),
        (3.2, 5.5, "low_light"),
        # In summer, 13.5 is ideal: 7 is too little, and 15 isn't too much.
        (7.0, 13.5, "low_light"),
        (15.0, 13.5, None),
        # Over its range, but the Light card still says it's good.
        (14.5, 10.0, None),
        (15.5, 10.0, "high_light"),
    ],
)
def test_light_is_compared_with_the_season(
    room: Location, dli: float, ideal: float, code: str | None
) -> None:
    signal = light_signal(aroid(room), LightLevel(dli, ideal))

    assert (signal.code if signal else None) == code


def test_dry_air_and_a_cold_room(room: Location) -> None:
    Location.objects.filter(pk=room.pk).update(humidity=Humidity.LOW, temperature_min_c=8)
    monty = aroid(room)

    found = plant_signals(monty)

    assert found.true["dry_air"].details == {"location": "Hall"}
    assert found.true["cold"].details == {"temperature_c": 8, "limit_c": 13, "location": "Hall"}
    assert "hot" not in found.true


def test_outside_from_the_forecast(room: Location) -> None:
    Location.objects.filter(pk=room.pk).update(kind=LocationKind.OUTDOOR)
    monty = aroid(room)
    forecast = SiteConditions(
        attribution="Test",
        updated_at=NOW,
        days=(DayForecast(date(2026, 4, 16), min_c=9, max_c=20),),
    )

    assert plant_signals(monty, forecast).true["cold"].details == {
        "on": "2026-04-16",
        "temperature_c": 9,
        "limit_c": 13,
    }
    assert {"cold", "hot"} <= set(plant_signals(monty).unchecked)  # no forecast


def test_a_new_plant_but_not_a_cutting(room: Location, household: Household) -> None:
    new = aroid(room, acquired_on=TODAY - timedelta(days=10))
    cutting = aroid(room, acquired_on=TODAY - timedelta(days=10), propagation_method="cutting")

    assert plant_signals(new).true["new_plant"].details == {"days": 10}
    assert "new_plant" not in plant_signals(cutting).true


def test_feeding_not_for_a_long_time_or_too_often(room: Location) -> None:
    hungry, fed = aroid(room), aroid(room)
    schedule(hungry, "fertilize", 30)
    cared(hungry, "fertilize", 75)
    schedule(fed, "fertilize", 30)
    cared(fed, "fertilize", 40, 30, 20, 10)

    assert plant_signals(hungry).true["not_fed"].details == {"days": 75, "suggested_days": 30}
    assert plant_signals(fed).true["fed_often"].details == {"count": 3, "of": 3}
    assert "not_fed" not in plant_signals(fed).true


def test_resting_when_dormant_or_in_winter(room: Location) -> None:
    dormant = aroid(room, status=PlantStatus.DORMANT)

    assert plant_signals(dormant).true["resting"].details == {"dormant": True}
    assert "resting" not in plant_signals(aroid(room)).true
    with time_machine.travel(datetime(2026, 1, 15, 10, tzinfo=UTC), tick=False):
        assert plant_signals(aroid(room)).true["resting"].details == {"dormant": False}


# --- The guide --------------------------------------------------------------------------------


def test_the_list_of_symptoms_for_a_plant(client_as: ClientAs, room: Location) -> None:
    monty = aroid(room)

    body = client_as(Role.VIEWER).get(f"/api/v1/plants/{monty.pk}/symptoms").json()

    assert body["symptoms"][:3] == ["yellow_lower_leaves", "brown_tips", "wilting"]
    assert body["ranking"] is None


def test_causes_ranked_by_the_plants_data(client_as: ClientAs, room: Location) -> None:
    monty = aroid(room)
    window(monty, "N", 300)
    schedule(monty, "water", 9)
    cared(monty, "water", 30, 27, 24, 21, 18)
    cared(monty, "water", 15, 12, 9, feedback=Feedback.STILL_WET)

    body = (
        client_as(Role.VIEWER)
        .get(f"/api/v1/plants/{monty.pk}/symptoms", {"symptom": "yellow_lower_leaves"})
        .json()
    )

    ranking = body["ranking"]
    assert ranking["most_likely"] == "too_much_water"
    assert [cause["key"] for cause in ranking["causes"]] == [
        "too_much_water",
        "too_little_light",
        "settling_in",
        "too_little_water",
        "needs_feeding",
        "old_leaves",
    ]
    assert [signal["code"] for signal in ranking["causes"][0]["signals"]] == [
        "soil_still_wet",
        "watered_often",
    ]
    assert ranking["causes"][0]["signals"][0]["details"] == {"count": 3, "of": 3}
    # No fertilizing schedule: whether it's hungry can't be told.
    assert ranking["unchecked"] == ["not_fed"]


def test_without_data_sunfleck_says_it_cant_tell(client_as: ClientAs, room: Location) -> None:
    monty = aroid(room)

    ranking = (
        client_as(Role.VIEWER)
        .get(f"/api/v1/plants/{monty.pk}/symptoms", {"symptom": "brown_tips"})
        .json()["ranking"]
    )

    assert ranking["most_likely"] is None
    assert ranking["causes"][0]["key"] == "dry_air"
    # No humidity or temperatures for the room, no soil answers, waterings or feeding yet.
    assert set(ranking["unchecked"]) == {
        "dry_air",
        "soil_too_dry",
        "watered_late",
        "fed_often",
        "cold",
    }


def test_an_unknown_symptom(client_as: ClientAs, room: Location) -> None:
    monty = aroid(room)

    response = client_as(Role.VIEWER).get(
        f"/api/v1/plants/{monty.pk}/symptoms", {"symptom": "glowing"}
    )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "symptom_not_found"
