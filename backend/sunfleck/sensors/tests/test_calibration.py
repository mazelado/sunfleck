"""Learning a soil sensor's watering point from the "How was the soil?" answers."""

from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care.tests.factories import CareEventFactory
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.sensors import kinds
from sunfleck.sensors.models import PlantSensor
from sunfleck.sensors.selectors import calibration
from sunfleck.sensors.tests.factories import CareReadingFactory, PlantSensorFactory

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db

CHOSEN = datetime(2026, 5, 1, tzinfo=UTC)


@pytest.fixture
def plant(household: Household) -> Plant:
    return PlantFactory.create(household=household)


@pytest.fixture
def soil(plant: Plant) -> PlantSensor:
    sensor = PlantSensorFactory.create(plant=plant)
    PlantSensor.objects.filter(pk=sensor.pk).update(created_at=CHOSEN)
    sensor.refresh_from_db()
    return sensor


def answered(plant: Plant, feedback: str, value: float, day: int) -> None:
    """Watering logged with an answer `day` days after the sensor was chosen, and the soil
    reading from just before it."""
    at = CHOSEN + timedelta(days=day)
    event = CareEventFactory.create(plant=plant, performed_at=at, feedback=feedback)
    CareReadingFactory.create(event=event, value=value, measured_at=at - timedelta(minutes=10))


def test_the_watering_point_is_learned_from_the_answers(plant: Plant, soil: PlantSensor) -> None:
    answered(plant, "too_dry", 14, day=3)
    answered(plant, "just_right", 27, day=8)
    answered(plant, "still_wet", 41, day=12)
    answered(plant, "just_right", 29, day=16)

    result = calibration(soil)

    assert result is not None
    assert (result.watering_point, result.answers, result.ready) == (28.0, 4, True)


def test_answers_from_before_the_sensor_was_chosen_dont_count(
    plant: Plant, soil: PlantSensor
) -> None:
    answered(plant, "just_right", 60, day=-5)  # an earlier sensor
    answered(plant, "just_right", 30, day=2)

    result = calibration(soil)

    assert result is not None
    assert result.answers == 1


def test_another_plants_answers_dont_count(household: Household, soil: PlantSensor) -> None:
    answered(PlantFactory.create(household=household), "just_right", 30, day=2)

    result = calibration(soil)

    assert result is not None
    assert result.answers == 0


def test_only_soil_moisture_learns(plant: Plant) -> None:
    air = PlantSensorFactory.create(plant=plant, kind=kinds.TEMPERATURE)

    assert calibration(air) is None


def test_everyone_sees_what_the_answers_say(
    client_as: ClientAs, plant: Plant, soil: PlantSensor
) -> None:
    answered(plant, "too_dry", 40, day=1)
    answered(plant, "still_wet", 20, day=2)
    answered(plant, "just_right", 30, day=3)

    response = client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sensors")

    assert response.json()["items"][0]["calibration"] == {
        "watering_point": 30.0,
        "answers": 3,
        "needed": 3,
        "ready": True,
        "agrees": False,
        "since": "2026-05-01T00:00:00Z",
    }


def test_an_editor_starts_learning_again(
    client_as: ClientAs, plant: Plant, soil: PlantSensor
) -> None:
    for day, value in enumerate([26, 28, 30]):
        answered(plant, "just_right", value, day=day)
    answered(plant, "still_wet", 45, day=4)
    url = f"/api/v1/plants/{plant.pk}/sensors/soil_moisture/recalibrate"

    with time_machine.travel(CHOSEN + timedelta(days=10), tick=False):
        response = client_as(Role.GARDENER).post(url)
    answered(plant, "just_right", 22, day=11)

    assert response.status_code == 200
    assert response.json()["calibration"] == {
        "watering_point": None,
        "answers": 0,
        "needed": 3,
        "ready": False,
        "agrees": True,
        "since": "2026-05-11T00:00:00Z",
    }
    after = client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sensors").json()
    assert after["items"][0]["calibration"]["answers"] == 1
    # The answers stay with the care.
    assert soil.plant.care_events.exclude(feedback="").count() == 5


def test_viewers_cant_start_learning_again(
    client_as: ClientAs, plant: Plant, soil: PlantSensor
) -> None:
    url = f"/api/v1/plants/{plant.pk}/sensors/soil_moisture/recalibrate"

    assert client_as(Role.VIEWER).post(url).status_code == 403
    soil.refresh_from_db()
    assert soil.calibrated_since is None


@pytest.mark.parametrize(
    ("kind", "status", "code"),
    [
        ("temperature", 422, "sensor_not_calibrated"),
        ("humidity", 404, "sensor_not_found"),
        ("soil_salinity", 404, "sensor_kind_not_found"),
    ],
)
def test_only_a_soil_moisture_sensor_starts_learning_again(
    client_as: ClientAs, plant: Plant, kind: str, status: int, code: str
) -> None:
    PlantSensorFactory.create(plant=plant, kind=kinds.TEMPERATURE)

    response: Any = client_as(Role.GARDENER).post(
        f"/api/v1/plants/{plant.pk}/sensors/{kind}/recalibrate"
    )

    assert (response.status_code, response.json()["error"]["code"]) == (status, code)


def test_another_households_sensor_is_not_found(client_as: ClientAs) -> None:
    theirs = PlantSensorFactory.create()

    response = client_as(Role.ADMIN).post(
        f"/api/v1/plants/{theirs.plant.pk}/sensors/soil_moisture/recalibrate"
    )

    assert response.status_code == 404
    theirs.refresh_from_db()
    assert theirs.calibrated_since is None
