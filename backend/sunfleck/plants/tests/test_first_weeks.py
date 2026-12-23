from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.plants import services
from sunfleck.plants.models import Plant, PlantStatus, PropagationMethod
from sunfleck.plants.services import PlantData
from sunfleck.plants.tests.factories import PlantFactory

pytestmark = pytest.mark.django_db

ClientAs = Callable[[Role], Client]
NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)
TODAY = date(2026, 4, 15)


@pytest.fixture(autouse=True)
def _today() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


def _new(household: Household, **fields: Any) -> Plant:
    return services.create_plant(household, PlantData("Monty", **fields), new_arrival=True)


@pytest.mark.parametrize(
    ("acquired_on", "tips"),
    [
        (None, True),  # added today
        (TODAY - timedelta(days=27), True),
        (TODAY - timedelta(days=28), False),  # four weeks ago: settled in
        (TODAY + timedelta(days=1), False),  # not here yet
    ],
)
def test_a_plant_that_just_arrived_gets_tips_for_its_first_weeks(
    household: Household, acquired_on: date | None, tips: bool
) -> None:
    plant = _new(household, acquired_on=acquired_on)

    assert plant.first_weeks_tips is tips
    assert services.first_weeks_day(plant) == (
        (TODAY - (acquired_on or TODAY)).days if tips else None
    )


def test_plants_grown_at_home_or_not_active_get_none(household: Household) -> None:
    propagating = _new(household, status=PlantStatus.PROPAGATING)
    dormant = _new(household, status=PlantStatus.DORMANT)
    # Added by a script, or sown: not a new arrival.
    made = services.create_plant(household, PlantData("Seedlings"))
    cutting = services.propagate(
        PlantFactory.create(household=household),
        services.PropagationData(method=PropagationMethod.CUTTING),
    )[0]

    assert not any(p.first_weeks_tips for p in (propagating, dormant, made, cutting))


def test_the_tips_stop_after_four_weeks(household: Household) -> None:
    plant = _new(household, acquired_on=TODAY - timedelta(days=20))

    with time_machine.travel(NOW + timedelta(days=8), tick=False):
        after = services.first_weeks_day(plant)

    assert services.first_weeks_day(plant) == 20
    assert after is None


def test_a_gardener_adds_a_plant_with_tips_and_closes_them(
    client_as: ClientAs, household: Household
) -> None:
    gardener = client_as(Role.GARDENER)

    added = gardener.post(
        "/api/v1/plants",
        {"nickname": "Fern", "acquired_on": "2026-04-08"},
        content_type="application/json",
    ).json()
    closed = gardener.delete(f"/api/v1/plants/{added['id']}/first-weeks")

    assert added["first_weeks_day"] == 7
    assert closed.status_code == 200
    assert closed.json()["first_weeks_day"] is None
    assert not Plant.objects.get(pk=added["id"]).first_weeks_tips


def test_closing_the_tips_can_be_undone(client_as: ClientAs, household: Household) -> None:
    plant = services.close_first_weeks(_new(household, acquired_on=TODAY - timedelta(days=7)))
    old = PlantFactory.create(household=household, acquired_on=TODAY - timedelta(days=90))
    url = "/api/v1/plants/{}/first-weeks"

    refused = client_as(Role.VIEWER).post(url.format(plant.pk))
    gardener = client_as(Role.GARDENER)

    assert refused.status_code == 403
    assert gardener.post(url.format(plant.pk)).json()["first_weeks_day"] == 7
    # A plant that isn't new doesn't get them.
    assert gardener.post(url.format(old.pk)).json()["first_weeks_day"] is None


def test_viewers_cant_close_the_tips(client_as: ClientAs, household: Household) -> None:
    plant = _new(household)

    response = client_as(Role.VIEWER).delete(f"/api/v1/plants/{plant.pk}/first-weeks")

    assert response.status_code == 403
    plant.refresh_from_db()
    assert plant.first_weeks_tips
