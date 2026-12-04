import json
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from typing import Any

import pytest
import time_machine
from django.db import IntegrityError, transaction
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.tests.factories import HouseholdFactory
from sunfleck.places.models import Location, Site
from sunfleck.plants.models import Flowering, Plant, PlantStatus
from sunfleck.plants.services import asks_if_still_in_flower
from sunfleck.plants.tests.factories import PlantFactory

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db

# 23:30 on 1 June in UTC is already 2 June in Auckland.
NOW = datetime(2027, 6, 1, 23, 30, tzinfo=UTC)


def send(client: Client, method: str, url: str, data: dict[str, Any] | None = None) -> Any:
    return client.generic(method, url, json.dumps(data or {}), content_type="application/json")


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


@pytest.fixture
def fern(household: Household) -> Plant:
    site = Site.objects.create(
        household=household,
        name="Home",
        latitude=-36.8,
        longitude=174.8,
        timezone="Pacific/Auckland",
    )
    location = Location.objects.create(site=site, name="Lounge", kind="indoor")
    return PlantFactory.create(household=household, nickname="Fern", location=location)


def url(plant: Plant) -> str:
    return f"/api/v1/plants/{plant.pk}/flowerings"


def test_in_flower_then_finished_flowering(client_as: ClientAs, fern: Plant) -> None:
    client = client_as(Role.GARDENER)

    started = send(client, "POST", url(fern), {"started_on": "2027-06-02", "notes": " Pink "})
    flowering_id = started.json()["id"]
    finished = send(
        client,
        "PUT",
        f"/api/v1/flowerings/{flowering_id}",
        {"started_on": "2027-06-02", "ended_on": "2027-06-02", "notes": "Pink"},
    )

    assert started.status_code == 201
    assert started.json() == {
        "id": flowering_id,
        "started_on": "2027-06-02",
        "ended_on": None,
        "notes": "Pink",
        "logged_by": fern.household.memberships.get().user.get_full_name(),
        "ask_if_still_in_flower": False,
    }
    assert finished.status_code == 200
    assert finished.json()["ended_on"] == "2027-06-02"


def test_days_are_where_the_plant_grows_and_cant_be_in_the_future(
    client_as: ClientAs, fern: Plant
) -> None:
    client = client_as(Role.GARDENER)

    tomorrow = send(client, "POST", url(fern), {"started_on": "2027-06-03"})
    ends_tomorrow = send(
        client, "POST", url(fern), {"started_on": "2027-05-01", "ended_on": "2027-06-03"}
    )
    backwards = send(
        client, "POST", url(fern), {"started_on": "2027-05-01", "ended_on": "2027-04-30"}
    )

    assert tomorrow.json()["error"] == {
        "code": "flowering_in_future",
        "message": "This day hasn't come yet.",
        "details": {"field": "started_on"},
    }
    assert ends_tomorrow.json()["error"]["details"] == {"field": "ended_on"}
    assert backwards.json()["error"]["code"] == "flowering_ends_before_it_starts"
    assert not Flowering.objects.exists()


def test_only_one_time_in_flower_is_open_and_times_dont_overlap(
    client_as: ClientAs, fern: Plant
) -> None:
    client = client_as(Role.GARDENER)
    Flowering.objects.create(plant=fern, started_on=date(2027, 1, 10), ended_on=date(2027, 2, 20))
    send(client, "POST", url(fern), {"started_on": "2027-05-01"})

    again = send(client, "POST", url(fern), {"started_on": "2027-05-20"})
    inside = send(client, "POST", url(fern), {"started_on": "2027-02-01", "ended_on": "2027-03-01"})
    before = send(client, "POST", url(fern), {"started_on": "2026-12-01", "ended_on": "2027-01-10"})
    between = send(
        client, "POST", url(fern), {"started_on": "2027-03-01", "ended_on": "2027-04-30"}
    )

    assert again.json()["error"]["code"] == "already_in_flower"
    assert inside.json()["error"]["code"] == "flowering_overlaps"
    assert before.json()["error"]["code"] == "flowering_overlaps"
    assert between.status_code == 201
    assert fern.flowerings.count() == 3


def test_a_time_in_flower_can_be_changed_without_overlapping_itself(
    client_as: ClientAs, fern: Plant
) -> None:
    flowering = Flowering.objects.create(plant=fern, started_on=date(2027, 5, 1))
    edit = f"/api/v1/flowerings/{flowering.pk}"

    moved = send(client_as(Role.GARDENER), "PUT", edit, {"started_on": "2027-04-20"})

    assert moved.status_code == 200
    flowering.refresh_from_db()
    assert (flowering.started_on, flowering.ended_on) == (date(2027, 4, 20), None)


def test_the_page_asks_if_its_still_in_flower_after_12_weeks(
    client_as: ClientAs, fern: Plant
) -> None:
    client = client_as(Role.GARDENER)
    # 2 June where it grows: 12 weeks after 10 March.
    long_ago = Flowering.objects.create(plant=fern, started_on=date(2027, 3, 10))
    earlier = Flowering.objects.create(
        plant=fern, started_on=date(2026, 3, 10), ended_on=date(2026, 9, 1)
    )

    asked = client.get(url(fern)).json()["items"]
    yes = send(client, "POST", f"/api/v1/flowerings/{long_ago.pk}/still-in-flower")
    closed = send(client, "POST", f"/api/v1/flowerings/{earlier.pk}/still-in-flower")

    assert [item["ask_if_still_in_flower"] for item in asked] == [True, False]
    assert yes.json()["ask_if_still_in_flower"] is False
    long_ago.refresh_from_db()
    assert long_ago.confirmed_on == date(2027, 6, 2)
    assert closed.json()["error"]["code"] == "flowering_finished"
    # Asked again 12 weeks after it was confirmed, not before.
    assert not asks_if_still_in_flower(long_ago, date(2027, 8, 24))
    assert asks_if_still_in_flower(long_ago, date(2027, 8, 25))


def test_a_plant_no_longer_looked_after_cant_start_flowering(
    client_as: ClientAs, fern: Plant
) -> None:
    Plant.objects.filter(pk=fern.pk).update(status=PlantStatus.DECEASED)

    response = send(client_as(Role.GARDENER), "POST", url(fern), {"started_on": "2027-05-01"})

    assert response.json()["error"]["code"] == "plant_not_cared_for"


def test_viewers_see_flowering_and_only_gardeners_change_it(
    client_as: ClientAs, fern: Plant
) -> None:
    flowering = Flowering.objects.create(plant=fern, started_on=date(2027, 5, 1))
    other = Flowering.objects.create(
        plant=PlantFactory.create(household=HouseholdFactory.create()), started_on=date(2027, 5, 1)
    )
    viewer = client_as(Role.VIEWER)

    assert viewer.get(url(fern)).json()["count"] == 1
    assert send(viewer, "POST", url(fern), {"started_on": "2027-05-18"}).status_code == 403
    assert send(viewer, "DELETE", f"/api/v1/flowerings/{flowering.pk}").status_code == 403
    gardener = client_as(Role.GARDENER)
    assert send(gardener, "DELETE", f"/api/v1/flowerings/{other.pk}").status_code == 404
    assert send(gardener, "DELETE", f"/api/v1/flowerings/{flowering.pk}").status_code == 204
    assert gardener.get("/api/v1/plants/999999/flowerings").status_code == 404


def test_the_database_keeps_one_open_time_and_ends_after_starts(fern: Plant) -> None:
    Flowering.objects.create(plant=fern, started_on=date(2027, 5, 1))

    with pytest.raises(IntegrityError), transaction.atomic():
        Flowering.objects.create(plant=fern, started_on=date(2027, 5, 2))
    with pytest.raises(IntegrityError), transaction.atomic():
        Flowering.objects.create(plant=fern, started_on=date(2027, 5, 2), ended_on=date(2027, 5, 1))


def test_listing_flowering_takes_few_queries(
    client_as: ClientAs, fern: Plant, django_assert_max_num_queries: Any
) -> None:
    client = client_as(Role.VIEWER)
    for year in range(2015, 2027):
        Flowering.objects.create(plant=fern, started_on=date(year, 3, 1), ended_on=date(year, 4, 1))

    with django_assert_max_num_queries(8):
        assert client.get(url(fern)).json()["count"] == 12
