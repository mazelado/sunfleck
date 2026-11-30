"""Measured light: a light sensor's last week, as a daily light integral."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.prediction.light import measured_dli
from sunfleck.sensors import kinds
from sunfleck.sensors.models import PlantSensor
from sunfleck.sensors.selectors import DailyLight, daily_lights
from sunfleck.sensors.tests.factories import PlantSensorFactory, SensorDayFactory

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db

TODAY = date(2026, 4, 15)


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(datetime(2026, 4, 15, 10, tzinfo=UTC), tick=False):
        yield


@pytest.fixture
def plant(household: Household) -> Plant:
    return PlantFactory.create(household=household)


@pytest.fixture
def light(plant: Plant) -> PlantSensor:
    return PlantSensorFactory.create(plant=plant, kind=kinds.ILLUMINANCE, value=900.0)


def day(sensor: PlantSensor, days_ago: int, mean: float, count: int = 96) -> None:
    SensorDayFactory.create(
        sensor=sensor,
        date=TODAY - timedelta(days=days_ago),
        low=0,
        high=mean * 4,
        mean=mean,
        last=0,
        count=count,
    )


def test_lux_becomes_a_daily_light_integral_as_for_daylight() -> None:
    # 1,000 lx all day: 18.5 µmol/m²/s, for 86,400 seconds.
    assert measured_dli(1000) == pytest.approx(1.5984)
    assert measured_dli(-3) == 0


def test_the_last_weeks_full_days_are_averaged(light: PlantSensor) -> None:
    day(light, 1, 3000)
    day(light, 2, 4000)
    day(light, 7, 5000)

    assert daily_lights([light], TODAY) == {light.pk: DailyLight(dli=6.4, days=3)}


def test_today_and_older_days_dont_count(light: PlantSensor) -> None:
    day(light, 0, 9000)  # today isn't over
    day(light, 8, 9000)  # more than a week ago
    for days_ago in (1, 2, 3):
        day(light, days_ago, 1000)

    assert daily_lights([light], TODAY)[light.pk] == DailyLight(dli=1.6, days=3)


def test_days_read_for_less_than_20_hours_dont_count(light: PlantSensor) -> None:
    # A sensor that only reports when its value changes misses the dark night hours, which
    # would make its average too bright.
    day(light, 1, 1000, count=80)
    day(light, 2, 1000, count=96)
    day(light, 3, 8000, count=79)
    day(light, 4, 1000, count=90)

    assert daily_lights([light], TODAY)[light.pk].days == 3


def test_fewer_than_three_full_days_say_nothing(light: PlantSensor) -> None:
    day(light, 1, 3000)
    day(light, 2, 3000)

    assert daily_lights([light], TODAY) == {}


def test_only_light_sensors_measure_light(plant: Plant) -> None:
    soil = PlantSensorFactory.create(plant=plant)
    for days_ago in (1, 2, 3):
        day(soil, days_ago, 40)

    assert daily_lights([soil], TODAY) == {}


def test_everyone_sees_the_light_measured(
    client_as: ClientAs, plant: Plant, light: PlantSensor
) -> None:
    for days_ago in (1, 2, 3, 4):
        day(light, days_ago, 2500)

    body = client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sensors").json()

    assert body["items"][0]["daily_light"] == {"dli": 4.0, "days": 4}
