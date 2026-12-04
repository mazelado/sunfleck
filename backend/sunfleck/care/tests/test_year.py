from datetime import UTC, date, datetime

import pytest

from sunfleck.care.models import CareSchedule, ScheduleAdjustment
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.care.year import MonthOfCare, schedule_year, year_months
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Flowering, Plant
from sunfleck.plants.tests.factories import PlantFactory

TODAY = date(2026, 4, 15)


def _at(year: int, month: int, day: int, hour: int = 12) -> datetime:
    return datetime(year, month, day, hour, tzinfo=UTC)


def _schedule(plant: Plant) -> CareSchedule:
    return CareSchedule.objects.create(
        plant=plant, care_type=builtin("water"), started_on=date(2025, 1, 1)
    )


def _month(months: list[MonthOfCare], year: int, month: int) -> MonthOfCare:
    (found,) = [each for each in months if each.month == date(year, month, 1)]
    return found


def test_the_year_is_the_last_12_months_ending_with_this_one() -> None:
    assert year_months(TODAY) == [date(2025, month, 1) for month in range(5, 13)] + [
        date(2026, month, 1) for month in range(1, 5)
    ]
    assert year_months(date(2026, 1, 3))[0] == date(2025, 2, 1)


@pytest.mark.django_db
def test_days_between_waterings_count_from_the_last_one_before() -> None:
    plant = PlantFactory.create()
    schedule = _schedule(plant)
    for day in (_at(2025, 4, 25), _at(2025, 5, 1), _at(2025, 5, 7), _at(2025, 5, 17)):
        CareEventFactory.create(plant=plant, performed_at=day)
    CareEventFactory.create(plant=plant, performed_at=_at(2025, 5, 17, 18))  # the same day
    CareEventFactory.create(plant=plant, performed_at=_at(2025, 7, 2))  # 46 days on

    months = schedule_year(schedule, TODAY)

    assert len(months) == 12
    may = _month(months, 2025, 5)
    assert (may.waterings, may.typical_days) == (3, 6.0)
    assert _month(months, 2025, 6).typical_days is None
    assert (_month(months, 2025, 7).waterings, _month(months, 2025, 7).typical_days) == (1, 46.0)


@pytest.mark.django_db
def test_soil_answers_count_when_skipped_but_skipped_waterings_dont() -> None:
    plant = PlantFactory.create()
    schedule = _schedule(plant)
    CareEventFactory.create(plant=plant, performed_at=_at(2026, 3, 1), feedback="too_dry")
    CareEventFactory.create(
        plant=plant, performed_at=_at(2026, 3, 5), feedback="still_wet", skipped=True
    )
    CareEventFactory.create(plant=plant, performed_at=_at(2026, 3, 9), feedback="just_right")
    CareEventFactory.create(plant=plant, performed_at=_at(2026, 3, 10), estimated=True)
    CareEventFactory.create(plant=plant, performed_at=_at(2026, 3, 11), care_type=builtin("mist"))

    march = _month(schedule_year(schedule, TODAY), 2026, 3)

    assert march == MonthOfCare(
        month=date(2026, 3, 1),
        waterings=2,
        typical_days=8.0,
        predicted_days=None,
        too_dry=1,
        just_right=1,
        still_wet=1,
    )


@pytest.mark.django_db
def test_the_prediction_is_averaged_over_the_days_it_was_in_force() -> None:
    plant = PlantFactory.create()
    schedule = _schedule(plant)
    for at, days in ((_at(2025, 3, 1), 7), (_at(2025, 5, 16, 10), 9), (_at(2025, 6, 1, 0), None)):
        ScheduleAdjustment.objects.create(schedule=schedule, calculated_at=at, interval_days=days)

    months = schedule_year(schedule, TODAY)

    # 15 days at 7, from before the year, then 16 days at 9; then resting.
    assert _month(months, 2025, 5).predicted_days == round((15 * 7 + 16 * 9) / 31, 1)
    assert [month.predicted_days for month in months[1:]] == [None] * 11


@pytest.mark.django_db
def test_this_month_counts_only_up_to_today_where_the_plant_grows() -> None:
    plant = PlantFactory.create(location=LocationFactory.create())  # in Amsterdam
    schedule = _schedule(plant)
    ScheduleAdjustment.objects.create(
        schedule=schedule, calculated_at=_at(2026, 4, 10), interval_days=5
    )
    ScheduleAdjustment.objects.create(
        schedule=schedule, calculated_at=_at(2026, 4, 16, 1), interval_days=20
    )
    # 23:00 UTC on 30 April 2025 is already 1 May there.
    CareEventFactory.create(plant=plant, performed_at=_at(2025, 4, 30, 23))

    months = schedule_year(schedule, TODAY)

    assert months[-1].predicted_days == 5.0
    assert months[0].waterings == 1


@pytest.mark.django_db
def test_the_days_in_flower_each_month_up_to_today() -> None:
    plant = PlantFactory.create()
    # Before the year: only its days in it count.
    Flowering.objects.create(plant=plant, started_on=date(2025, 4, 20), ended_on=date(2025, 5, 3))
    Flowering.objects.create(plant=plant, started_on=date(2025, 7, 30), ended_on=date(2025, 8, 2))
    # Over the end of the year, and still in flower: counted to today.
    Flowering.objects.create(plant=plant, started_on=date(2025, 12, 31))
    # Long before the year: not in it.
    Flowering.objects.create(plant=plant, started_on=date(2024, 3, 1), ended_on=date(2024, 3, 9))

    months = schedule_year(_schedule(plant), TODAY)

    assert [month.in_flower_days for month in months] == [3, 0, 2, 2, 0, 0, 0, 1, 31, 28, 31, 15]
