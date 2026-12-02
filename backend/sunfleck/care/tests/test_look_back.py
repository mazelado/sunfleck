"""Looking back at a plant that died: the facts, and what the household thinks happened."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care.models import CareSchedule, Feedback, ScheduleAdjustment
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.places.tests.factories import LocationFactory, WindowFactory
from sunfleck.plants.models import Plant, PlantLight, PlantStatus
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import CareArchetype

ClientAs = Callable[[Role], Client]
NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


def _at(month: int, day: int, hour: int = 9) -> datetime:
    return datetime(2026, month, day, hour, tzinfo=UTC)


@pytest.fixture
def fern(household: Household) -> Plant:
    location = LocationFactory.create(site__household=household, name="Hall")
    plant = PlantFactory.create(
        household=household,
        location=location,
        nickname="Fern",
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
        acquired_on=date(2025, 9, 1),
        status=PlantStatus.DECEASED,
        status_since=date(2026, 4, 10),
    )
    PlantLight.objects.create(
        plant=plant, light_source=WindowFactory.create(location=location, direction="N")
    )
    return plant


def test_the_facts_of_a_plant_that_died(client_as: ClientAs, fern: Plant) -> None:
    schedule = CareSchedule.objects.create(
        plant=fern, care_type=builtin("water"), started_on=date(2025, 9, 1)
    )
    ScheduleAdjustment.objects.create(schedule=schedule, calculated_at=_at(1, 1), interval_days=9)
    for day, feedback in [(1, ""), (4, Feedback.STILL_WET), (7, Feedback.STILL_WET), (10, "")]:
        CareEventFactory.create(plant=fern, performed_at=_at(3, day), feedback=feedback)
    CareEventFactory.create(plant=fern, performed_at=_at(3, 13), skipped=True)  # not watered
    CareEventFactory.create(plant=fern, care_type=builtin("fertilize"), performed_at=_at(3, 20))
    CareEventFactory.create(plant=fern, performed_at=_at(4, 12), estimated=True)

    response = client_as(Role.VIEWER).get(f"/api/v1/plants/{fern.pk}/looking-back")

    assert response.status_code == 200
    body = response.json()
    assert (body["arrived_on"], body["died_on"]) == ("2025-09-01", "2026-04-10")
    assert body["watering"] == {
        "days": 183,
        "waterings": 4,
        "every_days": 3.0,
        "suggested_days": 9.0,
    }
    assert body["soil"] == {"too_dry": 0, "just_right": 0, "still_wet": 2}
    assert body["light"]["dli"] < body["light"]["ideal"]
    assert body["last_care"]["care_type"]["key"] == "fertilize"
    assert body["last_care"]["performed_at"].startswith("2026-03-20")


def test_without_care_there_are_fewer_facts(client_as: ClientAs, fern: Plant) -> None:
    Plant.objects.filter(pk=fern.pk).update(acquired_on=None, status_since=None)
    CareSchedule.objects.create(plant=fern, care_type=builtin("water"), started_on=date(2026, 1, 1))
    CareEventFactory.create(plant=fern, performed_at=_at(3, 1))

    body = client_as(Role.VIEWER).get(f"/api/v1/plants/{fern.pk}/looking-back").json()

    assert body["arrived_on"] == "2026-04-15"  # the day it was added
    assert body["died_on"] is None
    assert (body["watering"], body["soil"]) == (None, None)
    assert body["last_care"]["care_type"]["key"] == "water"


def test_only_for_a_plant_that_died(client_as: ClientAs, fern: Plant) -> None:
    Plant.objects.filter(pk=fern.pk).update(status=PlantStatus.ACTIVE)

    response = client_as(Role.VIEWER).get(f"/api/v1/plants/{fern.pk}/looking-back")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "not_died"


# --- What the household thinks happened -------------------------------------------------------


def test_a_gardener_notes_what_happened_and_can_clear_it(client_as: ClientAs, fern: Plant) -> None:
    client = client_as(Role.GARDENER)
    url = f"/api/v1/plants/{fern.pk}/loss-cause"

    response = client.put(url, {"cause": "too_much_water"}, content_type="application/json")

    assert response.status_code == 200
    assert response.json()["loss_cause"] == "too_much_water"
    response = client.put(url, {"cause": None}, content_type="application/json")
    assert response.json()["loss_cause"] is None


def test_only_a_plant_that_died_has_a_cause(client_as: ClientAs, fern: Plant) -> None:
    Plant.objects.filter(pk=fern.pk).update(status=PlantStatus.ACTIVE)

    response = client_as(Role.ADMIN).put(
        f"/api/v1/plants/{fern.pk}/loss-cause",
        {"cause": "old_age"},
        content_type="application/json",
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "not_died"


def test_bringing_a_plant_back_forgets_the_cause(client_as: ClientAs, fern: Plant) -> None:
    Plant.objects.filter(pk=fern.pk).update(loss_cause="light")
    client = client_as(Role.GARDENER)

    response = client.put(
        f"/api/v1/plants/{fern.pk}",
        {"nickname": "Fern", "status": "active", "location_id": fern.location_id},
        content_type="application/json",
    )

    assert response.status_code == 200, response.content
    assert response.json()["loss_cause"] is None
