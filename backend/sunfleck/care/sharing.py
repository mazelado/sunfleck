"""Sharing whether plants need care with plugins that pass it on elsewhere, e.g. "needs
water" for each plant in Home Assistant (the `care_status` hook)."""

from django.conf import settings
from django.db.models import Q, QuerySet

from sunfleck.accounts.models import Household
from sunfleck.care.models import CareSchedule
from sunfleck.care.schedules import (
    PLANT_RELATED,
    local_today,
    plant_lights_prefetch,
    refresh_all,
)
from sunfleck.plants.models import CARED_FOR
from sunfleck.plugins.registry import registry
from sunfleck.plugins.types import CareStatus

HOOK = "care_status"
WATER = "water"


def plant_url(plant_id: int) -> str:
    """The plant's page: a full address when SUNFLECK_PUBLIC_URL is set, else a path."""
    return f"{settings.PUBLIC_URL}/plants/{plant_id}"


def care_statuses(household: Household) -> list[CareStatus]:
    """Whether each of the household's cared-for plants with a watering schedule needs
    watering today, by plant id (a plant has at most one watering schedule)."""
    schedules = list(
        CareSchedule.objects.filter(
            plant__household=household,
            plant__status__in=CARED_FOR,
            enabled=True,
            care_type__counts_as_watering=True,
        )
        .select_related("care_type", *(f"plant__{field}" for field in PLANT_RELATED))
        .prefetch_related(plant_lights_prefetch("plant__"))
        .order_by("plant_id", "care_type_id")
    )
    todays = {schedule.plant_id: local_today(schedule.plant) for schedule in schedules}
    refresh_all(schedules, todays)
    statuses: list[CareStatus] = []
    for schedule in schedules:
        # Not needed while resting: when it resumes isn't when it's due.
        due_on = schedule.due_on if schedule.interval_days is not None else None
        statuses.append(
            CareStatus(
                plant_id=schedule.plant_id,
                plant_name=schedule.plant.nickname,
                care=WATER,
                needs_it=due_on is not None and due_on <= todays[schedule.plant_id],
                due_on=due_on,
                url=plant_url(schedule.plant_id),
            )
        )
    return statuses


def households_sharing() -> QuerySet[Household]:
    """The households with a plugin on that implements `care_status`."""
    implementers = registry.implementers(HOOK)
    on_by_default = [
        plugin_id for plugin_id in implementers if registry.plugins[plugin_id].enabled_by_default
    ]
    turned_on = Q(plugin_settings__plugin_id__in=implementers, plugin_settings__enabled=True)
    if on_by_default:
        # On unless a household turned it off.
        turned_off = Household.objects.filter(
            plugin_settings__plugin_id__in=on_by_default, plugin_settings__enabled=False
        )
        turned_on |= ~Q(pk__in=turned_off)
    return Household.objects.filter(turned_on).distinct().order_by("pk")


def share_care_status() -> int:
    """Tell the plugins that share it whether each plant needs watering; how many households
    were told. A plugin that fails keeps its error for the Admin, and the others still run."""
    if not registry.implementers(HOOK):
        return 0
    count = 0
    for household in households_sharing():
        registry.call(HOOK, household, household_id=household.pk, statuses=care_statuses(household))
        count += 1
    return count
