"""A room's air sensors: choosing them, reading them, and the watering of the room's plants."""

import json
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
from sunfleck.places.models import Location, LocationKind
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.plugins import PluginInfo, SensorChoice, SensorReading, hookimpl, services
from sunfleck.plugins.registry import registry
from sunfleck.sensors import kinds
from sunfleck.sensors.models import LocationSensor, LocationSensorDay, PlantSensor, SensorDay
from sunfleck.sensors.services import Collected, collect_readings
from sunfleck.sensors.tests.factories import (
    LocationSensorDayFactory,
    LocationSensorFactory,
    PlantSensorFactory,
    SensorDayFactory,
)
from sunfleck.taxonomy.models import CareArchetype

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db

NOW = datetime(2026, 1, 15, 10, tzinfo=UTC)
TODAY = date(2026, 1, 15)
AIR = "sensor.room_temperature"
OTHER_AIR = "sensor.shelf_temperature"


class Gauge:
    """A fake plugin with two temperature sensors."""

    def __init__(self) -> None:
        self.asked: list[list[str]] = []

    @hookimpl
    def sensor_choices(self) -> list[SensorChoice]:
        return [SensorChoice(each, f"Name of {each}", "temperature") for each in (AIR, OTHER_AIR)]

    @hookimpl
    def read_sensors(self, sensor_ids: list[str]) -> list[SensorReading]:
        self.asked.append(sensor_ids)
        return [SensorReading(each, 21.5, NOW) for each in sensor_ids]


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


@pytest.fixture
def gauge(household: Household) -> Iterator[Gauge]:
    hooks = Gauge()
    registry.add(PluginInfo("gauge", "Gauge", "1", "1"), hooks)
    services.update(household, "gauge", True, {})
    yield hooks
    registry.remove("gauge")


@pytest.fixture
def room(household: Household) -> Location:
    return LocationFactory.create(
        site__household=household, temperature_min_c=18, temperature_max_c=22, humidity="medium"
    )


def make_plant(room: Location) -> Plant:
    return PlantFactory.create(
        household=room.site.household,
        location=room,
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
    )


def measured(room: Location, mean: float, days: int = 3, **sensor: Any) -> LocationSensor:
    chosen = LocationSensorFactory.create(location=room, **sensor)
    for days_ago in range(1, days + 1):
        LocationSensorDayFactory.create(
            sensor=chosen, date=TODAY - timedelta(days=days_ago), mean=mean
        )
    return chosen


def own(plant: Plant, mean: float, days: int = 3) -> PlantSensor:
    chosen = PlantSensorFactory.create(plant=plant, kind=kinds.TEMPERATURE, name="Cabinet")
    for days_ago in range(1, days + 1):
        SensorDayFactory.create(sensor=chosen, date=TODAY - timedelta(days=days_ago), mean=mean)
    return chosen


def watering(plant: Plant) -> CareSchedule:
    return schedules.create_schedule(
        plant, ScheduleData(builtin("water").pk, ScheduleMode.PREDICTED)
    )


def air(plant: Plant) -> tuple[float, str | None]:
    """The temperature the plant's watering uses now, and the sensor that measured it."""
    plant = Plant.objects.get(pk=plant.pk)
    details = next(
        factor["details"]
        for schedule in schedules.schedules_for(plant)
        for factor in schedule.factors
        if factor["code"] == "temperature"
    )
    return details["temperature_c"], details.get("sensor")


def send(client: Client, method: str, room: Location, kind: str, sensor_id: str = AIR) -> Any:
    return client.generic(
        method,
        f"/api/v1/locations/{room.pk}/sensors/{kind}",
        json.dumps({"plugin_id": "gauge", "sensor_id": sensor_id}),
        content_type="application/json",
    )


# --- Which number wins ------------------------------------------------------------------------


def test_every_plant_in_the_room_uses_its_sensor(room: Location) -> None:
    plants = [make_plant(room) for _ in range(2)]
    for plant in plants:
        watering(plant)
        assert air(plant) == (20, None)

    sensor = measured(room, 27)
    room_air = (27, "Living room temperature")
    # Choosing it marked the schedules out of date, but its days came after.
    sensor.save()

    assert [air(plant) for plant in plants] == [room_air, room_air]

    sensor.delete()
    assert [air(plant) for plant in plants] == [(20, None), (20, None)]


def test_a_plants_own_sensor_wins_once_it_has_enough_days(room: Location) -> None:
    measured(room, 27)
    plant, starting = make_plant(room), make_plant(room)
    own(plant, 16)
    own(starting, 16, days=2)
    for each in (plant, starting):
        watering(each)

    assert air(plant) == (16, "Cabinet")
    assert air(starting) == (27, "Living room temperature")


def test_a_plant_that_moves_uses_its_new_rooms_sensor(household: Household, room: Location) -> None:
    measured(room, 27)
    other = LocationFactory.create(site=room.site)
    measured(other, 16, name="Bedroom temperature")
    plant = make_plant(room)
    watering(plant)
    assert air(plant) == (27, "Living room temperature")

    plant.location = other
    plant.save()

    assert air(plant) == (16, "Bedroom temperature")


def test_room_sensors_are_read_once_for_many_plants(
    room: Location, django_assert_num_queries: Any
) -> None:
    measured(room, 27)
    counts = []
    for number in (1, 4):
        plants = [make_plant(room) for _ in range(number)]
        with django_assert_num_queries(4):
            # last care, the plants' sensors, their rooms' sensors, and the days of those
            histories = schedules.load_histories([plant.pk for plant in plants])
        counts.append(len(histories.room_air[room.pk]))
    assert counts == [1, 1]


# --- Reading ----------------------------------------------------------------------------------


def test_a_rooms_sensor_is_read_with_its_plants(room: Location, gauge: Gauge) -> None:
    plant = make_plant(room)
    ours = LocationSensorFactory.create(
        location=room, plugin_id="gauge", sensor_id=AIR, value=None, measured_at=None
    )
    PlantSensorFactory.create(
        plant=plant, kind=kinds.TEMPERATURE, plugin_id="gauge", sensor_id=AIR, measured_at=None
    )

    assert collect_readings() == Collected(sensors=2, days=2)
    assert collect_readings() == Collected(sensors=0, days=0)  # nothing new

    assert gauge.asked[0] == [AIR]  # once for both
    ours.refresh_from_db()
    assert (ours.value, ours.measured_at) == (21.5, NOW)
    day = LocationSensorDay.objects.get()
    assert (day.sensor, day.date, day.mean, day.count) == (ours, TODAY, 21.5, 1)
    assert SensorDay.objects.count() == 1


def test_a_rooms_day_is_in_its_sites_time_zone(household: Household, gauge: Gauge) -> None:
    # 14 hours ahead of UTC: already tomorrow there.
    room = LocationFactory.create(site__household=household, site__timezone="Pacific/Kiritimati")
    LocationSensorFactory.create(
        location=room, plugin_id="gauge", sensor_id=AIR, value=None, measured_at=None
    )

    collect_readings()

    assert LocationSensorDay.objects.get().date == TODAY + timedelta(days=1)


# --- Choosing ---------------------------------------------------------------------------------


def test_choosing_changing_and_removing_a_rooms_sensor(
    client_as: ClientAs, room: Location, gauge: Gauge
) -> None:
    client = client_as(Role.GARDENER)

    body = send(client, "PUT", room, "temperature").json()
    assert body == {
        "kind": "temperature",
        "plugin_id": "gauge",
        "sensor_id": AIR,
        "name": f"Name of {AIR}",
        "value": None,
        "measured_at": None,
        "weekly_air": {"value": None, "days": 0, "needed": 3},
    }
    first = LocationSensor.objects.get()
    LocationSensorDayFactory.create(sensor=first)

    send(client, "PUT", room, "temperature")  # the same one: its days are kept
    assert LocationSensorDay.objects.count() == 1
    assert send(client, "PUT", room, "temperature", OTHER_AIR).status_code == 200
    assert LocationSensor.objects.get().sensor_id == OTHER_AIR
    assert LocationSensorDay.objects.count() == 0

    assert send(client, "DELETE", room, "temperature").status_code == 204
    assert not LocationSensor.objects.exists()
    assert send(client, "DELETE", room, "temperature").status_code == 404


@pytest.mark.parametrize("kind", ["soil_moisture", "illuminance"])
def test_soil_moisture_and_light_cant_be_shared(
    client_as: ClientAs, room: Location, gauge: Gauge, kind: str
) -> None:
    response = send(client_as(Role.ADMIN), "PUT", room, kind)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "sensor_kind_not_shared"


def test_only_indoors(client_as: ClientAs, household: Household, gauge: Gauge) -> None:
    balcony = LocationFactory.create(site__household=household, kind=LocationKind.OUTDOOR)

    response = send(client_as(Role.ADMIN), "PUT", balcony, "temperature")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "sensor_outdoors"


def test_a_room_with_a_sensor_cant_become_outdoor(client_as: ClientAs, room: Location) -> None:
    LocationSensorFactory.create(location=room)

    response = client_as(Role.ADMIN).put(
        f"/api/v1/locations/{room.pk}",
        json.dumps({"name": "Balcony", "kind": "outdoor"}),
        content_type="application/json",
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "location_has_sensors"


def test_viewers_see_but_cant_choose(client_as: ClientAs, room: Location, gauge: Gauge) -> None:
    measured(room, 21)
    client = client_as(Role.VIEWER)

    body = client.get(f"/api/v1/locations/{room.pk}/sensors").json()
    assert (body["count"], body["plugin_on"]) == (1, True)
    assert body["items"][0]["weekly_air"] == {"value": 21, "days": 3, "needed": 3}
    days = client.get(f"/api/v1/locations/{room.pk}/sensors/temperature/days").json()
    assert [day["date"] for day in days["items"]] == ["2026-01-14", "2026-01-13", "2026-01-12"]
    assert send(client, "PUT", room, "temperature").status_code == 403
    assert send(client, "DELETE", room, "temperature").status_code == 403


def test_a_plants_sensors_come_with_its_rooms(client_as: ClientAs, room: Location) -> None:
    measured(room, 21)
    plant = make_plant(room)
    homeless = PlantFactory.create(household=room.site.household)
    client = client_as(Role.VIEWER)

    body = client.get(f"/api/v1/plants/{plant.pk}/sensors").json()

    assert (body["items"], body["count"]) == ([], 0)  # not its own
    assert [sensor["name"] for sensor in body["room"]] == ["Living room temperature"]
    assert client.get(f"/api/v1/plants/{homeless.pk}/sensors").json()["room"] == []
