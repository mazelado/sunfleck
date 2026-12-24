"""Business rules for sites, locations, and light sources.

API endpoints call these functions; they never change places data directly.
"""

from dataclasses import dataclass
from datetime import time
from zoneinfo import available_timezones

from django.db import transaction

from sunfleck.accounts.models import Household
from sunfleck.core.errors import ServiceError
from sunfleck.places.light import DEFAULT_PPFD_DISTANCE_CM
from sunfleck.places.models import (
    BedType,
    Direction,
    Exposure,
    FrostSource,
    Humidity,
    LightSource,
    LightSourceKind,
    Location,
    LocationKind,
    Site,
)


class PlacesError(ServiceError):
    """A places rule was broken. `code` is stable and shown to API clients; `field` names the
    form field at fault, if any."""


# --- Sites ------------------------------------------------------------------------------------


@dataclass(frozen=True)
class SiteData:
    name: str
    latitude: float
    longitude: float
    timezone: str


def _validated_site(data: SiteData) -> SiteData:
    if data.timezone not in available_timezones():
        raise PlacesError("unknown_timezone", "Unknown time zone.", "timezone")
    if not -90 <= data.latitude <= 90:
        raise PlacesError("invalid_latitude", "Latitude must be between -90 and 90.", "latitude")
    if not -180 <= data.longitude <= 180:
        raise PlacesError(
            "invalid_longitude", "Longitude must be between -180 and 180.", "longitude"
        )
    return SiteData(
        name=data.name.strip(),
        # Six decimals is about 10 cm: more precise than needed, and keeps values tidy.
        latitude=round(data.latitude, 6),
        longitude=round(data.longitude, 6),
        timezone=data.timezone,
    )


def create_site(household: Household, data: SiteData) -> Site:
    data = _validated_site(data)
    return Site.objects.create(household=household, **data.__dict__)


def update_site(site: Site, data: SiteData) -> Site:
    data = _validated_site(data)
    moved = (site.latitude, site.longitude) != (data.latitude, data.longitude)
    for field, value in data.__dict__.items():
        setattr(site, field, value)
    if moved and site.frost_source == FrostSource.ESTIMATED:
        # Estimated for where it was: estimate them again (see places.frost).
        site.last_frost = site.first_frost = site.frost_years = None
        site.frost_source = ""
    site.save()
    return site


# --- Locations --------------------------------------------------------------------------------


@dataclass(frozen=True)
class LocationData:
    name: str
    kind: LocationKind
    temperature_min_c: float | None = None
    temperature_max_c: float | None = None
    humidity: Humidity | None = None
    exposure: Exposure | None = None
    bed_type: BedType | None = None
    bed_width_cm: int | None = None
    bed_length_cm: int | None = None


def _apply_location(location: Location, data: LocationData) -> None:
    """Copy `data` onto `location`, keeping only the fields that fit its kind."""
    low, high = data.temperature_min_c, data.temperature_max_c
    if low is not None and high is not None and low > high:
        raise PlacesError(
            "temperature_order",
            "The minimum temperature must not be higher than the maximum.",
            "temperature_min_c",
        )
    location.name = data.name.strip()
    location.kind = data.kind
    indoor = data.kind == LocationKind.INDOOR
    location.temperature_min_c = low if indoor else None
    location.temperature_max_c = high if indoor else None
    location.humidity = (data.humidity or "") if indoor else ""
    location.exposure = "" if indoor else (data.exposure or "")
    location.bed_type = "" if indoor else (data.bed_type or "")
    location.bed_width_cm = None if indoor else data.bed_width_cm
    location.bed_length_cm = None if indoor else data.bed_length_cm


@transaction.atomic
def create_location(site: Site, data: LocationData, direction: Direction | None = None) -> Location:
    """Add a room or spot, with the window that faces `direction` if there is one.

    Raises:
        PlacesError: If a spot outdoors has a window, or the temperatures are the wrong way round.
    """
    if direction and data.kind == LocationKind.OUTDOOR:
        raise PlacesError("outdoor_window", "A place outdoors has no window.", "direction")
    location = Location(site=site)
    _apply_location(location, data)
    location.save()
    if direction:
        LightSource.objects.create(
            location=location, kind=LightSourceKind.WINDOW, direction=direction
        )
    return location


# How many rooms one form adds at once.
MAX_SEVERAL = 12


@dataclass(frozen=True)
class RoomData:
    """A room or spot, with the one thing needed to estimate its light: which way its window
    faces (indoors), or how much sun it gets (outdoors)."""

    name: str
    kind: LocationKind = LocationKind.INDOOR
    direction: Direction | None = None
    exposure: Exposure | None = None


@transaction.atomic
def create_locations(site: Site, rooms: list[RoomData]) -> list[Location]:
    """Add several rooms or spots at once, each with its window if it has a direction: all of
    them, or none.

    Raises:
        PlacesError: If there are none or too many, or a spot outdoors has a window.
    """
    if not rooms or len(rooms) > MAX_SEVERAL:
        raise PlacesError("rooms_count", f"Add between 1 and {MAX_SEVERAL} at once.", "rooms")
    created = []
    for index, room in enumerate(rooms):
        if room.kind == LocationKind.OUTDOOR and room.direction:
            raise PlacesError(
                "outdoor_window", "A place outdoors has no window.", f"rooms.{index}.direction"
            )
        data = LocationData(name=room.name, kind=room.kind, exposure=room.exposure)
        created.append(create_location(site, data, room.direction))
    return created


def update_location(location: Location, data: LocationData) -> Location:
    """Update a location.

    Raises:
        PlacesError: If an indoor location with windows, grow lights or sensors would become
            outdoor.
    """
    if data.kind == LocationKind.OUTDOOR and location.light_sources.exists():
        raise PlacesError(
            "location_has_light_sources",
            "Remove this location's windows and grow lights before making it outdoor.",
            "kind",
        )
    if data.kind == LocationKind.OUTDOOR and location.sensors.exists():
        raise PlacesError(
            "location_has_sensors",
            "Remove this location's sensors before making it outdoor.",
            "kind",
        )
    _apply_location(location, data)
    location.save()
    return location


# --- Light sources ----------------------------------------------------------------------------


@dataclass(frozen=True)
class LightSourceData:
    kind: LightSourceKind
    name: str = ""
    direction: Direction | None = None
    ppfd: int | None = None
    ppfd_distance_cm: int = DEFAULT_PPFD_DISTANCE_CM
    on_time: time | None = None
    off_time: time | None = None
    enabled: bool = True


def _apply_light_source(light: LightSource, data: LightSourceData) -> None:
    """Copy `data` onto `light`, checking and keeping only the fields that fit its kind."""
    light.kind = data.kind
    light.name = data.name.strip()
    light.enabled = data.enabled
    if data.kind == LightSourceKind.WINDOW:
        if not data.direction:
            raise PlacesError("direction_required", "Choose the direction it faces.", "direction")
        light.direction = data.direction
        light.ppfd = light.on_time = light.off_time = None
    else:
        if data.ppfd is None:
            raise PlacesError("ppfd_required", "Enter the light's brightness (PPFD).", "ppfd")
        if data.on_time is None or data.off_time is None:
            raise PlacesError("schedule_required", "Enter when it turns on and off.", "on_time")
        if data.on_time == data.off_time:
            raise PlacesError(
                "schedule_empty", "It must turn on and off at different times.", "off_time"
            )
        light.ppfd = data.ppfd
        light.ppfd_distance_cm = data.ppfd_distance_cm
        light.on_time = data.on_time
        light.off_time = data.off_time
        light.direction = ""


@transaction.atomic
def create_light_source(location: Location, data: LightSourceData) -> LightSource:
    """Add a window or grow light to an indoor location.

    Raises:
        PlacesError: If the location is outdoor, or required fields are missing.
    """
    if location.kind != LocationKind.INDOOR:
        raise PlacesError(
            "outdoor_location", "Windows and grow lights belong to indoor locations.", "kind"
        )
    light = LightSource(location=location)
    _apply_light_source(light, data)
    light.save()
    return light


@transaction.atomic
def update_light_source(light: LightSource, data: LightSourceData) -> LightSource:
    old_kind = light.kind
    _apply_light_source(light, data)
    light.save()
    if light.kind != old_kind:
        # A distance from a window isn't one from a grow light, nor the other way round.
        light.plant_links.update(distance_cm=None)
    return light
