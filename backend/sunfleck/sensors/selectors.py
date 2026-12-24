"""Reading sensors: the ones plugins offer to choose from, and a plant's chosen sensors with
their daily summaries (see docs/STYLE_GUIDE.md: selectors read, services change)."""

from collections import defaultdict
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from django.db.models import QuerySet
from django.utils import timezone

from sunfleck.accounts.models import Household
from sunfleck.places.models import Location
from sunfleck.plants.models import Plant
from sunfleck.plugins import SensorChoice
from sunfleck.plugins import services as plugin_services
from sunfleck.plugins.registry import registry
from sunfleck.prediction.calibration import MIN_ANSWERS, Answer, Calibration, calibrate
from sunfleck.prediction.engine import Factor, Soil
from sunfleck.prediction.light import measured_dli
from sunfleck.sensors import kinds
from sunfleck.sensors.kinds import KINDS
from sunfleck.sensors.models import (
    CareReading,
    LocationSensor,
    LocationSensorDay,
    PlantSensor,
    Sensor,
    SensorDay,
)

HOOK = "sensor_choices"

# Measured light: the average of the last week's full days. A day counts if the sensor was read
# for at least 20 hours of it (every 15 minutes): the night's darkness must be in the average,
# so a sensor that only reports when its value changes, or a day with gaps, is left out.
LIGHT_DAYS = 7
LIGHT_MIN_DAYS = 3
LIGHT_MIN_READINGS = 80

# Measured air: the average of the last week's full days, rounded so that a small change from day
# to day doesn't change the prediction. A day needs only enough readings to tell the day from
# the night, as a battery sensor may report every hour or two.
AIR_DAYS = 7
AIR_MIN_DAYS = 3
# shortcut: a guess, check it with a real sensor that reports only when its value changes.
AIR_MIN_READINGS = 12
AIR_STEPS = {kinds.TEMPERATURE: 1, kinds.HUMIDITY: 5}  # °C, %

# A soil reading older than this isn't used by the predictions: the sensor may have stopped
# reporting, or been taken out of the pot.
SOIL_READING_MAX_AGE = timedelta(hours=3)


@dataclass(frozen=True)
class Choice:
    """A sensor a plugin that's on offers, for choosing one for a plant."""

    plugin_id: str
    sensor_id: str
    name: str
    kind: str


def plugin_on(household: Household) -> bool:
    """Whether a plugin that offers sensors is on for the household."""
    return plugin_services.any_enabled(household, HOOK)


def sensor_choices(household: Household, kind: str | None = None) -> list[Choice]:
    """The sensors the plugins that are on offer (of one kind, if given), by name.

    A plugin that fails is left out, and the registry keeps its error for the Admin. Items
    that aren't a SensorChoice, and kinds Sunfleck doesn't know, are left out; a sensor a
    plugin lists twice is offered once.
    """
    choices: dict[tuple[str, str], Choice] = {}
    for answer in registry.call(HOOK, household, expect=list):
        for item in answer.result:
            if not isinstance(item, SensorChoice) or item.kind not in KINDS:
                continue
            if kind is not None and item.kind != kind:
                continue
            key = (answer.plugin_id, item.id)
            choices.setdefault(key, Choice(answer.plugin_id, item.id, item.name, item.kind))
    return sorted(
        choices.values(),
        key=lambda choice: (choice.name.casefold(), choice.plugin_id, choice.sensor_id),
    )


def find_choice(household: Household, kind: str, plugin_id: str, sensor_id: str) -> Choice | None:
    """The plugin's sensor with this id, if it's among the current choices of this kind."""
    return next(
        (
            choice
            for choice in sensor_choices(household, kind)
            if (choice.plugin_id, choice.sensor_id) == (plugin_id, sensor_id)
        ),
        None,
    )


def plant_sensors(plant: Plant) -> QuerySet[PlantSensor]:
    """The plant's chosen sensors, by kind (at most one of each)."""
    return PlantSensor.objects.filter(plant=plant).order_by("kind")


def plant_sensor(plant: Plant, kind: str) -> PlantSensor | None:
    """The plant's sensor of this kind, if one is chosen."""
    return PlantSensor.objects.filter(plant=plant, kind=kind).first()


def room_sensors(location: Location) -> QuerySet[LocationSensor]:
    """The room's chosen sensors, by kind (at most one of each)."""
    return LocationSensor.objects.filter(location=location).order_by("kind")


def room_sensor_days(sensor: LocationSensor) -> QuerySet[LocationSensorDay]:
    """The room sensor's daily summaries, the newest first."""
    return LocationSensorDay.objects.filter(sensor=sensor).order_by("-date")


def sensor_days(sensor: PlantSensor) -> QuerySet[SensorDay]:
    """The sensor's daily summaries, the newest first (one a day, so the date is unique)."""
    return SensorDay.objects.filter(sensor=sensor).order_by("-date")


def calibrations(sensors: Iterable[PlantSensor]) -> dict[int, Calibration]:
    """What each plant's "How was the soil?" answers say about its soil moisture sensor, by
    sensor id (other kinds are left out), in one query for all of them. Only readings since
    the sensor was chosen, or since it started learning again, count: an earlier sensor, or
    the same one before repotting, read differently."""
    soil = [sensor for sensor in sensors if sensor.kind == kinds.SOIL_MOISTURE]
    if not soil:
        return {}
    # A plant has at most one sensor of each kind.
    since = {sensor.plant_id: sensor.calibrated_since or sensor.created_at for sensor in soil}
    rows = (
        CareReading.objects.filter(
            event__plant_id__in=since,
            kind=kinds.SOIL_MOISTURE,
            measured_at__gte=min(since.values()),
        )
        .exclude(event__feedback="")
        .order_by("event__plant_id", "event__performed_at", "event_id")
        .values_list("event__plant_id", "event__feedback", "value", "measured_at")
    )
    answers: dict[int, list[Answer]] = defaultdict(list)
    for plant_id, feedback, value, measured_at in rows:
        if measured_at >= since[plant_id]:
            answers[plant_id].append(Answer(feedback, value))
    return {sensor.pk: calibrate(answers[sensor.plant_id]) for sensor in soil}


def calibration(sensor: PlantSensor) -> Calibration | None:
    """What the answers say about one sensor (see `calibrations`); None unless soil moisture."""
    return calibrations([sensor]).get(sensor.pk)


def soil_reading(
    sensor: PlantSensor | None, calibrated: Calibration | None, now: datetime
) -> tuple[Soil | None, Factor | None]:
    """The plant's soil reading for the watering prediction, from its soil moisture sensor
    and what the answers say about it: the reading and watering point when it's calibrated
    and the reading is recent, or else a factor saying why it isn't used (still learning, or
    no recent reading). Nothing without a soil sensor."""
    if sensor is None or calibrated is None:
        return None, None
    if calibrated.watering_point is None:
        return None, Factor(
            "soil_learning", details={"answers": calibrated.answers, "needed": MIN_ANSWERS}
        )
    if not _recent(sensor, now) or sensor.value is None:
        at = sensor.measured_at.isoformat() if sensor.measured_at else None
        return None, Factor("soil_sensor_stale", details={"measured_at": at})
    return Soil(sensor.value, calibrated.watering_point), None


def watering_side(sensor: PlantSensor, watering_point: float | None, now: datetime) -> bool | None:
    """Whether the soil is at or below the plant's watering point (True) or still moist
    (False); None when the reading isn't used. A change in this moves the watering date."""
    if watering_point is None or sensor.value is None or not _recent(sensor, now):
        return None
    return sensor.value <= watering_point


def _recent(sensor: PlantSensor, now: datetime) -> bool:
    return sensor.measured_at is not None and now - sensor.measured_at <= SOIL_READING_MAX_AGE


@dataclass(frozen=True)
class DailyLight:
    """The light a light sensor measured, as a daily light integral (mol/m²/day)."""

    dli: float
    # How many full days of the last week it's the average of.
    days: int


def daily_lights(sensors: Iterable[PlantSensor], today: date) -> dict[int, DailyLight]:
    """The light each illuminance sensor measured over the last week's full days (not today,
    which isn't over), by sensor id, in one query; left out with fewer than 3 full days.
    `today` is the plant's (each sensor's days are in its plant's time zone)."""
    light = [sensor for sensor in sensors if sensor.kind == kinds.ILLUMINANCE]
    if not light:
        return {}
    days = SensorDay.objects.filter(
        sensor__in=light,
        count__gte=LIGHT_MIN_READINGS,
        date__gte=today - timedelta(days=LIGHT_DAYS),
        date__lt=today,
    ).values_list("sensor_id", "mean")
    means: dict[int, list[float]] = defaultdict(list)
    for sensor_id, mean in days:
        means[sensor_id].append(mean)
    return {
        sensor_id: DailyLight(round(measured_dli(sum(found) / len(found)), 1), len(found))
        for sensor_id, found in means.items()
        if len(found) >= LIGHT_MIN_DAYS
    }


@dataclass(frozen=True)
class AirWeek:
    """The last week's average of an air temperature (°C) or humidity (%) sensor."""

    # None until there are enough full days.
    value: float | None
    # How many full days of the last week there are.
    days: int


def air_days(
    sensors: Iterable[Sensor], model: type[SensorDay | LocationSensorDay] = SensorDay
) -> dict[int, dict[date, float]]:
    """The recent full days of these sensors that measure air (others are left out): each
    day's average, by sensor id, in one query. For `air_week`. `model`: where their
    days are, so plants' and rooms' sensors are asked for apart."""
    air = [sensor for sensor in sensors if sensor.kind in kinds.AIR_KINDS]
    if not air:
        return {}
    # A day more than needed: the plant's today can be the day before UTC's.
    since = timezone.now().date() - timedelta(days=AIR_DAYS + 1)
    rows = model._default_manager.filter(
        sensor_id__in=[sensor.pk for sensor in air], count__gte=AIR_MIN_READINGS, date__gte=since
    ).values_list("sensor_id", "date", "mean")
    days: dict[int, dict[date, float]] = defaultdict(dict)
    for sensor_id, on, mean in rows:
        days[sensor_id][on] = mean
    return dict(days)


def air_week(kind: str, days: Mapping[date, float], today: date) -> AirWeek:
    """What the sensor measured over the last week, not counting today, which isn't over.
    `days` comes from `air_days`; `today` is the plant's."""
    means = [mean for on, mean in days.items() if 0 < (today - on).days <= AIR_DAYS]
    if len(means) < AIR_MIN_DAYS:
        return AirWeek(None, len(means))
    step = AIR_STEPS[kind]
    return AirWeek(round(sum(means) / len(means) / step) * step, len(means))
