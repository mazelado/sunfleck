"""Collecting sensor readings from plugins, and keeping the soil's with care.

Every 15 minutes the worker asks each plugin that's on for a household for the current
readings of the sensors chosen from it (`read_sensors`), once per household and plugin
however many plants and rooms share a sensor. Each plant's and each room's sensor keeps the
latest reading, and its day's summary (in their time zone) takes it in.
"""

import logging
import math
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from itertools import chain

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from sunfleck.accounts.models import Household
from sunfleck.care.models import CareEvent, CareSchedule
from sunfleck.plugins.registry import registry
from sunfleck.plugins.services import remembering
from sunfleck.plugins.types import SensorReading
from sunfleck.sensors import kinds, selectors
from sunfleck.sensors.models import (
    CareReading,
    DaySummary,
    LocationSensor,
    LocationSensorDay,
    PlantSensor,
    SensorDay,
)

logger = logging.getLogger(__name__)

READ_HOOK = "read_sensors"
# A reading older than this (e.g. from a sensor whose battery ran out) is still shown as the
# latest one, with its age, but left out of the daily summary: it belongs to another time.
SUMMARY_MAX_AGE = timedelta(hours=3)
# The soil reading kept with watering must be from the hour before it.
CARE_READING_MAX_AGE = timedelta(hours=1)


type AnySensor = PlantSensor | LocationSensor


@dataclass(frozen=True)
class Collected:
    """What one round of reading sensors did."""

    sensors: int  # plants' and rooms' sensors that got a new reading
    days: int  # daily summaries that took one in
    # Plants whose soil crossed their watering point (either way), or whose soil reading
    # started or stopped counting, including by going quiet (`quiet_soil`): their watering is
    # due on another day now.
    crossed: frozenset[int] = frozenset()


def _is_valid(item: object) -> bool:
    """Whether a plugin's answer is a reading Sunfleck can keep."""
    if not isinstance(item, SensorReading):
        return False
    if not isinstance(item.measured_at, datetime) or timezone.is_naive(item.measured_at):
        return False
    value = item.value
    if value is None:
        return True
    return isinstance(value, int | float) and not isinstance(value, bool) and math.isfinite(value)


def _read(household: Household, plugin_id: str, sensor_ids: list[str]) -> dict[str, SensorReading]:
    """The plugin's readings of these sensors, by id. Nothing if it's off or fails."""
    asked = set(sensor_ids)
    readings: dict[str, SensorReading] = {}
    for answer in registry.call_one(
        READ_HOOK, household, plugin_id, expect=list, sensor_ids=sensor_ids
    ):
        for item in answer.result:
            if _is_valid(item) and item.id in asked:
                readings[item.id] = item
    return readings


def _sensors_by_household() -> dict[Household, dict[str, list[AnySensor]]]:
    implementers = registry.implementers(READ_HOOK)
    plants = (
        PlantSensor.objects.filter(plugin_id__in=implementers)
        .select_related("plant__household", "plant__location__site")
        .order_by("plant__household_id", "pk")
    )
    rooms = (
        LocationSensor.objects.filter(plugin_id__in=implementers)
        .select_related("location__site__household")
        .order_by("location__site__household_id", "pk")
    )
    grouped: dict[Household, dict[str, list[AnySensor]]] = defaultdict(lambda: defaultdict(list))
    for sensor in chain[AnySensor](plants, rooms):
        grouped[sensor.household][sensor.plugin_id].append(sensor)
    return grouped


def _add_to_day(day: DaySummary, value: float) -> None:
    day.mean = (day.mean * day.count + value) / (day.count + 1)
    day.low, day.high = min(day.low, value), max(day.high, value)
    day.last = value
    day.count += 1


def _summarize[D: (SensorDay, LocationSensorDay)](
    model: type[D], readings: list[tuple[AnySensor, date, float]]
) -> int:
    """Add each value to its sensor's summary of that day; how many summaries changed."""
    if not readings:
        return 0
    existing = {
        (day.sensor_id, day.date): day
        for day in model._default_manager.filter(
            sensor__in=[sensor.pk for sensor, _, _ in readings],
            date__in={day for _, day, _ in readings},
        )
    }
    changed: dict[tuple[int, date], D] = {}
    created: dict[tuple[int, date], D] = {}
    for sensor, on, value in readings:
        key = (sensor.pk, on)
        day = existing.get(key) or created.get(key)
        if day is None:
            created[key] = model(
                sensor_id=sensor.pk, date=on, low=value, high=value, mean=value, last=value, count=1
            )
        else:
            _add_to_day(day, value)
            if key in existing:
                changed[key] = day
    model._default_manager.bulk_update(changed.values(), ["low", "high", "mean", "last", "count"])
    model._default_manager.bulk_create(created.values())
    return len(changed) + len(created)


def collect_readings() -> Collected:
    """Read every chosen sensor from its plugin, if that's on for the plant's household, and
    keep the readings that are newer than the ones kept.

    One `read_sensors` call per household and plugin, with the distinct ids chosen from it. A
    plugin that fails is left out (and its error kept for its settings page); the others are
    still read.
    """
    now = timezone.now()
    updated: list[PlantSensor] = []
    updated_rooms: list[LocationSensor] = []
    # Each soil sensor's watering point, and where its reading stood before this round.
    sides: dict[int, tuple[float | None, bool | None]] = {}
    by_household = _sensors_by_household()
    calibrated = selectors.calibrations(
        sensor
        for by_plugin in by_household.values()
        for each in by_plugin.values()
        for sensor in each
        if isinstance(sensor, PlantSensor)
    )
    to_summarize: list[tuple[AnySensor, date, float]] = []
    with remembering():
        for household, by_plugin in by_household.items():
            for plugin_id, sensors in by_plugin.items():
                sensor_ids = sorted({sensor.sensor_id for sensor in sensors})
                readings = _read(household, plugin_id, sensor_ids)
                for sensor in sensors:
                    reading = readings.get(sensor.sensor_id)
                    if reading is None or (
                        sensor.measured_at and reading.measured_at <= sensor.measured_at
                    ):
                        continue  # nothing new: a reading is counted once
                    if isinstance(sensor, LocationSensor):
                        updated_rooms.append(sensor)
                    else:
                        updated.append(sensor)
                        calibration = calibrated.get(sensor.pk)
                        if calibration is not None:
                            point = calibration.watering_point
                            side = selectors.watering_side(sensor, point, now)
                            sides[sensor.pk] = (point, side)
                    sensor.value = reading.value
                    sensor.measured_at = reading.measured_at
                    if reading.value is not None and now - reading.measured_at <= SUMMARY_MAX_AGE:
                        on = reading.measured_at.astimezone(sensor.zone).date()
                        to_summarize.append((sensor, on, float(reading.value)))
    with transaction.atomic():
        PlantSensor.objects.bulk_update(updated, ["value", "measured_at"])
        LocationSensor.objects.bulk_update(updated_rooms, ["value", "measured_at"])
        days = _summarize(
            SensorDay, [each for each in to_summarize if isinstance(each[0], PlantSensor)]
        ) + _summarize(
            LocationSensorDay,
            [each for each in to_summarize if isinstance(each[0], LocationSensor)],
        )
    crossed = frozenset(
        sensor.plant_id
        for sensor in updated
        if sensor.pk in sides
        and selectors.watering_side(sensor, sides[sensor.pk][0], now) != sides[sensor.pk][1]
    )
    return Collected(
        sensors=len(updated) + len(updated_rooms), days=days, crossed=crossed | quiet_soil(now)
    )


# The factors a soil reading leaves on a watering schedule when it moved the date.
SOIL_DECISIONS = ("soil_moist", "soil_dry")


def quiet_soil(now: datetime) -> frozenset[int]:
    """Plants whose watering date a soil reading moved, but whose reading no longer counts:
    the sensor went quiet (Home Assistant is down, the plugin was turned off, a battery died),
    so it sent nothing new to notice. Their watering is due on another day now.

    Found from what the schedules say, not from the last round, so a round the worker missed
    doesn't hide it. One query.
    """
    rows = (
        CareSchedule.objects.filter(
            Q(plant__sensors__measured_at__lt=now - selectors.SOIL_READING_MAX_AGE)
            | Q(plant__sensors__measured_at=None)
            | Q(plant__sensors__value=None),
            plant__sensors__kind=kinds.SOIL_MOISTURE,
            care_type__counts_as_watering=True,
            enabled=True,
        )
        .exclude(calculated_on=None)
        .values_list("plant_id", "factors")
    )
    return frozenset(
        plant_id
        for plant_id, factors in rows
        if any(factor.get("code") in SOIL_DECISIONS for factor in factors)
    )


def keep_soil_reading(event: CareEvent) -> CareReading | None:
    """Keep the plant's latest soil moisture reading with a watering that has a "How was the
    soil?" answer, if the reading is from the hour before it; the reading kept, if any.

    Only the stored reading is used: no plugin is asked. When the event is corrected, a
    reading that no longer fits it (the answer was removed, or the time moved) goes; one that
    still fits stays as it was.
    """
    readings = CareReading.objects.filter(event=event, kind=kinds.SOIL_MOISTURE)
    if not (event.feedback and event.care_type.counts_as_watering):
        readings.delete()
        return None
    since = event.performed_at - CARE_READING_MAX_AGE
    kept = readings.first()
    if kept and since <= kept.measured_at <= event.performed_at:
        return kept
    sensor = PlantSensor.objects.filter(
        plant_id=event.plant_id,
        kind=kinds.SOIL_MOISTURE,
        value__isnull=False,
        measured_at__gte=since,
        measured_at__lte=event.performed_at,
    ).first()
    if sensor is None or sensor.value is None or sensor.measured_at is None:
        readings.delete()
        return None
    reading, _ = CareReading.objects.update_or_create(
        event=event,
        kind=kinds.SOIL_MOISTURE,
        defaults={"value": sensor.value, "measured_at": sensor.measured_at},
    )
    return reading
