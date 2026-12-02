import time
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest

from sunfleck.accounts.models import Household
from sunfleck.care import selectors
from sunfleck.care.models import CareEvent, CareSchedule, CareType, ScheduleAdjustment
from sunfleck.care.punctuality import late_after_days, punctuality
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory

SINCE = date(2026, 4, 1)
UNTIL = date(2026, 4, 30)


def _at(day: int, hour: int = 12) -> datetime:
    return datetime(2026, 4, day, hour, tzinfo=UTC)


def _schedule(plant: Plant, key: str = "water") -> CareSchedule:
    return CareSchedule.objects.create(
        plant=plant, care_type=builtin(key), started_on=date(2026, 3, 1)
    )


def _predicted(schedule: CareSchedule, at: datetime, due: date | None, days: int | None) -> None:
    ScheduleAdjustment.objects.create(
        schedule=schedule, calculated_at=at, next_due=due, interval_days=days
    )


def _history(household: Household) -> list[tuple[str, date, date | None, str | None]]:
    names = dict(Plant.objects.values_list("pk", "nickname"))
    return [
        (names[care.plant_id], care.done_on, care.predicted_due, punctuality(care))
        for care in selectors.household_care_history(household, SINCE, UNTIL)
    ]


@pytest.mark.parametrize(
    ("interval", "margin"),
    [(1, 1), (7, 1), (8, 2), (14, 2), (15, 3), (21, 4), (30, 6), (60, 12)],
)
def test_the_margin_for_on_time_grows_with_the_interval(interval: int, margin: int) -> None:
    assert late_after_days(interval) == margin


@pytest.mark.django_db
def test_care_is_on_time_up_to_the_margin_and_late_after_it() -> None:
    plant = PlantFactory.create(nickname="Monty")
    schedule = _schedule(plant)
    _predicted(schedule, _at(1), date(2026, 4, 5), 4)
    CareEventFactory.create(plant=plant, performed_at=_at(3))  # early
    _predicted(schedule, _at(3, 13), date(2026, 4, 7), 4)
    CareEventFactory.create(plant=plant, performed_at=_at(8))  # a day after: within the margin
    _predicted(schedule, _at(8, 13), date(2026, 4, 12), 4)
    CareEventFactory.create(plant=plant, performed_at=_at(14))  # two days after
    _predicted(schedule, _at(14, 13), date(2026, 4, 18), 4)
    CareEventFactory.create(plant=plant, performed_at=_at(18), skipped=True)

    assert _history(plant.household) == [
        ("Monty", date(2026, 4, 3), date(2026, 4, 5), "on_time"),
        ("Monty", date(2026, 4, 8), date(2026, 4, 7), "on_time"),
        ("Monty", date(2026, 4, 14), date(2026, 4, 12), "late"),
        ("Monty", date(2026, 4, 18), date(2026, 4, 18), "skipped"),
    ]


@pytest.mark.django_db
def test_care_with_nothing_due_is_neither_on_time_nor_late() -> None:
    plant = PlantFactory.create(nickname="Monty")
    schedule = _schedule(plant)
    CareEventFactory.create(plant=plant, performed_at=_at(2))  # before any prediction
    _predicted(schedule, _at(2, 13), None, None)  # resting
    CareEventFactory.create(plant=plant, performed_at=_at(9), skipped=True)

    assert _history(plant.household) == [
        ("Monty", date(2026, 4, 2), None, None),
        ("Monty", date(2026, 4, 9), None, None),
    ]


@pytest.mark.django_db
def test_each_care_is_compared_with_its_own_plants_schedule() -> None:
    monty = PlantFactory.create(nickname="Monty")
    fern = PlantFactory.create(nickname="Fern", household=monty.household)
    _predicted(_schedule(monty), _at(1), date(2026, 4, 4), 3)
    _predicted(_schedule(fern), _at(1), date(2026, 4, 20), 19)
    _predicted(_schedule(fern, "fertilize"), _at(1), date(2026, 4, 2), 30)
    soak = CareType.objects.create(household=fern.household, name="Soak", counts_as_watering=True)
    CareEventFactory.create(plant=monty, performed_at=_at(10))
    CareEventFactory.create(plant=fern, performed_at=_at(10), care_type=soak)
    CareEventFactory.create(plant=fern, performed_at=_at(11), care_type=builtin("fertilize"))

    assert _history(monty.household) == [
        ("Monty", date(2026, 4, 10), date(2026, 4, 4), "late"),
        ("Fern", date(2026, 4, 10), date(2026, 4, 20), "on_time"),
        ("Fern", date(2026, 4, 11), date(2026, 4, 2), "late"),
    ]


@pytest.mark.django_db
def test_care_without_a_schedule_estimated_or_elsewhere_is_left_out() -> None:
    plant = PlantFactory.create(nickname="Monty")
    _schedule(plant)
    other = PlantFactory.create()  # another household
    _schedule(other)
    CareEventFactory.create(plant=plant, performed_at=_at(3), care_type=builtin("prune"))
    CareEventFactory.create(plant=plant, performed_at=_at(4), estimated=True)
    CareEventFactory.create(plant=other, performed_at=_at(5))
    CareEventFactory.create(plant=plant, performed_at=_at(6))

    assert _history(plant.household) == [("Monty", date(2026, 4, 6), None, None)]


@pytest.mark.django_db
def test_the_period_is_in_days_where_each_plant_grows() -> None:
    plant = PlantFactory.create(nickname="Monty", location=LocationFactory.create())  # Amsterdam
    _schedule(plant)
    CareEventFactory.create(plant=plant, performed_at=datetime(2026, 3, 31, 23, tzinfo=UTC))
    CareEventFactory.create(plant=plant, performed_at=datetime(2026, 4, 30, 23, tzinfo=UTC))

    # 01:00 on 1 April there is in; 01:00 on 1 May isn't.
    assert _history(plant.household) == [("Monty", date(2026, 4, 1), None, None)]


@pytest.mark.django_db
def test_a_year_of_care_for_150_plants_takes_one_query_and_well_under_a_second(
    django_assert_num_queries: Any,
) -> None:
    """Decision 4 of the Sunflower plan: worked out on each visit, unless this is too slow.

    Predictions change most days with the weather, so every schedule here has one a day.
    """
    household = PlantFactory.create().household
    location = LocationFactory.create(site__household=household)
    plants = Plant.objects.bulk_create(
        Plant(household=household, location=location, nickname=f"Plant {number}")
        for number in range(150)
    )
    water = builtin("water")
    schedules = CareSchedule.objects.bulk_create(
        CareSchedule(plant=plant, care_type=water, started_on=date(2025, 4, 1)) for plant in plants
    )
    start = datetime(2025, 5, 1, 6, tzinfo=UTC)
    ScheduleAdjustment.objects.bulk_create(
        (
            ScheduleAdjustment(
                schedule=schedule,
                calculated_at=start + timedelta(days=day),
                next_due=(start + timedelta(days=day + 3)).date(),
                interval_days=5,
            )
            for schedule in schedules
            for day in range(365)
        ),
        batch_size=2000,
    )
    CareEvent.objects.bulk_create(
        (
            CareEvent(
                plant=plant, care_type=water, performed_at=start + timedelta(days=day, hours=12)
            )
            for plant in plants
            for day in range(0, 365, 5)
        ),
        batch_size=2000,
    )

    began = time.perf_counter()
    with django_assert_num_queries(1):
        entries = selectors.household_care_history(household, date(2025, 5, 1), date(2026, 4, 30))
    elapsed = time.perf_counter() - began

    assert len(entries) == 150 * 73
    assert {punctuality(entry) for entry in entries} == {"on_time"}
    # 0.1 s on a laptop, 1.6 s without the index: generous for slow CI runners, and still
    # catches a lost index. The plan asks for about a second on a Raspberry Pi.
    assert elapsed < 1
