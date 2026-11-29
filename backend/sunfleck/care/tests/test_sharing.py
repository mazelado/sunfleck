"""Sharing whether plants need watering with plugins (the `care_status` hook)."""

from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta

import pytest
import time_machine
from django.test import override_settings
from huey.contrib.djhuey import HUEY

from sunfleck.accounts.models import Household
from sunfleck.accounts.tests.factories import HouseholdFactory
from sunfleck.care import schedules, sharing, tasks
from sunfleck.care.models import CareSchedule, CareType, ScheduleMode
from sunfleck.care.schedules import ScheduleData
from sunfleck.care.tests.factories import builtin
from sunfleck.plants.models import Plant, PlantStatus
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.plugins import CareStatus, PluginInfo, hookimpl, services
from sunfleck.plugins.models import PluginSetting
from sunfleck.plugins.registry import registry

NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)
TODAY = date(2026, 4, 15)

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


class Sharer:
    """A fake plugin that shares care status: remembers what it was told."""

    def __init__(self) -> None:
        self.told: list[tuple[int, list[CareStatus]]] = []
        self.fail = False

    @hookimpl
    def care_status(self, household_id: int, statuses: list[CareStatus]) -> None:
        if self.fail:
            raise RuntimeError("the hub is offline")
        self.told.append((household_id, statuses))


@pytest.fixture
def sharer() -> Iterator[Sharer]:
    hooks = Sharer()
    registry.add(PluginInfo("sharer", "Sharer", "1", "1"), hooks)
    yield hooks
    registry.remove("sharer")


def watering(
    plant: Plant,
    due_on: date | None,
    interval_days: int | None = 7,
    care_type: CareType | None = None,
) -> CareSchedule:
    """A watering schedule due on `due_on`, already worked out for today."""
    schedule = schedules.create_schedule(
        plant,
        ScheduleData((care_type or builtin("water")).pk, ScheduleMode.FIXED, fixed_interval_days=7),
    )
    CareSchedule.objects.filter(pk=schedule.pk).update(
        next_due=due_on, interval_days=interval_days, calculated_on=TODAY
    )
    return schedule


def test_a_plant_needs_water_on_the_day_its_due_and_after(household: Household) -> None:
    today = PlantFactory.create(household=household, nickname="Monty")
    overdue = PlantFactory.create(household=household, nickname="Fern")
    later = PlantFactory.create(household=household, nickname="Aloe")
    watering(today, TODAY)
    watering(overdue, TODAY - timedelta(days=2))
    watering(later, TODAY + timedelta(days=3))

    statuses = {status.plant_name: status for status in sharing.care_statuses(household)}

    assert statuses["Monty"] == CareStatus(
        plant_id=today.pk,
        plant_name="Monty",
        care="water",
        needs_it=True,
        due_on=TODAY,
        url=f"/plants/{today.pk}",
    )
    assert statuses["Fern"].needs_it is True
    assert (statuses["Aloe"].needs_it, statuses["Aloe"].due_on) == (False, date(2026, 4, 18))


@override_settings(PUBLIC_URL="https://plants.example.com")
def test_the_plants_page_is_a_full_address_with_a_public_url(household: Household) -> None:
    plant = PlantFactory.create(household=household)
    watering(plant, TODAY)

    [status] = sharing.care_statuses(household)

    assert status.url == f"https://plants.example.com/plants/{plant.pk}"


def test_a_resting_plant_doesnt_need_water(household: Household) -> None:
    plant = PlantFactory.create(household=household)
    # Resting until the next season: when it resumes isn't when it's due.
    watering(plant, date(2026, 6, 1), interval_days=None)

    [status] = sharing.care_statuses(household)

    assert (status.needs_it, status.due_on) == (False, None)


def test_only_cared_for_plants_with_a_watering_schedule_are_shared(
    household: Household,
) -> None:
    dead = PlantFactory.create(household=household, status=PlantStatus.DECEASED)
    watering(dead, TODAY)
    misted = PlantFactory.create(household=household)
    watering(misted, TODAY, care_type=builtin("mist"))
    PlantFactory.create(household=household)  # no schedule
    elsewhere = PlantFactory.create()
    watering(elsewhere, TODAY)

    assert sharing.care_statuses(household) == []


def test_a_paused_schedule_isnt_shared(household: Household) -> None:
    plant = PlantFactory.create(household=household)
    schedule = watering(plant, TODAY)
    CareSchedule.objects.filter(pk=schedule.pk).update(enabled=False)

    assert sharing.care_statuses(household) == []


def test_households_with_the_plugin_on_are_told_with_their_id(
    household: Household, sharer: Sharer
) -> None:
    services.update(household, "sharer", True, {})
    plant = PlantFactory.create(household=household)
    watering(plant, TODAY)
    off = HouseholdFactory.create()
    services.update(off, "sharer", False, {})
    watering(PlantFactory.create(household=off), TODAY)

    tasks.share_care_status.call_local()

    assert [(household_id, [s.plant_id for s in told]) for household_id, told in sharer.told] == [
        (household.pk, [plant.pk])
    ]


def test_a_household_without_plants_is_told_so(household: Household, sharer: Sharer) -> None:
    # So that plants removed since are taken off.
    services.update(household, "sharer", True, {})

    assert sharing.share_care_status() == 1
    assert sharer.told == [(household.pk, [])]


def test_a_plugin_on_by_default_tells_every_household_that_didnt_turn_it_off(
    household: Household,
) -> None:
    hooks = Sharer()
    registry.add(PluginInfo("sharer", "Sharer", "1", "1", enabled_by_default=True), hooks)
    try:
        off = HouseholdFactory.create()
        services.update(off, "sharer", False, {})

        sharing.share_care_status()
    finally:
        registry.remove("sharer")

    told = {household_id for household_id, _ in hooks.told}
    assert household.pk in told
    assert off.pk not in told


def test_a_plugin_that_fails_keeps_its_error_for_the_admin(
    household: Household, sharer: Sharer
) -> None:
    services.update(household, "sharer", True, {})
    sharer.fail = True

    sharing.share_care_status()

    error = PluginSetting.objects.get(household=household, plugin_id="sharer").last_error
    assert error == "care_status: RuntimeError: the hub is offline"


def test_care_status_is_shared_every_5_minutes() -> None:
    def due(minute: int) -> list[str]:
        at = datetime(2026, 4, 15, 10, minute)  # noqa: DTZ001 - Huey takes UTC without a zone
        return [task.name for task in HUEY.read_periodic(at)]

    assert "care.share_care_status" in due(0)
    assert "care.share_care_status" in due(35)
    assert "care.share_care_status" not in due(7)
