"""Choosing a plant's or a room's sensors, and removing them (the services an Editor uses;
collecting readings is in services.py)."""

from typing import ClassVar

from django.db import transaction
from django.db.models import QuerySet
from django.utils import timezone

from sunfleck.accounts.models import Household
from sunfleck.core.errors import ServiceError
from sunfleck.places.models import Location, LocationKind
from sunfleck.plants.models import Plant
from sunfleck.sensors import kinds, selectors
from sunfleck.sensors.kinds import AIR_KINDS, KINDS
from sunfleck.sensors.models import LocationSensor, PlantSensor
from sunfleck.sensors.selectors import Choice


class SensorsError(ServiceError):
    """A rule about sensors was broken."""

    statuses: ClassVar[dict[str, int]] = {
        "sensor_kind_not_found": 404,
        "sensor_not_found": 404,
        "location_not_found": 404,
        "sensor_not_calibrated": 422,
    }


def check_kind(kind: str) -> None:
    """Raises: SensorsError: 404 if Sunfleck doesn't know this kind of sensor."""
    if kind not in KINDS:
        raise SensorsError("sensor_kind_not_found", "Sunfleck doesn't know this kind of sensor.")


def get_sensor(plant: Plant, kind: str) -> PlantSensor:
    """The plant's sensor of this kind.

    Raises:
        SensorsError: 404 if the kind is unknown, or no sensor of it is chosen for the plant.
    """
    check_kind(kind)
    sensor = selectors.plant_sensor(plant, kind)
    if sensor is None:
        raise SensorsError("sensor_not_found", "This plant has no sensor of this kind.")
    return sensor


def _offered(household: Household, kind: str, plugin_id: str, sensor_id: str) -> Choice:
    """The sensor, if the household's plugins offer it now. Raises: SensorsError: 422 if not."""
    choice = selectors.find_choice(household, kind, plugin_id, sensor_id)
    if choice is None:
        raise SensorsError(
            "sensor_not_a_choice",
            "This sensor isn't one the plugins offer for this kind.",
            field="sensor_id",
        )
    return choice


def _put[S: (PlantSensor, LocationSensor)](sensors: QuerySet[S], new: S) -> S:
    """Make `new` the only one of its kind among its owner's `sensors`. If it's the sensor
    there already, that one is kept, with its readings."""
    with transaction.atomic():
        current = sensors.select_for_update().filter(kind=new.kind).first()
        if current is not None:
            if (current.plugin_id, current.sensor_id) == (new.plugin_id, new.sensor_id):
                if current.name != new.name:
                    current.name = new.name
                    current.save(update_fields=["name"])
                return current
            current.delete()  # with its days
        new.save()
        return new


def choose_sensor(plant: Plant, kind: str, plugin_id: str, sensor_id: str) -> PlantSensor:
    """Choose a plugin's sensor of this kind for the plant, named as the plugin names it.

    Choosing the sensor the plant already has keeps it, with its readings. Choosing another
    replaces it: its daily summaries and latest reading start afresh.

    Raises:
        SensorsError: 404 if the kind is unknown; 422 if the sensor isn't among the sensors
            of this kind that the plugins that are on offer now.
    """
    check_kind(kind)
    choice = _offered(plant.household, kind, plugin_id, sensor_id)
    new = PlantSensor(
        plant=plant, kind=kind, plugin_id=plugin_id, sensor_id=sensor_id, name=choice.name
    )
    return _put(PlantSensor.objects.filter(plant=plant), new)


def remove_sensor(plant: Plant, kind: str) -> None:
    """Stop reading the plant's sensor of this kind, and forget its summaries.

    Raises:
        SensorsError: 404 if the kind is unknown, or no sensor of it is chosen for the plant.
    """
    get_sensor(plant, kind).delete()


def recalibrate(plant: Plant, kind: str) -> PlantSensor:
    """Start learning the plant's watering point again, from answers given from now on: e.g.
    after repotting, or moving the sensor in the pot. Earlier answers are kept with the care,
    but no longer count.

    Raises:
        SensorsError: 404 if there's no sensor of this kind; 422 if it's not a soil moisture
            sensor, the only kind that's calibrated.
    """
    sensor = get_sensor(plant, kind)
    if sensor.kind != kinds.SOIL_MOISTURE:
        raise SensorsError(
            "sensor_not_calibrated", "Only soil moisture sensors learn from your answers."
        )
    sensor.calibrated_since = timezone.now()
    sensor.save(update_fields=["calibrated_since"])
    return sensor


# --- A room's sensors -------------------------------------------------------------------------


def get_room(household: Household, location_id: int) -> Location:
    """Raises: SensorsError: 404 if the household has no such location."""
    location = (
        Location.objects.select_related("site__household")
        .filter(pk=location_id, site__household=household)
        .first()
    )
    if location is None:
        raise SensorsError("location_not_found", "This location doesn't exist.")
    return location


def check_shared_kind(kind: str) -> None:
    """Raises: SensorsError: 404 if the kind is unknown; 422 if it can't be a room's. Every pot
    dries differently, and light changes within a step of the window; only air is shared."""
    check_kind(kind)
    if kind not in AIR_KINDS:
        raise SensorsError(
            "sensor_kind_not_shared",
            "Only air temperature and humidity sensors can be chosen for a room.",
        )


def get_room_sensor(location: Location, kind: str) -> LocationSensor:
    """The room's sensor of this kind.

    Raises:
        SensorsError: As `check_shared_kind`; 404 if the room has no sensor of this kind.
    """
    check_shared_kind(kind)
    sensor = selectors.room_sensors(location).filter(kind=kind).first()
    if sensor is None:
        raise SensorsError("sensor_not_found", "This room has no sensor of this kind.")
    return sensor


def choose_room_sensor(
    location: Location, kind: str, plugin_id: str, sensor_id: str
) -> LocationSensor:
    """Choose a plugin's sensor of this kind for a room: its plants without one of their own
    use it. Otherwise as `choose_sensor`.

    Raises:
        SensorsError: As `check_shared_kind`; 422 if the location is outdoors, or if the sensor
            isn't among those the plugins offer now.
    """
    check_shared_kind(kind)
    if location.kind != LocationKind.INDOOR:
        raise SensorsError("sensor_outdoors", "Only indoor locations can have sensors.")
    choice = _offered(location.site.household, kind, plugin_id, sensor_id)
    new = LocationSensor(
        location=location, kind=kind, plugin_id=plugin_id, sensor_id=sensor_id, name=choice.name
    )
    return _put(LocationSensor.objects.filter(location=location), new)


def remove_room_sensor(location: Location, kind: str) -> None:
    """Stop reading the room's sensor of this kind, and forget its summaries.

    Raises:
        SensorsError: As `get_room_sensor`.
    """
    get_room_sensor(location, kind).delete()
