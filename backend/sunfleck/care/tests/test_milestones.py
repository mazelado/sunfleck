"""Gentle milestones: a year with a plant, and watering learned together (the Wisteria plan)."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime

import pytest
import time_machine
from django.db import connection
from django.test import Client
from django.test.utils import CaptureQueriesContext

from sunfleck.accounts.models import Household, Role
from sunfleck.care.milestones import LEARNED_IN_A_ROW
from sunfleck.care.models import CareSchedule, Feedback
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.garden.models import Harvest
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Flowering, Plant, PlantStatus
from sunfleck.plants.tests.factories import PlantFactory

ClientAs = Callable[[Role], Client]
NOW = datetime(2026, 12, 4, 10, tzinfo=UTC)

pytestmark = pytest.mark.django_db

JUST_RIGHT, TOO_DRY, STILL_WET = Feedback.JUST_RIGHT, Feedback.TOO_DRY, Feedback.STILL_WET


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


def _added(plant: Plant, day: date) -> Plant:
    """Say the plant was added to Sunfleck on `day`."""
    Plant.objects.filter(pk=plant.pk).update(
        created_at=datetime(day.year, day.month, day.day, 12, tzinfo=UTC)
    )
    plant.refresh_from_db()
    return plant


@pytest.fixture
def fern(household: Household) -> Plant:
    plant = PlantFactory.create(
        household=household,
        location=LocationFactory.create(site__household=household),
        nickname="Fern",
        acquired_on=date(2024, 12, 4),
    )
    return _added(plant, date(2024, 12, 4))


def _milestones(client_as: ClientAs, plant: Plant) -> list[dict[str, object]]:
    response = client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/milestones")
    assert response.status_code == 200
    body = response.json()
    assert body["count"] == len(body["items"])
    return list(body["items"])


def test_a_year_with_a_plant_and_each_year_after(client_as: ClientAs, fern: Plant) -> None:
    assert _milestones(client_as, fern) == [
        {
            "kind": "year",
            "plant_id": fern.pk,
            "plant_nickname": "Fern",
            "reached_on": "2026-12-04",
            "years": 2,
            "propagation_method": None,
            "parent_nickname": None,
            "first_flowered_on": None,
        },
        {
            "kind": "year",
            "plant_id": fern.pk,
            "plant_nickname": "Fern",
            "reached_on": "2025-12-04",
            "years": 1,
            "propagation_method": None,
            "parent_nickname": None,
            "first_flowered_on": None,
        },
    ]


def test_only_years_reached_since_it_was_added(client_as: ClientAs, fern: Plant) -> None:
    Plant.objects.filter(pk=fern.pk).update(acquired_on=date(2019, 6, 1))
    _added(fern, date(2025, 1, 10))

    found = _milestones(client_as, fern)

    assert [(item["reached_on"], item["years"]) for item in found] == [
        ("2026-06-01", 7),
        ("2025-06-01", 6),
    ]


def test_a_year_counts_from_the_day_it_was_added_without_an_arrival_day(
    client_as: ClientAs, fern: Plant
) -> None:
    Plant.objects.filter(pk=fern.pk).update(acquired_on=None)
    _added(fern, date(2025, 12, 5))

    assert _milestones(client_as, fern) == []  # a year tomorrow


@pytest.mark.parametrize("arrives", [date(2026, 12, 5), date(9999, 5, 1)])
def test_a_plant_that_hasnt_arrived_yet_has_no_years(
    client_as: ClientAs, fern: Plant, arrives: date
) -> None:
    fern.acquired_on = arrives
    fern.save()

    answer = client_as(Role.VIEWER).get("/api/v1/milestones")

    assert answer.status_code == 200
    assert answer.json()["items"] == []


def test_29_february_is_remembered_on_28_february(client_as: ClientAs, fern: Plant) -> None:
    Plant.objects.filter(pk=fern.pk).update(acquired_on=date(2024, 2, 29))

    found = _milestones(client_as, fern)

    assert [item["reached_on"] for item in found] == ["2026-02-28", "2025-02-28"]


@pytest.mark.parametrize("status", [PlantStatus.DECEASED, PlantStatus.GIFTED])
def test_no_milestones_once_a_plant_is_gone(
    client_as: ClientAs, fern: Plant, status: PlantStatus
) -> None:
    Plant.objects.filter(pk=fern.pk).update(status=status)

    assert _milestones(client_as, fern) == []


def test_a_cutting_that_took(client_as: ClientAs, fern: Plant, household: Household) -> None:
    cutting = PlantFactory.create(
        household=household,
        nickname="Fern (cutting)",
        parent=fern,
        propagation_method="cutting",
        acquired_on=date(2026, 3, 1),
        took_on=date(2026, 4, 20),
    )
    sown = PlantFactory.create(
        household=household, propagation_method="seed", acquired_on=date(2026, 3, 1)
    )
    orphan = PlantFactory.create(
        household=household, propagation_method="division", took_on=date(2026, 5, 2)
    )

    assert _milestones(client_as, cutting) == [
        {
            "kind": "took",
            "plant_id": cutting.pk,
            "plant_nickname": "Fern (cutting)",
            "reached_on": "2026-04-20",
            "years": None,
            "propagation_method": "cutting",
            "parent_nickname": "Fern",
            "first_flowered_on": None,
        }
    ]
    assert _milestones(client_as, sown) == []  # sown, never propagating: it didn't "take"
    found = _milestones(client_as, orphan)
    assert [(item["kind"], item["parent_nickname"]) for item in found] == [("took", None)]


def _water(plant: Plant, answers: list[str], *, month: int = 6) -> None:
    for day, answer in enumerate(answers, start=1):
        CareEventFactory.create(
            plant=plant,
            performed_at=datetime(2026, month, day, 9, tzinfo=UTC),
            feedback=answer,
            skipped=answer == STILL_WET,
        )


def _learned(found: list[dict[str, object]]) -> list[object]:
    return [item["reached_on"] for item in found if item["kind"] == "learned"]


@pytest.fixture
def watered(fern: Plant) -> Plant:
    CareSchedule.objects.create(plant=fern, care_type=builtin("water"), started_on=date(2026, 1, 1))
    return fern


def test_watering_learned_after_a_miss(client_as: ClientAs, watered: Plant) -> None:
    # Too dry, just right twice, still wet, then the fifth "just right" in a row on day 9.
    _water(watered, [TOO_DRY, JUST_RIGHT, JUST_RIGHT, STILL_WET, *[JUST_RIGHT] * 4, JUST_RIGHT])

    assert _learned(_milestones(client_as, watered)) == ["2026-06-09"]


def test_learned_once_and_kept(client_as: ClientAs, watered: Plant) -> None:
    _water(watered, [STILL_WET, *[JUST_RIGHT] * LEARNED_IN_A_ROW, TOO_DRY])
    _water(watered, [*[JUST_RIGHT] * LEARNED_IN_A_ROW], month=7)

    assert _learned(_milestones(client_as, watered)) == ["2026-06-06"]


def test_right_from_the_start_is_nothing_learned(client_as: ClientAs, watered: Plant) -> None:
    _water(watered, [JUST_RIGHT] * 10)

    assert _learned(_milestones(client_as, watered)) == []


def test_answers_without_a_watering_schedule_or_estimated_dont_count(
    client_as: ClientAs, fern: Plant
) -> None:
    _water(fern, [TOO_DRY, *[JUST_RIGHT] * LEARNED_IN_A_ROW])
    assert _learned(_milestones(client_as, fern)) == []  # no watering schedule

    CareSchedule.objects.create(plant=fern, care_type=builtin("water"), started_on=date(2026, 1, 1))
    fern.care_events.filter(performed_at__day=6).update(estimated=True)
    assert _learned(_milestones(client_as, fern)) == []  # only 4 in a row now


def test_learned_is_on_the_day_where_the_plant_grows(
    client_as: ClientAs, household: Household
) -> None:
    plant = PlantFactory.create(
        household=household,
        location=LocationFactory.create(
            site__household=household, site__timezone="America/Los_Angeles"
        ),
        acquired_on=date(2026, 1, 1),
    )
    CareSchedule.objects.create(
        plant=plant, care_type=builtin("water"), started_on=date(2026, 1, 1)
    )
    _water(plant, [TOO_DRY, *[JUST_RIGHT] * (LEARNED_IN_A_ROW - 1)])
    # The fifth: 03:00 UTC on 8 June is the evening of 7 June in Los Angeles.
    CareEventFactory.create(
        plant=plant, performed_at=datetime(2026, 6, 8, 3, tzinfo=UTC), feedback=JUST_RIGHT
    )

    assert _learned(_milestones(client_as, plant)) == ["2026-06-07"]


def test_the_queries_dont_grow_with_care(client_as: ClientAs, watered: Plant) -> None:
    client = client_as(Role.VIEWER)
    url = f"/api/v1/plants/{watered.pk}/milestones"
    _water(watered, [TOO_DRY])
    with CaptureQueriesContext(connection) as few:
        client.get(url)
    _water(watered, [*[JUST_RIGHT] * 20], month=7)
    with CaptureQueriesContext(connection) as many:
        client.get(url)

    assert len(many) == len(few)


def test_another_households_plant_is_not_found(client_as: ClientAs, household: Household) -> None:
    other = PlantFactory.create()

    response = client_as(Role.VIEWER).get(f"/api/v1/plants/{other.pk}/milestones")

    assert response.status_code == 404


# --- Flowers and first fruits (the Xerochrysum plan) -------------------------------------------


def _flower(plant: Plant, *periods: tuple[date, date | None]) -> None:
    for started_on, ended_on in periods:
        Flowering.objects.create(plant=plant, started_on=started_on, ended_on=ended_on)


def _kinds(found: list[dict[str, object]], *kinds: str) -> list[tuple[object, ...]]:
    return [
        (item["kind"], item["reached_on"], item["first_flowered_on"])
        for item in found
        if item["kind"] in kinds
    ]


def test_first_flowers_and_flowered_again(client_as: ClientAs, fern: Plant) -> None:
    _flower(
        fern,
        (date(2025, 2, 1), date(2025, 3, 15)),
        # Again within half a year: not yet flowering again.
        (date(2025, 7, 1), date(2025, 7, 20)),
        (date(2025, 8, 3), date(2025, 9, 1)),
        (date(2026, 2, 10), None),
    )

    found = _milestones(client_as, fern)

    assert _kinds(found, "flowered", "flowered_again") == [
        # 3 August is the first start at least 183 days after 1 February.
        ("flowered_again", "2025-08-03", "2025-02-01"),
        ("flowered", "2025-02-01", None),
    ]


def test_first_flowers_only_since_it_was_added(client_as: ClientAs, fern: Plant) -> None:
    # Flowered before it was added, entered afterwards; then again under your care.
    _flower(fern, (date(2024, 3, 1), date(2024, 4, 1)), (date(2025, 3, 5), date(2025, 4, 1)))

    found = _milestones(client_as, fern)

    # The same day: by kind.
    assert _kinds(found, "flowered", "flowered_again") == [
        ("flowered", "2025-03-05", None),
        ("flowered_again", "2025-03-05", "2024-03-01"),
    ]


def test_flowering_before_it_was_added_is_no_milestone(client_as: ClientAs, fern: Plant) -> None:
    _flower(fern, (date(2024, 3, 1), date(2024, 4, 1)), (date(2024, 9, 5), date(2024, 10, 1)))

    assert _kinds(_milestones(client_as, fern), "flowered", "flowered_again") == []


def test_first_harvest_only_while_garden_is_on(
    client_as: ClientAs, fern: Plant, household: Household
) -> None:
    for day in (date(2026, 7, 12), date(2026, 8, 1)):
        Harvest.objects.create(plant=fern, harvested_on=day)

    household.garden = False
    household.save()
    without_garden = _milestones(client_as, fern)
    household.garden = True
    household.save()
    with_garden = _milestones(client_as, fern)

    assert _kinds(without_garden, "harvest") == []
    assert _kinds(with_garden, "harvest") == [("harvest", "2026-07-12", None)]


def test_no_flowers_or_harvests_once_a_plant_is_gone(
    client_as: ClientAs, fern: Plant, household: Household
) -> None:
    household.garden = True
    household.save()
    _flower(fern, (date(2025, 3, 1), date(2025, 4, 1)))
    Harvest.objects.create(plant=fern, harvested_on=date(2026, 7, 12))
    Plant.objects.filter(pk=fern.pk).update(status=PlantStatus.DECEASED)

    assert _milestones(client_as, fern) == []


# --- The household's, lately (Today and Looking back) ------------------------------------------


def _lately(client_as: ClientAs, days: int | None = None) -> list[tuple[object, ...]]:
    query = f"?days={days}" if days else ""
    response = client_as(Role.VIEWER).get(f"/api/v1/milestones{query}")
    assert response.status_code == 200
    return [
        (item["plant_nickname"], item["kind"], item["reached_on"])
        for item in response.json()["items"]
    ]


def test_the_households_milestones_lately(
    client_as: ClientAs, fern: Plant, household: Household
) -> None:
    ivy = PlantFactory.create(household=household, nickname="Ivy", acquired_on=date(2025, 11, 29))
    _added(ivy, date(2025, 11, 29))
    gone = PlantFactory.create(household=household, acquired_on=date(2025, 12, 1))
    _added(gone, date(2025, 12, 1))
    Plant.objects.filter(pk=gone.pk).update(status=PlantStatus.GIFTED)
    PlantFactory.create(acquired_on=date(2025, 12, 2))  # another household's

    assert _lately(client_as, 7) == [
        ("Fern", "year", "2026-12-04"),
        ("Ivy", "year", "2026-11-29"),
    ]
    assert _lately(client_as, 5) == [("Fern", "year", "2026-12-04")]
    # By default the last 365 days, today included: not the same day a year ago.
    assert _lately(client_as) == _lately(client_as, 7)
    assert _lately(client_as, 366)[-1] == ("Fern", "year", "2025-12-04")


def test_the_households_milestones_take_few_queries(
    client_as: ClientAs, household: Household
) -> None:
    client = client_as(Role.VIEWER)

    def plant() -> None:
        added = PlantFactory.create(
            household=household,
            location=LocationFactory.create(site__household=household),
            parent=PlantFactory.create(household=household),
            propagation_method="cutting",
            took_on=date(2026, 12, 1),
        )
        CareSchedule.objects.create(
            plant=added, care_type=builtin("water"), started_on=date(2026, 1, 1)
        )
        _water(added, [TOO_DRY, *[JUST_RIGHT] * LEARNED_IN_A_ROW])
        _added(added, date(2025, 12, 10))
        _flower(added, (date(2026, 1, 2), date(2026, 2, 1)), (date(2026, 8, 1), None))
        Harvest.objects.create(plant=added, harvested_on=date(2026, 9, 1))

    household.garden = True
    household.save()
    plant()
    with CaptureQueriesContext(connection) as few:
        client.get("/api/v1/milestones")
    for _ in range(4):
        plant()
    with CaptureQueriesContext(connection) as many:
        response = client.get("/api/v1/milestones")

    # Each plant took, learned, flowered, flowered again and was harvested.
    assert response.json()["count"] == 5 * 5
    assert len(many) == len(few)
