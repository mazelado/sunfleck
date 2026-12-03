from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care.models import CareSchedule, ScheduleAdjustment
from sunfleck.care.report import household_report
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory

pytestmark = pytest.mark.django_db

NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)


@pytest.fixture(autouse=True)
def _today() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


def _ago(days: int) -> datetime:
    return NOW - timedelta(days=days)


def _answers(plant: Plant, *feedback: str) -> None:
    """Waterings with these answers, the last one first, a day apart."""
    for days, answer in enumerate(feedback, start=1):
        CareEventFactory.create(plant=plant, performed_at=_ago(days), feedback=answer)


def _plant(household: Household, nickname: str, **fields: Any) -> Plant:
    return PlantFactory.create(household=household, nickname=nickname, **fields)


def test_theres_nothing_to_look_back_on_until_a_month_of_care(household: Household) -> None:
    plant = _plant(household, "Monty")
    nothing = household_report(household)
    CareEventFactory.create(plant=plant, performed_at=_ago(20))
    too_soon = household_report(household)
    CareEventFactory.create(plant=plant, performed_at=_ago(30), estimated=True)
    estimated = household_report(household)
    CareEventFactory.create(plant=plant, performed_at=_ago(28))

    assert (nothing.ready, too_soon.ready, estimated.ready) == (False, False, False)
    assert household_report(household).ready


def test_care_is_counted_on_time_late_or_skipped_by_month(household: Household) -> None:
    plant = _plant(household, "Monty")
    schedule = CareSchedule.objects.create(
        plant=plant, care_type=builtin("water"), started_on=date(2026, 1, 1)
    )
    ScheduleAdjustment.objects.create(
        schedule=schedule,
        calculated_at=datetime(2026, 3, 1, tzinfo=UTC),
        interval_days=5,
        next_due=date(2026, 3, 6),
    )
    for day in (5, 7):  # early, and a day late: on time for care every 5 days
        CareEventFactory.create(plant=plant, performed_at=datetime(2026, 3, day, 12, tzinfo=UTC))
    CareEventFactory.create(plant=plant, performed_at=datetime(2026, 3, 20, 12, tzinfo=UTC))
    CareEventFactory.create(
        plant=plant, performed_at=datetime(2026, 4, 2, 12, tzinfo=UTC), skipped=True
    )
    CareEventFactory.create(plant=plant, performed_at=datetime(2026, 4, 3, 12, tzinfo=UTC))
    CareEventFactory.create(  # not scheduled: not counted
        plant=plant, performed_at=datetime(2026, 4, 4, 12, tzinfo=UTC), care_type=builtin("prune")
    )

    months = household_report(household).months

    assert [month.month for month in months][::11] == [date(2025, 5, 1), date(2026, 4, 1)]
    march, april = months[-2], months[-1]
    assert (march.on_time, march.late, march.skipped) == (2, 1, 0)
    assert (april.on_time, april.late, april.skipped) == (0, 1, 1)


def test_the_plants_predicted_best_and_worst_by_their_soil_answers(household: Household) -> None:
    _answers(_plant(household, "Fern"), *["just_right"] * 4)
    _answers(_plant(household, "Ivy"), "just_right", "just_right", "too_dry", "just_right")
    _answers(_plant(household, "Monty"), "still_wet", "just_right", "still_wet", "still_wet")
    _answers(_plant(household, "Basil"), *["just_right"] * 3)  # too few answers
    _answers(_plant(household, "Gone", status="deceased"), *["too_dry"] * 5)

    found = household_report(household)

    assert [(plant.nickname, plant.just_right, plant.answers) for plant in found.best] == [
        ("Fern", 4, 4),
        ("Ivy", 3, 4),
        ("Monty", 1, 4),
    ]
    # Every ranked plant is among the best, so none is worst; a perfect one never is.
    assert found.worst == []


def test_the_worst_are_never_among_the_best(household: Household) -> None:
    for name, right in (("A", 4), ("B", 3), ("C", 2), ("D", 1), ("E", 0)):
        _answers(_plant(household, name), *["just_right"] * right, *["too_dry"] * (4 - right))

    found = household_report(household)

    assert [plant.nickname for plant in found.best] == ["A", "B", "C"]
    assert [plant.nickname for plant in found.worst] == ["E", "D"]


def test_plants_that_keep_getting_too_dry_or_still_wet(household: Household) -> None:
    _answers(_plant(household, "Monty"), "too_dry", "just_right", "too_dry", "too_dry")
    _answers(_plant(household, "Fern"), "still_wet", "still_wet", "just_right", "still_wet")
    # Three of its last five, but the older ones don't count.
    _answers(_plant(household, "Ivy"), *["just_right"] * 3, "too_dry", "too_dry", "too_dry")

    found = household_report(household)

    assert [(each.nickname, each.answer, each.times, each.of) for each in found.trouble] == [
        ("Fern", "still_wet", 3, 4),
        ("Monty", "too_dry", 3, 4),
    ]
    assert found.trouble_count == 2


def test_any_member_sees_the_report_in_a_few_queries(
    client_as: Any, household: Household, django_assert_max_num_queries: Any
) -> None:
    for number in range(20):
        _answers(_plant(household, f"Plant {number}"), "too_dry", "too_dry", "too_dry", "too_dry")
    _answers(PlantFactory.create(nickname="Elsewhere"), *["too_dry"] * 4)
    client: Client = client_as(Role.VIEWER)

    # The same however many plants: 12 with 20 plants, and with 40.
    # One of them, the time zone where there's no place, is remembered for a minute afterwards.
    with django_assert_max_num_queries(13):
        response = client.get("/api/v1/household/report")

    assert response.status_code == 200
    body = response.json()
    assert (body["today"], body["ready"]) == ("2026-04-15", False)
    assert len(body["months"]) == 12
    assert body["trouble"]["count"] == 20
    assert len(body["trouble"]["items"]) == 10
    assert "Elsewhere" not in {item["nickname"] for item in body["trouble"]["items"]}


def test_plants_added_given_away_and_lost_by_year(household: Household) -> None:
    _plant(household, "Monty", acquired_on=date(2024, 3, 1))
    _plant(
        household,
        "Fern",
        acquired_on=date(2025, 6, 1),
        status="gifted",
        status_since=date(2026, 2, 1),
    )
    _plant(
        household,
        "Ivy",
        acquired_on=date(2025, 7, 1),
        status="deceased",
        status_since=date(2025, 12, 30),
    )
    _plant(household, "Basil", status="deceased")  # before 2.2: no day; added today
    _plant(household, "Old gift", acquired_on=date(2024, 5, 1), status="gifted")
    PlantFactory.create(nickname="Elsewhere", status="deceased", status_since=date(2026, 1, 1))

    plants = household_report(household).plants

    assert [(y.year, y.added, y.given_away, y.lost) for y in plants.years] == [
        (2026, 1, 1, 0),
        (2025, 2, 0, 1),
        (2024, 2, 0, 0),
    ]
    assert (plants.unknown_given_away, plants.unknown_lost) == (1, 1)
