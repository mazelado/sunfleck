"""Measured air: a week of temperature and humidity in an indoor plant's watering."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care import schedules
from sunfleck.care.models import CareSchedule, ScheduleMode
from sunfleck.care.schedules import ScheduleData
from sunfleck.care.tests.factories import builtin
from sunfleck.places.models import LocationKind
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.sensors import kinds
from sunfleck.sensors.models import PlantSensor, SensorDay
from sunfleck.sensors.selectors import AirWeek, air_days, air_week
from sunfleck.sensors.tests.factories import PlantSensorFactory, SensorDayFactory
from sunfleck.taxonomy.models import CareArchetype

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db

NOW = datetime(2026, 1, 15, 10, tzinfo=UTC)
TODAY = date(2026, 1, 15)


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


def make_plant(household: Household, **location: Any) -> Plant:
    return PlantFactory.create(
        household=household,
        location=LocationFactory.create(site__household=household, **location),
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
    )


@pytest.fixture
def monty(household: Household) -> Plant:
    return make_plant(household, temperature_min_c=18, temperature_max_c=22, humidity="medium")


def air_sensor(plant: Plant, kind: str, *means: float, count: int = 96) -> PlantSensor:
    """A sensor with a day's average for yesterday, the day before, and so on."""
    sensor = PlantSensorFactory.create(plant=plant, kind=kind, name=f"Shelf {kind}")
    for days_ago, mean in enumerate(means, start=1):
        day(sensor, days_ago, mean, count)
    return sensor


def day(sensor: PlantSensor, days_ago: int, mean: float, count: int = 96) -> None:
    SensorDayFactory.create(
        sensor=sensor, date=TODAY - timedelta(days=days_ago), mean=mean, count=count
    )


def week(sensor: PlantSensor, today: date = TODAY) -> AirWeek:
    return air_week(sensor.kind, air_days([sensor]).get(sensor.pk, {}), today)


def watering(plant: Plant) -> CareSchedule:
    return schedules.recalculate(
        schedules.create_schedule(plant, ScheduleData(builtin("water").pk, ScheduleMode.PREDICTED))
    )


def details(schedule: CareSchedule, code: str) -> dict[str, Any]:
    return next((f["details"] for f in schedule.factors if f["code"] == code), {})


def test_the_last_weeks_full_days_are_averaged_and_rounded(monty: Plant) -> None:
    temperature = air_sensor(monty, kinds.TEMPERATURE, 23.0, 24.0, 24.8)
    humidity = air_sensor(monty, kinds.HUMIDITY, 30.0, 34.0, 35.0)
    day(temperature, 0, 40)  # today isn't over
    day(temperature, 8, 40)  # more than a week ago
    day(temperature, 4, 40, count=11)  # too few readings

    assert week(temperature) == AirWeek(24, 3)
    assert week(humidity) == AirWeek(35, 3)  # to 5%


def test_a_day_counts_from_12_readings_and_3_days_are_needed(monty: Plant) -> None:
    sensor = air_sensor(monty, kinds.TEMPERATURE, 24, 24, count=12)
    assert week(sensor) == AirWeek(None, 2)
    day(sensor, 7, 24, count=12)
    assert week(sensor) == AirWeek(24, 3)


def test_measured_air_replaces_the_rooms_settings(monty: Plant) -> None:
    before = watering(monty)
    assert details(before, "temperature")["temperature_c"] == 20
    interval = before.interval_days  # recalculating changes the schedule itself
    assert interval is not None

    air_sensor(monty, kinds.TEMPERATURE, 26, 26, 26)
    air_sensor(monty, kinds.HUMIDITY, 30, 30, 30)
    after = schedules.recalculate(before)

    assert details(after, "temperature")["temperature_c"] == 26
    assert details(after, "temperature")["sensor"] == "Shelf temperature"
    assert details(after, "humidity") == {
        "percent": 30,
        "estimated": False,
        "likes_humid": True,
        "sensor": "Shelf humidity",
    }
    assert after.interval_days is not None
    assert after.interval_days < interval


def test_with_too_few_days_the_rooms_settings_stay(monty: Plant) -> None:
    schedule = watering(monty)
    factors = schedule.factors
    air_sensor(monty, kinds.TEMPERATURE, 26, 26)

    assert schedules.recalculate(schedule).factors == factors


def test_a_quiet_sensor_gives_way_to_the_rooms_settings(monty: Plant) -> None:
    sensor = air_sensor(monty, kinds.TEMPERATURE, *[26.0] * 7)
    schedule = watering(monty)
    assert "sensor" in details(schedule, "temperature")

    with time_machine.travel(NOW + timedelta(days=5), tick=False):
        schedule = schedules.recalculate(schedule)

    assert SensorDay.objects.filter(sensor=sensor).count() == 7
    assert details(schedule, "temperature")["temperature_c"] == 20
    assert "sensor" not in details(schedule, "temperature")


def test_a_small_change_adds_nothing_to_the_history(monty: Plant) -> None:
    sensor = air_sensor(monty, kinds.TEMPERATURE, 25.8, 26.0, 26.1)
    schedule = watering(monty)
    kept = schedule.adjustments.count()
    day(sensor, 4, 26.4)

    schedules.recalculate(schedule)

    assert schedule.adjustments.count() == kept


def test_outdoors_the_sensors_change_nothing(household: Household) -> None:
    plant = make_plant(household, kind=LocationKind.OUTDOOR)
    schedule = watering(plant)
    factors = schedule.factors
    air_sensor(plant, kinds.TEMPERATURE, 35, 35, 35)
    air_sensor(plant, kinds.HUMIDITY, 20, 20, 20)

    assert schedules.recalculate(schedule).factors == factors


def test_the_air_is_read_once_for_many_plants(
    household: Household, django_assert_num_queries: Any
) -> None:
    plants = [make_plant(household) for _ in range(3)]
    for plant in plants:
        air_sensor(plant, kinds.TEMPERATURE, 24, 24, 24)
    sensors = list(PlantSensor.objects.all())

    with django_assert_num_queries(1):
        assert len(air_days(sensors)) == 3


def test_the_card_says_whether_a_sensor_is_used(
    client_as: ClientAs, household: Household, monty: Plant
) -> None:
    client = client_as(Role.VIEWER)

    def weekly(plant: Plant) -> list[Any]:
        items = client.get(f"/api/v1/plants/{plant.pk}/sensors").json()["items"]
        return [item["weekly_air"] for item in items]

    air_sensor(monty, kinds.HUMIDITY, 42, 42)
    air_sensor(monty, kinds.TEMPERATURE, 24, 24, 24, 24)
    PlantSensorFactory.create(plant=monty)
    assert weekly(monty) == [
        {"value": None, "days": 2, "needed": 3},
        None,  # soil moisture
        {"value": 24, "days": 4, "needed": 3},
    ]

    outside = make_plant(household, kind=LocationKind.OUTDOOR)
    air_sensor(outside, kinds.TEMPERATURE, 24, 24, 24)
    assert weekly(outside) == [None]
