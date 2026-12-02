"""Early warnings from patterns in care: keeps drying out, and "Is it still with you?"."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care import schedules
from sunfleck.care.models import CareSchedule, Feedback, ScheduleMode, WarningDismissal
from sunfleck.care.schedules import ScheduleData
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.care.warnings import EarlyWarning, pattern_warnings
from sunfleck.places.models import Location
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Plant, PlantStatus
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import CareArchetype

ClientAs = Callable[[Role], Client]
NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)
TODAY = date(2026, 4, 15)

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


@pytest.fixture
def living_room(household: Household) -> Location:
    return LocationFactory.create(site__household=household)


def watered_every(location: Location, days: int, nickname: str = "Monty", **fields: Any) -> Plant:
    """A plant watered every `days` days, added 200 days ago."""
    plant = PlantFactory.create(
        household=location.site.household,
        location=location,
        nickname=nickname,
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
        **fields,
    )
    Plant.objects.filter(pk=plant.pk).update(created_at=NOW - timedelta(days=200))
    plant.refresh_from_db()
    schedules.create_schedule(plant, ScheduleData(builtin("water").pk, ScheduleMode.FIXED, days))
    return plant


def watered(plant: Plant, *days_ago: int, feedback: str = "", **fields: Any) -> None:
    care_type = fields.pop("care_type", None) or builtin("water")
    for ago in days_ago:
        CareEventFactory.create(
            plant=plant,
            care_type=care_type,
            performed_at=NOW - timedelta(days=ago),
            feedback=feedback,
            **fields,
        )


def warnings_for(household: Household) -> list[EarlyWarning]:
    return pattern_warnings(*schedules.household_schedules(household))


def kinds(household: Household) -> list[tuple[str, str]]:
    return [(w.plant.nickname, w.kind) for w in warnings_for(household)]


# --- Keeps drying out -------------------------------------------------------------------------


def test_three_too_dry_answers_in_a_row_warn_that_it_keeps_drying_out(
    living_room: Location, household: Household
) -> None:
    monty = watered_every(living_room, 7)
    watered(monty, 20, 13, 6, feedback=Feedback.TOO_DRY)

    assert kinds(household) == [("Monty", "drying_out")]


@pytest.mark.parametrize(
    "answers",
    [
        # Only two answers.
        [(13, Feedback.TOO_DRY), (6, Feedback.TOO_DRY)],
        # The latest was just right: it's better now.
        [(20, Feedback.TOO_DRY), (13, Feedback.TOO_DRY), (6, Feedback.JUST_RIGHT)],
        # An older one was still wet.
        [(20, Feedback.STILL_WET), (13, Feedback.TOO_DRY), (6, Feedback.TOO_DRY)],
        # All too dry, but the latest a month ago: not now.
        [(50, Feedback.TOO_DRY), (40, Feedback.TOO_DRY), (30, Feedback.TOO_DRY)],
    ],
)
def test_no_drying_out_warning_without_three_recent_too_dry_answers(
    living_room: Location, household: Household, answers: list[tuple[int, str]]
) -> None:
    monty = watered_every(living_room, 7)
    for ago, feedback in answers:
        watered(monty, ago, feedback=feedback)

    assert ("Monty", "drying_out") not in kinds(household)


def test_waterings_without_an_answer_dont_break_the_pattern(
    living_room: Location, household: Household
) -> None:
    monty = watered_every(living_room, 7)
    watered(monty, 27, 20, 13, feedback=Feedback.TOO_DRY)
    watered(monty, 6)  # no answer

    assert kinds(household) == [("Monty", "drying_out")]


def test_answers_from_any_kind_of_watering_count(
    living_room: Location, household: Household
) -> None:
    monty = watered_every(living_room, 7)
    bottom = household.care_types.create(name="Bottom water", counts_as_watering=True)
    watered(monty, 20, 13, feedback=Feedback.TOO_DRY)
    watered(monty, 6, feedback=Feedback.TOO_DRY, care_type=bottom)

    assert kinds(household) == [("Monty", "drying_out")]


# --- Still with you? --------------------------------------------------------------------------


def test_nothing_logged_for_three_intervals_asks_if_its_still_there(
    living_room: Location, household: Household
) -> None:
    fern = watered_every(living_room, 14, nickname="Fern")
    watered(fern, 42)

    [warning] = warnings_for(household)

    assert (warning.kind, warning.plant, warning.days) == ("still_here", fern, 42)


def test_any_kind_of_care_counts_as_still_there(
    living_room: Location, household: Household
) -> None:
    fern = watered_every(living_room, 14, nickname="Fern")
    watered(fern, 60)
    watered(fern, 10, care_type=builtin("rotate"))

    assert kinds(household) == []


def test_at_least_a_month_without_care_even_for_plants_watered_often(
    living_room: Location, household: Household
) -> None:
    monty = watered_every(living_room, 3)
    watered(monty, 29)

    assert kinds(household) == []

    watered(monty, 30)  # an older one: still 29 days since the last
    assert kinds(household) == []


def test_a_plant_never_cared_for_counts_from_when_it_was_added(
    living_room: Location, household: Household
) -> None:
    monty = watered_every(living_room, 7)

    [warning] = warnings_for(household)

    assert (warning.kind, warning.plant, warning.days) == ("still_here", monty, 200)


def test_care_estimated_when_added_doesnt_count(
    living_room: Location, household: Household
) -> None:
    monty = watered_every(living_room, 7)
    watered(monty, 5, estimated=True)

    assert kinds(household) == [("Monty", "still_here")]


def test_only_plants_looked_after_with_watering_in_use(
    living_room: Location, household: Household
) -> None:
    watered_every(living_room, 7, nickname="Gone", status=PlantStatus.GIFTED)
    paused = watered_every(living_room, 7, nickname="Paused")
    CareSchedule.objects.filter(plant=paused).update(enabled=False)
    rotated = PlantFactory.create(household=household, location=living_room, nickname="Rotated")
    schedules.create_schedule(rotated, ScheduleData(builtin("rotate").pk, ScheduleMode.FIXED, 7))

    assert kinds(household) == []


# --- Putting a warning aside ------------------------------------------------------------------


def test_a_warning_put_aside_comes_back_after_30_days_if_still_true(
    client_as: ClientAs, living_room: Location, household: Household
) -> None:
    monty = watered_every(living_room, 7)
    watered(monty, 20, 13, 6, feedback=Feedback.TOO_DRY)
    client = client_as(Role.GARDENER)

    response = client.post(
        f"/api/v1/plants/{monty.pk}/warnings/put-aside",
        {"kind": "still_here"},
        content_type="application/json",
    )
    assert response.status_code == 204
    assert kinds(household) == [("Monty", "drying_out")]

    client.post(
        f"/api/v1/plants/{monty.pk}/warnings/put-aside",
        {"kind": "drying_out"},
        content_type="application/json",
    )
    assert kinds(household) == []
    assert WarningDismissal.objects.get(plant=monty, kind="drying_out").dismissed_on == TODAY

    watered(monty, -29, feedback=Feedback.TOO_DRY)  # still too dry, 29 days from now
    with time_machine.travel(NOW + timedelta(days=29), tick=False):
        assert kinds(household) == []
    with time_machine.travel(NOW + timedelta(days=30), tick=False):
        assert kinds(household) == [("Monty", "drying_out")]


def test_putting_aside_again_starts_the_30_days_again(
    client_as: ClientAs, living_room: Location
) -> None:
    monty = watered_every(living_room, 7)
    client = client_as(Role.ADMIN)
    for when in (NOW - timedelta(days=40), NOW):
        with time_machine.travel(when, tick=False):
            client.post(
                f"/api/v1/plants/{monty.pk}/warnings/put-aside",
                {"kind": "still_here"},
                content_type="application/json",
            )

    assert WarningDismissal.objects.get(plant=monty).dismissed_on == TODAY


def test_weather_warnings_cant_be_put_aside(client_as: ClientAs, living_room: Location) -> None:
    monty = watered_every(living_room, 7)

    response = client_as(Role.ADMIN).post(
        f"/api/v1/plants/{monty.pk}/warnings/put-aside",
        {"kind": "cold"},
        content_type="application/json",
    )

    assert response.status_code == 422


# --- On Today ---------------------------------------------------------------------------------


def test_today_shows_warnings_to_gardeners_and_admins_only(
    client_as: ClientAs, living_room: Location
) -> None:
    watered_every(living_room, 7, nickname="Fern")

    gardener = client_as(Role.GARDENER).get("/api/v1/today").json()
    viewer = client_as(Role.VIEWER).get("/api/v1/today").json()

    [warning] = gardener["warnings"]
    assert warning["kind"] == "still_here"
    assert warning["plant"]["nickname"] == "Fern"
    assert warning["days"] == 200
    assert warning["can_put_aside"] is True
    assert viewer["warnings"] == []


@pytest.mark.parametrize("plants", [3, 15])
def test_warnings_on_today_take_a_bounded_number_of_queries(
    client_as: ClientAs,
    living_room: Location,
    django_assert_max_num_queries: Any,
    plants: int,
) -> None:
    client = client_as(Role.GARDENER)
    for number in range(plants):
        plant = watered_every(living_room, 7, nickname=f"Plant {number}")
        watered(plant, 20, 13, 6, feedback=Feedback.TOO_DRY)
        WarningDismissal.objects.create(plant=plant, kind="still_here", dismissed_on=TODAY)
    client.get("/api/v1/today")  # schedules brought up to date

    with django_assert_max_num_queries(12):
        response = client.get("/api/v1/today")

    assert len(response.json()["warnings"]) == plants
