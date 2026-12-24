"""Sensors API: the sensors plugins offer, a plant's or a room's chosen sensors and their daily
summaries.

Everyone in the household can see the sensors; Gardeners and Admins choose them.
"""

import datetime as dt

from django.http import HttpRequest
from ninja import Query, Router, Schema, Status
from ninja.security import django_auth
from pydantic import Field

from sunfleck.accounts.models import Role
from sunfleck.accounts.permissions import require_role
from sunfleck.core.pagination import ListQuery, paginate
from sunfleck.places.models import LocationKind
from sunfleck.places.time import site_today
from sunfleck.plants.models import Plant
from sunfleck.plants.selectors import get_plant
from sunfleck.plants.time import plant_today
from sunfleck.prediction.calibration import MIN_ANSWERS, MIN_KINDS
from sunfleck.sensors import choosing, selectors
from sunfleck.sensors.kinds import AIR_KINDS
from sunfleck.sensors.models import DaySummary, LocationSensor, LocationSensorDay, PlantSensor

router = Router(tags=["sensors"], auth=django_auth)

KIND = (
    "soil_moisture (%), illuminance (lx), temperature (°C) or humidity (%); "
    "more kinds may be added."
)


class CalibrationOut(Schema):
    watering_point: float | None = Field(
        description="The reading at which watering is just right, learned from the "
        '"How was the soil?" answers; none until there are enough of them.'
    )
    answers: int = Field(description="How many answers it's learned from (at most 10).")
    needed: int = Field(
        description=f"How many answers it needs, of at least {MIN_KINDS} different kinds."
    )
    ready: bool = Field(description="Whether there are enough answers for a watering point.")
    agrees: bool = Field(
        description='False when some answers contradict others (a "still wet" reading below '
        'a "too dry" one), so the watering point is uncertain.'
    )
    since: dt.datetime = Field(
        description="Answers from this time on count: when the sensor was chosen, or when it "
        "started learning again."
    )


class DailyLightOut(Schema):
    dli: float = Field(
        description="The average daily light integral, mol/m²/day, converted from lux as for "
        "daylight (under white LED grow lights it reads up to about a third high)."
    )
    days: int = Field(description="How many full days of the last week it's the average of.")


class WeeklyAirOut(Schema):
    value: float | None = Field(
        description="The average that watering predictions use instead of the room's setting, "
        "in the kind's unit, rounded; none until there are enough full days."
    )
    days: int = Field(description="How many full days of the last week there are.")
    needed: int = Field(description="How many full days it needs.")


class PlantSensorOut(Schema):
    kind: str = Field(description=f"What it measures: {KIND}")
    plugin_id: str = Field(description="The plugin it's read through.")
    sensor_id: str = Field(description="The plugin's own id for it.")
    name: str = Field(description="As the plugin named it when it was chosen.")
    value: float | None = Field(
        description="The latest reading, in the kind's unit; none until it's first read, or "
        "while the sensor is unavailable."
    )
    measured_at: dt.datetime | None = Field(description="When the sensor last reported.")
    calibration: CalibrationOut | None = Field(
        description="For soil moisture: what the answers say about when to water."
    )
    daily_light: DailyLightOut | None = Field(
        description="For illuminance: the light it measured over the last week, from days "
        "it was read for at least 20 hours; none with fewer than 3 such days.",
    )
    weekly_air: WeeklyAirOut | None = Field(
        description="For temperature and humidity, indoors: the last week's average, used to "
        "predict watering. None for other kinds, and for plants that aren't indoors.",
    )


def _calibration_out(sensor: PlantSensor) -> CalibrationOut | None:
    calibration = selectors.calibration(sensor)
    if calibration is None:
        return None
    return CalibrationOut(
        watering_point=calibration.watering_point,
        answers=calibration.answers,
        needed=MIN_ANSWERS,
        ready=calibration.ready,
        agrees=calibration.agrees,
        since=sensor.calibrated_since or sensor.created_at,
    )


def _weekly_air_out(sensor: PlantSensor, plant: Plant) -> WeeklyAirOut | None:
    indoor = plant.location is not None and plant.location.kind == LocationKind.INDOOR
    if not indoor or sensor.kind not in AIR_KINDS:
        return None
    days = selectors.air_days([sensor]).get(sensor.pk, {})
    return _week_out(selectors.air_week(sensor.kind, days, plant_today(plant)))


def _week_out(week: selectors.AirWeek) -> WeeklyAirOut:
    return WeeklyAirOut(value=week.value, days=week.days, needed=selectors.AIR_MIN_DAYS)


def _sensor_out(sensor: PlantSensor, plant: Plant) -> PlantSensorOut:
    """The sensor, with what its readings say (`plant`: its plant, already loaded)."""
    light = selectors.daily_lights([sensor], plant_today(plant)).get(sensor.pk)
    return PlantSensorOut(
        kind=sensor.kind,
        plugin_id=sensor.plugin_id,
        sensor_id=sensor.sensor_id,
        name=sensor.name,
        value=sensor.value,
        measured_at=sensor.measured_at,
        calibration=_calibration_out(sensor),
        daily_light=DailyLightOut(dli=light.dli, days=light.days) if light else None,
        weekly_air=_weekly_air_out(sensor, plant),
    )


class LocationSensorOut(Schema):
    kind: str = Field(description="What it measures: temperature (°C) or humidity (%).")
    plugin_id: str = Field(description="The plugin it's read through.")
    sensor_id: str = Field(description="The plugin's own id for it.")
    name: str = Field(description="As the plugin named it when it was chosen.")
    value: float | None = Field(
        description="The latest reading, in the kind's unit; none until it's first read, or "
        "while the sensor is unavailable."
    )
    measured_at: dt.datetime | None = Field(description="When the sensor last reported.")
    weekly_air: WeeklyAirOut = Field(
        description="The last week's average, used to predict watering for the room's plants "
        "that have none of their own."
    )


def _room_sensors_out(sensors: list[LocationSensor], today: dt.date) -> list[LocationSensorOut]:
    days = selectors.air_days(sensors, LocationSensorDay)
    return [
        LocationSensorOut(
            kind=sensor.kind,
            plugin_id=sensor.plugin_id,
            sensor_id=sensor.sensor_id,
            name=sensor.name,
            value=sensor.value,
            measured_at=sensor.measured_at,
            weekly_air=_week_out(selectors.air_week(sensor.kind, days.get(sensor.pk, {}), today)),
        )
        for sensor in sensors
    ]


class PlantSensorsOut(Schema):
    items: list[PlantSensorOut] = Field(description="By kind; at most one of each.")
    count: int = Field(description="How many sensors the plant has, across all pages.")
    plugin_on: bool = Field(
        description="Whether a plugin that offers sensors is on for the household."
    )
    room: list[LocationSensorOut] = Field(
        description="The sensors of the room it's in, by kind. Used where the plant has none of "
        "its own of that kind with enough readings; they're changed on the room."
    )


@router.get("/plants/{plant_id}/sensors", response=PlantSensorsOut)
def list_plant_sensors(
    request: HttpRequest, plant_id: int, query: Query[ListQuery]
) -> PlantSensorsOut:
    """The plant's chosen sensors, with their latest readings."""
    household = require_role(request, Role.VIEWER).household
    plant = get_plant(household, plant_id)
    sensors, count = paginate(selectors.plant_sensors(plant), query)
    return PlantSensorsOut(
        items=[_sensor_out(sensor, plant) for sensor in sensors],
        count=count,
        plugin_on=selectors.plugin_on(household),
        room=_room_sensors_out(
            list(selectors.room_sensors(plant.location)) if plant.location else [],
            plant_today(plant),
        ),
    )


class ChoicesQuery(ListQuery):
    kind: str | None = Field(default=None, description="Only sensors of this kind.")


class SensorChoiceOut(Schema):
    plugin_id: str
    sensor_id: str = Field(description="The plugin's own id for it.")
    name: str
    kind: str = Field(description=KIND)


class SensorChoicesOut(Schema):
    items: list[SensorChoiceOut] = Field(description="By name.")
    count: int = Field(description="How many sensors there are to choose from.")


@router.get("/sensors/choices", response=SensorChoicesOut)
def list_sensor_choices(request: HttpRequest, query: Query[ChoicesQuery]) -> SensorChoicesOut:
    """The sensors the plugins that are on can read, for choosing one for a plant. Each plugin
    is asked now; one that fails is left out, and its error shown on its settings page."""
    household = require_role(request, Role.GARDENER).household
    choices = selectors.sensor_choices(household, query.kind)
    page = choices[query.offset : query.offset + query.limit]
    return SensorChoicesOut(
        items=[
            SensorChoiceOut(
                plugin_id=choice.plugin_id,
                sensor_id=choice.sensor_id,
                name=choice.name,
                kind=choice.kind,
            )
            for choice in page
        ],
        count=len(choices),
    )


class SensorIn(Schema):
    plugin_id: str = Field(max_length=64, description="As in the sensor choices.")
    sensor_id: str = Field(max_length=255, description="As in the sensor choices.")


@router.put("/plants/{plant_id}/sensors/{kind}", response=PlantSensorOut)
def choose_plant_sensor(
    request: HttpRequest, plant_id: int, kind: str, data: SensorIn
) -> PlantSensorOut:
    """Choose the plant's sensor of this kind, from the sensor choices. Choosing another
    sensor than the plant has replaces it, and its daily summaries start afresh."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    sensor = choosing.choose_sensor(plant, kind, data.plugin_id, data.sensor_id)
    return _sensor_out(sensor, plant)


@router.delete("/plants/{plant_id}/sensors/{kind}", response={204: None})
def remove_plant_sensor(request: HttpRequest, plant_id: int, kind: str) -> Status[None]:
    """Stop reading the plant's sensor of this kind, and forget its daily summaries."""
    household = require_role(request, Role.GARDENER).household
    choosing.remove_sensor(get_plant(household, plant_id), kind)
    return Status(204, None)


@router.post("/plants/{plant_id}/sensors/{kind}/recalibrate", response=PlantSensorOut)
def recalibrate_plant_sensor(request: HttpRequest, plant_id: int, kind: str) -> PlantSensorOut:
    """Start learning the soil moisture sensor's watering point again, from answers given from
    now on: e.g. after repotting. Only for soil moisture sensors."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    sensor = choosing.recalibrate(plant, kind)
    return _sensor_out(sensor, plant)


class SensorDayOut(Schema):
    # Not `date: date`: the field's name would hide the type.
    date: dt.date = Field(description="The plant's local day.")
    low: float
    high: float
    mean: float = Field(description="The average of the day's readings.")
    last: float = Field(description="The day's last reading.")
    count: int = Field(description="How many readings there were that day.")


def _day_out(day: DaySummary) -> SensorDayOut:
    return SensorDayOut(
        date=day.date, low=day.low, high=day.high, mean=day.mean, last=day.last, count=day.count
    )


class SensorDaysOut(Schema):
    items: list[SensorDayOut] = Field(description="The newest first.")
    count: int = Field(description="How many days there are, across all pages.")


@router.get("/plants/{plant_id}/sensors/{kind}/days", response=SensorDaysOut)
def list_sensor_days(
    request: HttpRequest, plant_id: int, kind: str, query: Query[ListQuery]
) -> SensorDaysOut:
    """A summary of the sensor's readings for each day, the newest first."""
    household = require_role(request, Role.VIEWER).household
    sensor = choosing.get_sensor(get_plant(household, plant_id), kind)
    days, count = paginate(selectors.sensor_days(sensor), query)
    return SensorDaysOut(items=[_day_out(day) for day in days], count=count)


# --- A room's sensors -------------------------------------------------------------------------


class LocationSensorsOut(Schema):
    items: list[LocationSensorOut] = Field(description="By kind; at most one of each.")
    count: int = Field(description="How many sensors the room has, across all pages.")
    plugin_on: bool = Field(
        description="Whether a plugin that offers sensors is on for the household."
    )


@router.get("/locations/{location_id}/sensors", response=LocationSensorsOut)
def list_location_sensors(
    request: HttpRequest, location_id: int, query: Query[ListQuery]
) -> LocationSensorsOut:
    """The room's air sensors, shared by the plants in it, with their latest readings."""
    household = require_role(request, Role.VIEWER).household
    location = choosing.get_room(household, location_id)
    sensors, count = paginate(selectors.room_sensors(location), query)
    return LocationSensorsOut(
        items=_room_sensors_out(list(sensors), site_today(location.site)),
        count=count,
        plugin_on=selectors.plugin_on(household),
    )


@router.put("/locations/{location_id}/sensors/{kind}", response=LocationSensorOut)
def choose_location_sensor(
    request: HttpRequest, location_id: int, kind: str, data: SensorIn
) -> LocationSensorOut:
    """Choose an indoor room's temperature or humidity sensor, from the sensor choices, for all
    the plants in it. A plant's own sensor still wins. Choosing another sensor than the room
    has replaces it, and its daily summaries start afresh."""
    household = require_role(request, Role.GARDENER).household
    location = choosing.get_room(household, location_id)
    sensor = choosing.choose_room_sensor(location, kind, data.plugin_id, data.sensor_id)
    return _room_sensors_out([sensor], site_today(location.site))[0]


@router.delete("/locations/{location_id}/sensors/{kind}", response={204: None})
def remove_location_sensor(request: HttpRequest, location_id: int, kind: str) -> Status[None]:
    """Stop reading the room's sensor of this kind, and forget its daily summaries."""
    household = require_role(request, Role.GARDENER).household
    choosing.remove_room_sensor(choosing.get_room(household, location_id), kind)
    return Status(204, None)


@router.get("/locations/{location_id}/sensors/{kind}/days", response=SensorDaysOut)
def list_location_sensor_days(
    request: HttpRequest, location_id: int, kind: str, query: Query[ListQuery]
) -> SensorDaysOut:
    """A summary of the room sensor's readings for each day, the newest first."""
    household = require_role(request, Role.VIEWER).household
    sensor = choosing.get_room_sensor(choosing.get_room(household, location_id), kind)
    days, count = paginate(selectors.room_sensor_days(sensor), query)
    return SensorDaysOut(items=[_day_out(day) for day in days], count=count)
