"""What a plant's data shows: findings gathered from the plant's own data, and the two new ones
(the soil feedback at its limit, and watering early into wet soil)."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.db import connection
from django.test import Client
from django.test.utils import CaptureQueriesContext
from pytest_django import DjangoAssertNumQueries

from sunfleck.accounts.models import Household, Role
from sunfleck.care.findings import HOUSEHOLD_CODES, plant_findings, worth_a_look
from sunfleck.care.models import CareSchedule, Feedback, ScheduleAdjustment, ScheduleMode
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.places.models import Location
from sunfleck.places.tests.factories import LocationFactory, WindowFactory
from sunfleck.plants.models import Plant, PlantLight, PlantStatus
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.sensors.models import PlantSensor
from sunfleck.sensors.tests.factories import CareReadingFactory, PlantSensorFactory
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
def room(household: Household) -> Location:
    return LocationFactory.create(site__household=household, name="Hall")


@pytest.fixture
def monty(room: Location) -> Plant:
    """A tropical aroid, added half a year ago."""
    plant = PlantFactory.create(
        household=room.site.household,
        location=room,
        nickname="Monty",
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
        container_diameter_cm=14,
    )
    Plant.objects.filter(pk=plant.pk).update(created_at=NOW - timedelta(days=180))
    plant.refresh_from_db()
    return plant


def predicted(plant: Plant, key: str = "water") -> CareSchedule:
    """A schedule Sunfleck predicts, worked out from the plant's care when it's read."""
    return CareSchedule.objects.create(
        plant=plant,
        care_type=builtin(key),
        mode=ScheduleMode.PREDICTED,
        origin="profile",
        started_on=date(2026, 1, 1),
    )


def kept(plant: Plant, key: str, interval: int, mode: str = "") -> CareSchedule:
    """A schedule whose prediction has said every `interval` days since the start of the year,
    and isn't worked out again (as in the symptom guide's tests)."""
    made = CareSchedule.objects.create(
        plant=plant,
        care_type=builtin(key),
        mode=mode,
        fixed_interval_days=interval if mode == ScheduleMode.FIXED else None,
        started_on=date(2026, 1, 1),
        interval_days=interval,
    )
    ScheduleAdjustment.objects.create(
        schedule=made,
        calculated_at=datetime(2026, 1, 1, tzinfo=UTC),
        interval_days=interval,
        next_due=date(2026, 1, 1),
    )
    return made


def watered(plant: Plant, *days_ago: int, feedback: str = "") -> None:
    """Watering on those days. A kept schedule is due again after its interval each time."""
    schedule = CareSchedule.objects.get(plant=plant, care_type=builtin("water"))
    for ago in days_ago:
        done = NOW - timedelta(days=ago)
        CareEventFactory.create(
            plant=plant, care_type=builtin("water"), performed_at=done, feedback=feedback
        )
        if schedule.mode != ScheduleMode.PREDICTED:
            ScheduleAdjustment.objects.create(
                schedule=schedule,
                calculated_at=done + timedelta(minutes=1),
                interval_days=schedule.interval_days,
                next_due=done.date() + timedelta(days=schedule.interval_days or 0),
            )
    if schedule.mode != ScheduleMode.PREDICTED:
        # Logging care marks a schedule out of date; a kept one isn't worked out again.
        CareSchedule.objects.filter(pk=schedule.pk).update(calculated_on=TODAY)


def codes(plant: Plant) -> list[str]:
    return [finding.code for finding in plant_findings(plant).findings]


# --- At the limit -----------------------------------------------------------------------------


def test_too_dry_at_the_limit_says_timing_cant_fix_it(monty: Plant) -> None:
    predicted(monty)
    watered(monty, 40, 32, 24, 16, 8, feedback=Feedback.TOO_DRY)

    found = plant_findings(monty)

    assert found.findings[0].code == "at_limit"
    assert found.findings[0].details == {"answer": "too_dry", "count": 5, "of": 5, "limit": 0.6}
    # "Keeps drying out" says less than this, so it's left out.
    assert "drying_out" not in codes(monty)
    assert found.soil_answers == 5


def test_still_wet_at_the_limit(monty: Plant) -> None:
    predicted(monty)
    watered(monty, 40, 32, 24, 16, feedback=Feedback.STILL_WET)
    watered(monty, 12, feedback=Feedback.JUST_RIGHT)
    watered(monty, 8, feedback=Feedback.STILL_WET)

    found = plant_findings(monty).findings

    assert found[0].code == "at_limit"
    assert found[0].details == {"answer": "still_wet", "count": 4, "of": 5, "limit": 1.6}


def test_not_at_the_limit_while_the_answers_still_move_it(monty: Plant) -> None:
    predicted(monty)
    watered(monty, 40, 32, 24, feedback=Feedback.JUST_RIGHT)
    watered(monty, 16, 8, feedback=Feedback.TOO_DRY)

    assert "at_limit" not in codes(monty)


def test_at_the_limit_only_with_recent_answers(monty: Plant) -> None:
    predicted(monty)
    watered(monty, 120, 110, 100, 90, 80, feedback=Feedback.TOO_DRY)
    watered(monty, 20)

    assert "at_limit" not in codes(monty)


def test_a_fixed_schedule_is_never_at_the_limit(monty: Plant) -> None:
    kept(monty, "water", 7, mode=ScheduleMode.FIXED)
    watered(monty, 40, 32, 24, 16, 8, feedback=Feedback.TOO_DRY)

    assert "at_limit" not in codes(monty)


def test_at_the_limit_needs_the_answers_themselves(monty: Plant) -> None:
    # A prediction still in force after its waterings were deleted.
    schedule = kept(monty, "water", 7, mode=ScheduleMode.PREDICTED)
    CareSchedule.objects.filter(pk=schedule.pk).update(
        calculated_on=TODAY,
        factors=[{"code": "feedback", "multiplier": 0.6, "details": {"too_dry": 5}}],
    )

    found = plant_findings(monty)

    assert found.findings == []
    assert found.soil_answers == 5


# --- Watered early, soil still wet ------------------------------------------------------------


def test_watered_early_into_wet_soil(monty: Plant) -> None:
    kept(monty, "water", 9)
    watered(monty, 15, 12, 9, 6, 3, feedback=Feedback.STILL_WET)

    found = plant_findings(monty).findings

    assert [finding.code for finding in found] == ["early_still_wet"]
    assert found[0].details == {"every_days": 3.0, "suggested_days": 9.0, "count": 3, "of": 3}


def test_watered_early_with_the_soil_just_right_is_no_finding(monty: Plant) -> None:
    kept(monty, "water", 9)
    watered(monty, 15, 12, 9, 6, 3, feedback=Feedback.JUST_RIGHT)

    assert "early_still_wet" not in codes(monty)


# --- What Sunfleck already works out ----------------------------------------------------------


def test_a_routine_that_doesnt_match_the_schedule(monty: Plant) -> None:
    schedule = kept(monty, "water", 7, mode=ScheduleMode.PREDICTED)
    watered(monty, 48, 36, 24, 12)

    found = plant_findings(monty).findings

    assert found[0].code == "routine"
    assert found[0].details == {"schedule_id": schedule.pk, "schedule_days": 7, "your_days": 12}


def test_keeps_drying_out_with_its_pot(monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 21, 14, 7, feedback=Feedback.TOO_DRY)

    found = plant_findings(monty).findings

    assert found[0].code == "drying_out"
    assert found[0].details == {"pot_diameter_cm": 14, "pot_material": None}


def test_not_fed_for_more_than_twice_its_interval(monty: Plant) -> None:
    kept(monty, "fertilize", 14)

    found = plant_findings(monty).findings

    assert [finding.code for finding in found] == ["not_fed"]
    assert found[0].details == {"days": 180, "suggested_days": 14}


def test_a_soil_sensors_watering_point_is_good_news(monty: Plant) -> None:
    kept(monty, "water", 7)
    sensor = PlantSensorFactory.create(plant=monty, name="Monty's soil")
    PlantSensor.objects.filter(pk=sensor.pk).update(created_at=NOW - timedelta(days=30))
    for ago, answer, value in (
        (21, Feedback.TOO_DRY, 18.0),
        (14, Feedback.JUST_RIGHT, 31.0),
        (7, Feedback.JUST_RIGHT, 33.0),
    ):
        event = CareEventFactory.create(
            plant=monty, performed_at=NOW - timedelta(days=ago), feedback=answer
        )
        CareReadingFactory.create(
            event=event, value=value, measured_at=event.performed_at - timedelta(minutes=10)
        )
    found = plant_findings(monty).findings

    assert found[-1].code == "watering_point"
    assert found[-1].good
    assert found[-1].details == {"value": 32.0, "answers": 3, "sensor": "Monty's soil"}


def test_no_watering_point_until_the_answers_say_one(monty: Plant) -> None:
    kept(monty, "water", 7)
    PlantSensorFactory.create(plant=monty)

    assert "watering_point" not in codes(monty)


def test_most_important_first(monty: Plant) -> None:
    kept(monty, "water", 9)
    kept(monty, "fertilize", 14)
    watered(monty, 15, 12, 9, 6, 3, feedback=Feedback.STILL_WET)

    assert codes(monty) == ["early_still_wet", "not_fed"]


def test_nothing_to_change(monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 21, 14, 7, feedback=Feedback.JUST_RIGHT)

    found = plant_findings(monty)

    assert found.findings == []


def test_nothing_for_a_plant_no_longer_looked_after(monty: Plant) -> None:
    kept(monty, "fertilize", 14)
    Plant.objects.filter(pk=monty.pk).update(status=PlantStatus.DECEASED)
    monty.refresh_from_db()

    assert plant_findings(monty).findings == []


# --- The API ----------------------------------------------------------------------------------


def url(plant: Plant) -> str:
    return f"/api/v1/plants/{plant.pk}/findings"


def test_a_gardener_sees_what_the_data_shows(
    client_as: ClientAs, monty: Plant, django_assert_max_num_queries: DjangoAssertNumQueries
) -> None:
    predicted(monty)
    watered(monty, 40, 32, 24, 16, 8, feedback=Feedback.TOO_DRY)
    client = client_as(Role.GARDENER)

    with django_assert_max_num_queries(30):
        response = client.get(url(monty))

    assert response.status_code == 200
    body: dict[str, Any] = response.json()
    assert body["soil_answers"] == 5
    assert body["findings"][0] == {
        "code": "at_limit",
        "good": False,
        "details": {"answer": "too_dry", "count": 5, "of": 5, "limit": 0.6},
        "tried": None,
        "still_true": True,
    }


def test_only_for_those_who_can_act_on_it(client_as: ClientAs, monty: Plant) -> None:
    assert client_as(Role.VIEWER).get(url(monty)).status_code == 403


def test_not_for_another_households_plant(client_as: ClientAs, monty: Plant) -> None:
    other = PlantFactory.create()

    assert client_as(Role.ADMIN).get(url(other)).status_code == 404


# --- Worth a look ---------------------------------------------------------------------------


def another(room: Location, nickname: str) -> Plant:
    plant = PlantFactory.create(
        household=room.site.household,
        location=room,
        nickname=nickname,
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
    )
    Plant.objects.filter(pk=plant.pk).update(created_at=NOW - timedelta(days=180))
    plant.refresh_from_db()
    return plant


def in_the_dark(plant: Plant) -> None:
    assert plant.location is not None
    PlantLight.objects.create(
        plant=plant,
        light_source=WindowFactory.create(location=plant.location, direction="N"),
        distance_cm=300,
    )


def test_worth_a_look_names_the_plants_most_important_first(
    household: Household, room: Location, monty: Plant
) -> None:
    predicted(monty)
    watered(monty, 40, 32, 24, 16, 8, feedback=Feedback.TOO_DRY)
    in_the_dark(monty)
    fern = another(room, "Fern")
    kept(fern, "fertilize", 14)
    ivy = another(room, "Ivy")
    kept(ivy, "water", 7)
    watered(ivy, 21, 14, 7, feedback=Feedback.TOO_DRY)
    aloe = another(room, "Aloe")
    kept(aloe, "fertilize", 14)
    calm = another(room, "Calm")
    kept(calm, "water", 7)
    watered(calm, 14, 7, feedback=Feedback.JUST_RIGHT)

    found = worth_a_look(household)

    assert [(item.plant.nickname, item.codes) for item in found] == [
        ("Monty", ["at_limit", "low_light"]),
        ("Ivy", ["drying_out"]),
        ("Aloe", ["not_fed"]),
        ("Fern", ["not_fed"]),
    ]


def test_worth_a_look_agrees_with_each_plants_page(
    household: Household, room: Location, monty: Plant
) -> None:
    predicted(monty)
    watered(monty, 40, 32, 24, 16, 8, feedback=Feedback.STILL_WET)
    ivy = another(room, "Ivy")
    kept(ivy, "water", 7)
    watered(ivy, 21, 14, 7, feedback=Feedback.TOO_DRY)
    in_the_dark(ivy)
    fern = another(room, "Fern")
    kept(fern, "fertilize", 14)
    CareEventFactory.create(
        plant=fern, care_type=builtin("fertilize"), performed_at=NOW - timedelta(days=40)
    )

    for item in worth_a_look(household):
        on_its_page = [finding.code for finding in plant_findings(item.plant).findings]
        assert item.codes == [code for code in on_its_page if code in HOUSEHOLD_CODES]


def test_worth_a_look_in_the_same_queries_however_many_plants(
    household: Household,
    room: Location,
    monty: Plant,
    django_assert_num_queries: DjangoAssertNumQueries,
) -> None:
    def plant_with_findings(nickname: str) -> None:
        plant = another(room, nickname)
        predicted(plant)
        kept(plant, "fertilize", 14)
        watered(plant, 40, 32, 24, 16, 8, feedback=Feedback.TOO_DRY)
        in_the_dark(plant)

    plant_with_findings("Ivy")
    worth_a_look(household)  # works out the schedules once
    with CaptureQueriesContext(connection) as one:
        worth_a_look(household)
    for nickname in ("Fern", "Aloe", "Basil"):
        plant_with_findings(nickname)
    worth_a_look(household)

    with django_assert_num_queries(len(one.captured_queries)):
        assert len(worth_a_look(household)) == 4


def test_looking_back_names_ten_and_counts_them_all(
    client_as: ClientAs, room: Location, monty: Plant
) -> None:
    for number in range(12):
        kept(another(room, f"Plant {number:02}"), "fertilize", 14)

    body = client_as(Role.GARDENER).get("/api/v1/household/worth-a-look").json()

    assert body["count"] == 12
    assert len(body["items"]) == 10
    assert body["items"][0]["nickname"] == "Plant 00"
    assert body["items"][0]["findings"] == ["not_fed"]


def test_worth_a_look_only_for_those_who_can_act_on_it(client_as: ClientAs) -> None:
    assert client_as(Role.VIEWER).get("/api/v1/household/worth-a-look").status_code == 403
