"""A calibrated soil sensor's reading in the watering prediction, and dates kept up to date as
the soil dries."""

from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine

from sunfleck.accounts.models import Household
from sunfleck.care import schedules
from sunfleck.care.models import CareSchedule, ScheduleMode
from sunfleck.care.schedules import ScheduleData
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.plugins import PluginInfo, SensorReading, hookimpl, services
from sunfleck.plugins.registry import registry
from sunfleck.sensors import choosing, kinds, tasks
from sunfleck.sensors.models import PlantSensor
from sunfleck.sensors.services import collect_readings, quiet_soil
from sunfleck.sensors.tests.factories import CareReadingFactory, PlantSensorFactory
from sunfleck.taxonomy.models import CareArchetype

# Mid-April: spring.
NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


@pytest.fixture
def monty(household: Household) -> Plant:
    return PlantFactory.create(
        household=household,
        location=LocationFactory.create(site__household=household),
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
    )


def soil_sensor(plant: Plant, value: float | None = None, minutes_ago: int = 10) -> PlantSensor:
    """A soil sensor chosen 90 days ago, reading `value` (None: not read yet)."""
    sensor = PlantSensorFactory.create(
        plant=plant,
        plugin_id="gauge",
        value=value,
        measured_at=NOW - timedelta(minutes=minutes_ago) if value is not None else None,
    )
    PlantSensor.objects.filter(pk=sensor.pk).update(created_at=NOW - timedelta(days=90))
    sensor.refresh_from_db()
    return sensor


def answered(plant: Plant, *answers: tuple[str, float]) -> None:
    """Earlier waterings with an answer, and the soil reading kept with each: watering point
    29% for ("just_right", 28), ("still_wet", 45), ("just_right", 30)."""
    for days_ago, (feedback, value) in zip(range(60, 0, -5), answers, strict=False):
        at = NOW - timedelta(days=days_ago)
        event = CareEventFactory.create(plant=plant, performed_at=at, feedback=feedback)
        CareReadingFactory.create(event=event, value=value, measured_at=at)


CALIBRATED = (("just_right", 28.0), ("still_wet", 45.0), ("just_right", 30.0))


def watering(plant: Plant, last_watered_days_ago: int | None = None) -> CareSchedule:
    """The plant's watering schedule; last watered as long ago as its interval (so it's due
    today), or `last_watered_days_ago`."""
    schedule = schedules.create_schedule(
        plant, ScheduleData(builtin("water").pk, ScheduleMode.PREDICTED)
    )
    days = last_watered_days_ago or schedule.interval_days
    assert days is not None
    CareEventFactory.create(plant=plant, performed_at=NOW - timedelta(days=days))
    return schedules.recalculate(schedule)


def codes(schedule: CareSchedule) -> list[str]:
    return [factor["code"] for factor in schedule.factors]


def soil_factor(schedule: CareSchedule, code: str) -> dict[str, Any]:
    found: dict[str, Any] = next(f for f in schedule.factors if f["code"] == code)
    return found


def set_reading(sensor: PlantSensor, value: float | None, minutes_ago: int = 10) -> None:
    PlantSensor.objects.filter(pk=sensor.pk).update(
        value=value, measured_at=NOW - timedelta(minutes=minutes_ago)
    )


def test_moist_soil_puts_watering_off_until_tomorrow(monty: Plant) -> None:
    sensor = soil_sensor(monty)
    answered(monty, *CALIBRATED)
    schedule = watering(monty)
    assert schedule.next_due == date(2026, 4, 15)

    set_reading(sensor, 42)
    schedule = schedules.recalculate(schedule)

    assert schedule.next_due == date(2026, 4, 16)
    assert soil_factor(schedule, "soil_moist")["details"] == {"value": 42, "watering_point": 29}


def test_dry_soil_makes_watering_due_now(monty: Plant) -> None:
    sensor = soil_sensor(monty)
    answered(monty, *CALIBRATED)
    schedule = watering(monty, last_watered_days_ago=1)
    interval = schedule.interval_days
    assert interval is not None
    assert schedule.next_due == date(2026, 4, 14) + timedelta(interval)

    set_reading(sensor, 20)
    schedule = schedules.recalculate(schedule)

    # Not before half the interval since it was watered yesterday.
    earliest = date(2026, 4, 14) + timedelta(days=round(interval / 2))
    assert schedule.next_due == max(date(2026, 4, 15), earliest)
    assert "soil_dry" in codes(schedule)


def test_a_sensor_still_learning_says_so_and_changes_nothing(monty: Plant) -> None:
    soil_sensor(monty, value=42)
    answered(monty, ("just_right", 28.0))

    schedule = watering(monty)

    assert schedule.next_due == date(2026, 4, 15)
    assert soil_factor(schedule, "soil_learning")["details"] == {"answers": 1, "needed": 3}


def test_an_old_reading_isnt_used(monty: Plant) -> None:
    soil_sensor(monty, value=42, minutes_ago=4 * 60)
    answered(monty, *CALIBRATED)

    schedule = watering(monty)

    assert schedule.next_due == date(2026, 4, 15)
    assert soil_factor(schedule, "soil_sensor_stale")["details"] == {
        "measured_at": "2026-04-15T06:00:00+00:00"
    }


def test_without_a_soil_sensor_theres_no_soil_factor(monty: Plant) -> None:
    PlantSensorFactory.create(plant=monty, kind="temperature")

    schedule = watering(monty)

    assert not [code for code in codes(schedule) if code.startswith("soil")]


def test_recalculating_many_plants_uses_their_soil_sensors(
    monty: Plant, household: Household
) -> None:
    soil_sensor(monty, value=42)
    answered(monty, *CALIBRATED)
    schedule = watering(monty)
    CareSchedule.objects.filter(pk=schedule.pk).update(calculated_on=None)

    schedules.recalculate_out_of_date()

    schedule.refresh_from_db()
    assert schedule.next_due == date(2026, 4, 16)
    assert "soil_moist" in codes(schedule)


def test_choosing_and_learning_again_mark_the_plants_schedules_out_of_date(
    monty: Plant,
) -> None:
    sensor = soil_sensor(monty, value=42)
    schedule = watering(monty)

    choosing.recalibrate(monty, "soil_moisture")
    schedule.refresh_from_db()
    assert schedule.calculated_on is None

    schedules.recalculate(schedule)
    sensor.delete()
    schedule.refresh_from_db()
    assert schedule.calculated_on is None


# --- Crossing the watering point ----------------------------------------------------------------


class Gauge:
    """A fake sensor plugin, answering with `readings`."""

    def __init__(self) -> None:
        self.readings: dict[str, float | None] = {}

    @hookimpl
    def read_sensors(self, sensor_ids: list[str]) -> list[SensorReading]:
        return [
            SensorReading(id, self.readings[id], NOW - timedelta(minutes=1))
            for id in sensor_ids
            if id in self.readings
        ]


@pytest.fixture
def gauge(household: Household) -> Iterator[Gauge]:
    hooks = Gauge()
    registry.add(PluginInfo("gauge", "Gauge", "1", "1"), hooks)
    services.update(household, "gauge", True, {})
    yield hooks
    registry.remove("gauge")


@pytest.mark.parametrize(
    ("before", "after", "crossed"),
    [
        (35.0, 25.0, True),  # moist, now dry
        (25.0, 35.0, True),  # dry, now moist (watered)
        (35.0, 33.0, False),  # still moist
        (25.0, 22.0, False),  # still dry
        (35.0, None, True),  # the sensor became unavailable: the reading stops counting
        (None, 25.0, True),  # and counts again
    ],
)
def test_crossing_the_watering_point_is_noticed(
    monty: Plant, gauge: Gauge, before: float | None, after: float | None, crossed: bool
) -> None:
    sensor = soil_sensor(monty, value=35)
    set_reading(sensor, before, minutes_ago=20)
    answered(monty, *CALIBRATED)
    gauge.readings[sensor.sensor_id] = after

    collected = collect_readings()

    assert collected.crossed == ({monty.pk} if crossed else set())


def test_a_sensor_still_learning_never_crosses(monty: Plant, gauge: Gauge) -> None:
    sensor = soil_sensor(monty, value=35)
    gauge.readings[sensor.sensor_id] = 10

    assert collect_readings().crossed == frozenset()


def test_reading_sensors_moves_the_date_when_the_soil_dries(monty: Plant, gauge: Gauge) -> None:
    sensor = soil_sensor(monty, value=42)
    answered(monty, *CALIBRATED)
    schedule = watering(monty, last_watered_days_ago=1)
    before = schedule.next_due
    gauge.readings[sensor.sensor_id] = 20

    tasks.read_sensors.call_local()

    schedule.refresh_from_db()
    assert schedule.next_due is not None
    assert before is not None
    assert schedule.next_due < before
    assert "soil_dry" in codes(schedule)


def test_a_sensor_that_goes_quiet_stops_deciding_within_the_hour(
    monty: Plant, gauge: Gauge
) -> None:
    sensor = soil_sensor(monty, value=42)
    answered(monty, *CALIBRATED)
    schedule = watering(monty)  # due today by the interval, put off by the moist soil
    assert schedule.next_due == date(2026, 4, 16)
    assert "soil_moist" in codes(schedule)
    # It sends nothing more (Home Assistant is down, or its battery died).
    gauge.readings.pop(sensor.sensor_id, None)

    with time_machine.travel(NOW + timedelta(hours=3, minutes=15), tick=False):
        tasks.read_sensors.call_local()

    schedule.refresh_from_db()
    assert schedule.next_due == date(2026, 4, 15)
    assert "soil_moist" not in codes(schedule)
    assert "soil_sensor_stale" in codes(schedule)


def test_a_quiet_sensor_that_decided_nothing_changes_nothing(monty: Plant) -> None:
    sensor = soil_sensor(monty, value=42)
    answered(monty, *CALIBRATED)
    watering(monty, last_watered_days_ago=1)  # not due yet: the moist soil changed nothing
    set_reading(sensor, 42, minutes_ago=4 * 60)

    assert quiet_soil(NOW) == frozenset()


def test_a_quiet_sensor_is_noticed_once(monty: Plant, gauge: Gauge) -> None:
    sensor = soil_sensor(monty, value=42)
    answered(monty, *CALIBRATED)
    watering(monty)
    set_reading(sensor, 42, minutes_ago=4 * 60)
    assert quiet_soil(NOW) == {monty.pk}

    tasks.read_sensors.call_local()

    # Worked out again without the reading: nothing more to notice.
    assert quiet_soil(NOW) == frozenset()


def test_only_the_soil_sensor_counts(monty: Plant) -> None:
    sensor = soil_sensor(monty, value=42)
    answered(monty, *CALIBRATED)
    watering(monty)
    # A light sensor that went quiet long ago, next to a soil sensor that's still reading.
    PlantSensorFactory.create(plant=monty, kind=kinds.ILLUMINANCE, value=None, measured_at=None)
    set_reading(sensor, 42, minutes_ago=10)

    assert quiet_soil(NOW) == frozenset()
