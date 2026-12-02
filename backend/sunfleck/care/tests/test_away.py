from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care import away, schedules
from sunfleck.care.away import Group
from sunfleck.care.models import CareSchedule, ScheduleMode
from sunfleck.care.schedules import ScheduleData
from sunfleck.care.services import CareError
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.plants.models import Plant, PlantStatus
from sunfleck.plants.tests.factories import PlantFactory

pytestmark = pytest.mark.django_db

NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)
TODAY = date(2026, 4, 15)


@pytest.fixture(autouse=True)
def _today() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


def _days(count: int) -> date:
    return TODAY + timedelta(days=count)


def _plant(household: Household, nickname: str, **fields: Any) -> Plant:
    return PlantFactory.create(household=household, nickname=nickname, **fields)


def _every(plant: Plant, key: str, days: int, last_done: date) -> CareSchedule:
    """A fixed schedule, last done at noon UTC on `last_done`."""
    CareEventFactory.create(
        plant=plant,
        care_type=builtin(key),
        performed_at=datetime(last_done.year, last_done.month, last_done.day, 12, tzinfo=UTC),
    )
    return schedules.create_schedule(plant, ScheduleData(builtin(key).pk, ScheduleMode.FIXED, days))


def _groups(found: away.Away) -> dict[str, Group]:
    return {item.plant.nickname: item.group for item in found.plants}


def test_plants_are_fine_if_watering_them_when_youre_back_is_on_time(
    household: Household,
) -> None:
    # Away from the 20th to the 26th, back on the 27th. Watered every 7 days, a day late is
    # still on time; every 30 days, 6 days late is.
    _every(_plant(household, "Due when back"), "water", 7, _days(12) - timedelta(days=7))
    _every(_plant(household, "A day late"), "water", 7, _days(11) - timedelta(days=7))
    _every(_plant(household, "Two days late"), "water", 7, _days(10) - timedelta(days=7))
    _every(_plant(household, "Cactus"), "water", 30, _days(6) - timedelta(days=30))

    found = away.away(household, _days(5), _days(11))

    assert (found.last_day_home, found.back_on) == (_days(4), _days(12))
    assert _groups(found) == {
        "A day late": Group.FINE,
        "Cactus": Group.FINE,
        "Due when back": Group.FINE,
        "Two days late": Group.WATER_BEFORE,
    }


def test_plants_watered_too_often_to_last_need_someone(household: Household) -> None:
    # Away for 7 days: watering the day before lasts 8 days for a plant watered every 7 (a
    # day late), but not for one watered every 4.
    _every(_plant(household, "Weekly"), "water", 7, TODAY)
    _every(_plant(household, "Thirsty"), "water", 4, TODAY)

    found = away.away(household, _days(5), _days(11))

    assert _groups(found) == {"Thirsty": Group.NEEDS_SOMEONE, "Weekly": Group.WATER_BEFORE}


def test_leaving_today_the_last_chance_to_water_is_today(household: Household) -> None:
    _every(_plant(household, "Overdue"), "water", 5, TODAY - timedelta(days=9))

    found = away.away(household, TODAY, _days(4))

    assert found.last_day_home == TODAY
    assert _groups(found) == {"Overdue": Group.WATER_BEFORE}


def test_other_care_due_while_away_can_wait(household: Household) -> None:
    plant = _plant(household, "Monty")
    _every(plant, "water", 30, TODAY)
    fertilizing = _every(plant, "fertilize", 14, TODAY - timedelta(days=10))
    _every(plant, "rotate", 14, TODAY)

    found = away.away(household, _days(1), _days(10))

    (item,) = found.plants
    assert item.group == Group.FINE
    assert item.can_wait == [fertilizing]


def test_plants_without_watering_or_not_looked_after(household: Household) -> None:
    _every(_plant(household, "Only rotated"), "rotate", 14, TODAY)
    _plant(household, "No schedule")
    _every(_plant(household, "Given away", status=PlantStatus.GIFTED), "water", 2, TODAY)
    _every(PlantFactory.create(nickname="Elsewhere"), "water", 2, TODAY)
    paused = _every(_plant(household, "Paused"), "water", 2, TODAY)
    schedules.update_schedule(
        paused, ScheduleData(paused.care_type_id, ScheduleMode.FIXED, 2, enabled=False)
    )

    found = away.away(household, _days(1), _days(10))

    assert _groups(found) == {
        "No schedule": Group.UNKNOWN,
        "Only rotated": Group.UNKNOWN,
        "Paused": Group.UNKNOWN,
    }


@pytest.mark.parametrize(
    ("first", "last", "code"),
    [
        (-1, 3, "starts_in_the_past"),
        (5, 4, "ends_before_start"),
        (1, 61, "too_long"),
    ],
)
def test_the_days_must_be_ahead_in_order_and_not_too_many(
    household: Household, first: int, last: int, code: str
) -> None:
    with pytest.raises(CareError) as error:
        away.away(household, _days(first), _days(last))

    assert error.value.code == code
    assert away.away(household, _days(1), _days(60)).plants == []


def test_any_member_sees_who_needs_someone_in_a_few_queries(
    client_as: Any, household: Household, django_assert_max_num_queries: Any
) -> None:
    for number in range(20):
        plant = _plant(household, f"Plant {number:02}")
        _every(plant, "water", 3, TODAY)
        _every(plant, "fertilize", 14, TODAY - timedelta(days=10))
    _every(PlantFactory.create(nickname="Elsewhere"), "water", 3, TODAY)
    client: Client = client_as(Role.VIEWER)
    # Up to date, as the worker leaves them each morning.
    schedules.recalculate_out_of_date()

    # The same however many plants.
    with django_assert_max_num_queries(12):
        response = client.get(
            "/api/v1/household/away", {"first_day": "2026-04-20", "last_day": "2026-04-26"}
        )

    assert response.status_code == 200
    body = response.json()
    assert (body["last_day_home"], body["back_on"]) == ("2026-04-19", "2026-04-27")
    assert len(body["plants"]) == 20
    first = body["plants"][0]
    assert first["plant"]["nickname"] == "Plant 00"
    assert first["group"] == "needs_someone"
    assert first["watering"]["due_on"] == "2026-04-18"
    assert first["interval_days"] == 3
    assert [care["care_type"]["key"] for care in first["can_wait"]] == ["fertilize"]


def test_days_in_the_past_are_refused(client_as: Any) -> None:
    client: Client = client_as(Role.VIEWER)

    response = client.get(
        "/api/v1/household/away", {"first_day": "2026-04-14", "last_day": "2026-04-20"}
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "starts_in_the_past"
