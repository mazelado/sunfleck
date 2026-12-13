"""What day and time it is where a plant grows: at its site (see sunfleck.places.time)."""

from datetime import date, datetime
from zoneinfo import ZoneInfo

from django.utils import timezone

from sunfleck.places.time import household_zone_name, site_zone, zone_named
from sunfleck.plants.models import Plant


def plant_zone(plant: Plant) -> ZoneInfo:
    """The time zone of the plant's site, which decides what "today" is for it; without a
    location, its household's."""
    if plant.location is not None:
        return site_zone(plant.location.site)
    return zone_named(household_zone_name(plant.household_id))


def plant_today(plant: Plant) -> date:
    """Today where the plant grows."""
    return timezone.now().astimezone(plant_zone(plant)).date()


def plant_local(plant: Plant, when: datetime) -> datetime:
    """`when` with a time zone: one without is local time at the plant's site (as people,
    and cameras, write it)."""
    if timezone.is_aware(when):
        return when
    return when.replace(tzinfo=plant_zone(plant))
