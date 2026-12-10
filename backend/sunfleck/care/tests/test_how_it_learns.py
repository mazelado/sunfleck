"""Show how Sunfleck learns: the soil answers a watering schedule learned from, how far they move
its interval, and its last interval changes with what moved each most."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care.models import CareSchedule, ScheduleAdjustment, ScheduleMode
from sunfleck.care.selectors import LEARNING_CHANGES, interval_changes
from sunfleck.care.tests.factories import builtin
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory

ClientAs = Callable[[Role], Client]
NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)
TODAY = date(2026, 4, 15)

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


@pytest.fixture
def monty(household: Household) -> Plant:
    return PlantFactory.create(household=household, nickname="Monty")


def season(days: int) -> dict[str, Any]:
    return {"code": "season", "multiplier": 1.0, "details": {"days": days}}


def feedback(multiplier: float, too_dry: int = 0, still_wet: int = 0) -> dict[str, Any]:
    details = {"too_dry": too_dry, "just_right": 0, "still_wet": still_wet}
    return {"code": "feedback", "multiplier": multiplier, "details": details}


def watering(plant: Plant, mode: str = ScheduleMode.PREDICTED, key: str = "water") -> CareSchedule:
    return CareSchedule.objects.create(
        plant=plant,
        care_type=builtin(key),
        mode=mode,
        fixed_interval_days=7 if mode == ScheduleMode.FIXED else None,
        started_on=date(2026, 1, 1),
        interval_days=7,
    )


def predicted(
    schedule: CareSchedule, days_ago: int, interval: int | None, *factors: dict[str, Any]
) -> None:
    ScheduleAdjustment.objects.create(
        schedule=schedule,
        calculated_at=NOW - timedelta(days=days_ago),
        interval_days=interval,
        next_due=TODAY,
        factors=list(factors),
    )


def test_the_last_changes_newest_first_with_what_moved_each_most(monty: Plant) -> None:
    schedule = watering(monty)
    predicted(schedule, 60, 7, season(7))
    predicted(schedule, 50, 7, season(7))  # the due date moved, not the interval
    predicted(schedule, 40, 9, season(9))  # the season
    predicted(schedule, 30, None, season(9))  # resting: not a change
    predicted(schedule, 20, 9, season(9))
    predicted(schedule, 10, 8, season(9), feedback(0.9, too_dry=1))  # a soil answer

    changes = interval_changes(schedule)

    assert [(c.from_days, c.to_days, c.changed_on) for c in changes] == [
        (9, 8, date(2026, 4, 5)),
        (7, 9, date(2026, 3, 6)),
    ]
    assert [c.factor.code if c.factor else None for c in changes] == ["feedback", "season"]


def test_only_the_last_few_changes(monty: Plant) -> None:
    schedule = watering(monty)
    for days_ago in range(20, 0, -1):
        predicted(schedule, days_ago, 7 + days_ago % 2, season(7 + days_ago % 2))

    assert len(interval_changes(schedule)) == LEARNING_CHANGES


def test_a_fixed_schedule_doesnt_learn(monty: Plant) -> None:
    schedule = watering(monty, mode=ScheduleMode.FIXED)
    predicted(schedule, 20, 7)
    predicted(schedule, 10, 9)

    assert interval_changes(schedule) == []


def url(schedule: CareSchedule) -> str:
    return f"/api/v1/care-schedules/{schedule.pk}/learning"


def test_how_far_the_soil_answers_move_it(client_as: ClientAs, monty: Plant) -> None:
    schedule = watering(monty)
    predicted(schedule, 20, 7, season(7))
    predicted(schedule, 10, 6, season(7), feedback(0.81, too_dry=2))
    CareSchedule.objects.filter(pk=schedule.pk).update(
        calculated_on=TODAY, factors=[season(7), feedback(0.81, too_dry=2, still_wet=1)]
    )

    body = client_as(Role.VIEWER).get(url(schedule)).json()

    assert body["soil_answers"] == 3
    assert body["feedback"] == 0.81
    assert (body["lowest"], body["highest"]) == (0.6, 1.6)
    assert body["changes"][0]["from_days"] == 7
    assert body["changes"][0]["to_days"] == 6
    assert body["changes"][0]["factor"]["code"] == "feedback"


def test_without_soil_answers(client_as: ClientAs, monty: Plant) -> None:
    schedule = watering(monty)
    CareSchedule.objects.filter(pk=schedule.pk).update(calculated_on=TODAY, factors=[season(7)])

    body = client_as(Role.VIEWER).get(url(schedule)).json()

    assert body == {
        "soil_answers": 0,
        "feedback": None,
        "lowest": 0.6,
        "highest": 1.6,
        "changes": [],
    }


def test_only_watering_learns_from_the_soil(client_as: ClientAs, monty: Plant) -> None:
    schedule = watering(monty, key="fertilize")

    response = client_as(Role.VIEWER).get(url(schedule))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "not_watering"


def test_not_for_another_households_schedule(client_as: ClientAs) -> None:
    schedule = watering(PlantFactory.create())

    assert client_as(Role.ADMIN).get(url(schedule)).status_code == 404
