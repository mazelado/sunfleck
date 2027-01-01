"""Mark care schedules out of date when something their predictions depend on changes.

Marking is one cheap update; the schedules are recalculated when they're next read (see
schedules.py), after the change is complete. Changes made with bulk queries (e.g. a plant's
light being replaced) don't send signals, but always come with a save that does.
"""

from typing import Any

from django.db.models import Model
from django.db.models.signals import post_delete, post_save, pre_delete

from sunfleck.accounts.models import Household
from sunfleck.care.models import CareEvent, CareSchedule, Fertilizer
from sunfleck.places.models import LightSource, Location, Site
from sunfleck.plants.models import Plant, PlantLight
from sunfleck.sensors.models import LocationSensor, PlantSensor
from sunfleck.taxonomy.models import CareArchetype, Taxon


def mark_out_of_date(**plants: Any) -> None:
    """Mark the schedules of the plants matching `plants` (Plant lookups) out of date."""
    lookups = {f"plant__{field}": value for field, value in plants.items()}
    CareSchedule.objects.filter(**lookups).exclude(calculated_on=None).update(calculated_on=None)


def _plant(sender: type[Model], instance: Plant, **kwargs: Any) -> None:
    mark_out_of_date(pk=instance.pk)


def _by_plant_id(
    sender: type[Model], instance: PlantLight | CareEvent | PlantSensor, **kwargs: Any
) -> None:
    mark_out_of_date(pk=instance.plant_id)


def _care_logged(sender: type[Model], instance: CareEvent, created: bool, **kwargs: Any) -> None:
    if created:
        from sunfleck.care.schedules import end_snoozes

        end_snoozes(instance)


def _fertilizer(sender: type[Model], instance: Fertilizer, **kwargs: Any) -> None:
    # How long a slow-release fertilizer lasts moves the next feeding of plants given it.
    mark_out_of_date(care_events__fertilizer=instance.pk)


def _household(sender: type[Model], instance: Household, **kwargs: Any) -> None:
    # Whether the amounts of water given are learned from.
    mark_out_of_date(household=instance.pk)


def _location(sender: type[Model], instance: Location, **kwargs: Any) -> None:
    mark_out_of_date(location=instance.pk)


def _in_location(
    sender: type[Model], instance: LightSource | LocationSensor, **kwargs: Any
) -> None:
    mark_out_of_date(location=instance.location_id)


def _site(sender: type[Model], instance: Site, **kwargs: Any) -> None:
    mark_out_of_date(location__site=instance.pk)


def _care_profile(sender: type[Model], instance: CareArchetype, **kwargs: Any) -> None:
    mark_out_of_date(care_profile=instance.pk)
    mark_out_of_date(care_profile=None, taxon__archetype=instance.pk)


def _taxon(sender: type[Model], instance: Taxon, **kwargs: Any) -> None:
    mark_out_of_date(taxon=instance.pk)


def connect() -> None:
    post_save.connect(_plant, sender=Plant, dispatch_uid="care_schedules_plant")
    # A plant sensor: chosen, removed, or learning again (readings come in bulk, unsignalled).
    for model in (PlantLight, CareEvent, PlantSensor):
        for signal in (post_save, post_delete):
            signal.connect(_by_plant_id, sender=model, dispatch_uid=f"care_schedules_{model}")
    post_save.connect(_care_logged, sender=CareEvent, dispatch_uid="care_schedules_snoozes")
    post_save.connect(_fertilizer, sender=Fertilizer, dispatch_uid="care_schedules_fertilizer")
    # Before deleting: afterwards, the care no longer points at it.
    pre_delete.connect(
        _fertilizer, sender=Fertilizer, dispatch_uid="care_schedules_fertilizer_delete"
    )
    post_save.connect(_household, sender=Household, dispatch_uid="care_schedules_household")
    post_save.connect(_location, sender=Location, dispatch_uid="care_schedules_location")
    # Before deleting: afterwards, its plants no longer point at it.
    pre_delete.connect(_location, sender=Location, dispatch_uid="care_schedules_location_del")
    for signal in (post_save, post_delete):
        signal.connect(_in_location, sender=LightSource, dispatch_uid="care_schedules_light")
        signal.connect(_in_location, sender=LocationSensor, dispatch_uid="care_schedules_room")
    post_save.connect(_site, sender=Site, dispatch_uid="care_schedules_site")
    pre_delete.connect(_site, sender=Site, dispatch_uid="care_schedules_site_delete")
    post_save.connect(_care_profile, sender=CareArchetype, dispatch_uid="care_schedules_profile")
    post_save.connect(_taxon, sender=Taxon, dispatch_uid="care_schedules_taxon")
