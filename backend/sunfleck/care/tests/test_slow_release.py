"""A slow-release fertilizer pushes back a plant's next feeding until it runs out."""

from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta

import pytest
import time_machine

from sunfleck.accounts.models import Household
from sunfleck.care import schedules, services
from sunfleck.care.models import CareSchedule, Fertilizer, FertilizerForm, ScheduleMode
from sunfleck.care.schedules import ScheduleData
from sunfleck.care.services import CareEventData, FertilizerData
from sunfleck.care.tests.factories import builtin
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import CareArchetype

# Mid-April in Amsterdam: spring, when tropical aroids are fed about every 30 days.
NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)
TODAY = date(2026, 4, 15)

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


@pytest.fixture
def granules(household: Household) -> Fertilizer:
    return services.create_fertilizer(
        household, FertilizerData("Granules", form=FertilizerForm.SLOW_RELEASE, lasts_weeks=12)
    )


def fertilize_schedule(plant: Plant) -> CareSchedule:
    return schedules.create_schedule(
        plant, ScheduleData(builtin("fertilize").pk, ScheduleMode.PREDICTED)
    )


def fed(plant: Plant, fertilizer: Fertilizer | None) -> None:
    services.log_care(
        plant,
        CareEventData(builtin("fertilize").pk, fertilizer_id=fertilizer.pk if fertilizer else None),
        None,
    )


def fertilizing(plant: Plant) -> CareSchedule:
    return next(s for s in schedules.schedules_for(plant) if s.care_type.key == "fertilize")


def test_slow_release_pushes_back_the_next_feeding(monty: Plant, granules: Fertilizer) -> None:
    fertilize_schedule(monty)

    fed(monty, granules)

    schedule = fertilizing(monty)
    assert schedule.interval_days == 30
    assert schedule.next_due == TODAY + timedelta(weeks=12)
    slow = next(f for f in schedule.factors if f["code"] == "slow_release")
    assert slow["details"] == {
        "given_on": "2026-04-15",
        "days": 84,
        "runs_out_on": "2026-07-08",
    }


def test_changing_how_long_it_lasts_moves_the_feeding(monty: Plant, granules: Fertilizer) -> None:
    fertilize_schedule(monty)
    fed(monty, granules)
    fertilizing(monty)

    services.update_fertilizer(
        granules, FertilizerData("Granules", form=FertilizerForm.SLOW_RELEASE, lasts_weeks=8)
    )

    assert fertilizing(monty).next_due == TODAY + timedelta(weeks=8)


def test_only_the_last_feeding_counts(
    monty: Plant, granules: Fertilizer, household: Household
) -> None:
    fertilize_schedule(monty)
    with time_machine.travel(NOW - timedelta(days=10), tick=False):
        fed(monty, granules)

    fed(monty, services.create_fertilizer(household, FertilizerData("Tomato feed")))

    assert fertilizing(monty).next_due == TODAY + timedelta(days=30)


def test_many_plants_at_once_are_predicted_the_same(
    monty: Plant, granules: Fertilizer, household: Household
) -> None:
    other = PlantFactory.create(
        household=household,
        location=monty.location,
        care_profile=monty.care_profile,
    )
    for plant in (monty, other):
        fertilize_schedule(plant)
    fed(monty, granules)
    fed(other, None)

    histories = schedules.load_histories([monty.pk, other.pk])

    for schedule in CareSchedule.objects.filter(care_type=builtin("fertilize")).select_related(
        "plant__location__site", "plant__care_profile", "care_type"
    ):
        assert schedules.predict(schedule, TODAY, histories) == schedules.predict(schedule, TODAY)
    assert histories.slow_release == {monty.pk: 84}
