import json
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.tests.factories import HouseholdFactory
from sunfleck.care import services, usage
from sunfleck.care.models import DoseUnit, Fertilizer, FertilizerForm
from sunfleck.care.services import CareError, FertilizerData
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.plants.tests.factories import PlantFactory

ClientAs = Callable[[Role], Client]

TOMATO_FEED = {
    "name": "Tomato feed",
    "form": "liquid",
    "nitrogen": 4,
    "phosphorus": 1.5,
    "potassium": 8,
    "dose_amount": 20,
    "dose_unit": "ml",
    "dose_water_litres": 4.5,
    "notes": "Once the first fruit has set.",
}


def send(client: Client, method: str, url: str, data: dict[str, Any] | None = None) -> Any:
    return client.generic(method, url, json.dumps(data or {}), content_type="application/json")


# --- Services ---------------------------------------------------------------------------------


@pytest.mark.django_db
def test_a_fertilizer_is_saved_with_its_dose(household: Household) -> None:
    fertilizer = services.create_fertilizer(
        household,
        FertilizerData(
            "  Tomato feed ",
            nitrogen=4,
            phosphorus=1.5,
            potassium=8,
            dose_amount=20,
            dose_unit=DoseUnit.MILLILITRES,
            dose_water_litres=4.5,
        ),
    )

    fertilizer.refresh_from_db()
    assert fertilizer.name == "Tomato feed"
    assert (fertilizer.nitrogen, fertilizer.phosphorus, fertilizer.potassium) == (4, 1.5, 8)
    assert (fertilizer.dose_amount, fertilizer.dose_unit, fertilizer.dose_water_litres) == (
        20,
        "ml",
        4.5,
    )


@pytest.mark.django_db
def test_a_slow_release_fertilizer_lasts_some_weeks(household: Household) -> None:
    fertilizer = services.create_fertilizer(
        household, FertilizerData("Granules", form=FertilizerForm.SLOW_RELEASE, lasts_weeks=12)
    )

    assert fertilizer.lasts_weeks == 12
    assert fertilizer.dose_unit == ""


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("data", "code", "field"),
    [
        (FertilizerData("A", nitrogen=10), "npk_incomplete", "nitrogen"),
        (
            FertilizerData("A", nitrogen=60, phosphorus=30, potassium=20),
            "npk_too_high",
            "nitrogen",
        ),
        (FertilizerData("A", dose_amount=5), "dose_incomplete", "dose_amount"),
        (
            FertilizerData(
                "A",
                form=FertilizerForm.OTHER,
                dose_amount=5,
                dose_unit=DoseUnit.GRAMS,
                dose_water_litres=1,
            ),
            "dose_not_liquid",
            "dose_amount",
        ),
        (FertilizerData("A", lasts_weeks=8), "lasts_not_slow_release", "lasts_weeks"),
    ],
)
def test_what_is_given_must_fit_together(
    household: Household, data: FertilizerData, code: str, field: str
) -> None:
    with pytest.raises(CareError) as raised:
        services.create_fertilizer(household, data)

    assert (raised.value.code, raised.value.field) == (code, field)
    assert not Fertilizer.objects.exists()


@pytest.mark.django_db
def test_names_are_unique_in_a_household_whatever_the_case(household: Household) -> None:
    services.create_fertilizer(household, FertilizerData("Tomato feed"))
    other = services.create_fertilizer(household, FertilizerData("Rose feed"))
    services.create_fertilizer(HouseholdFactory.create(), FertilizerData("Tomato feed"))

    with pytest.raises(CareError) as raised:
        services.create_fertilizer(household, FertilizerData("TOMATO FEED"))
    with pytest.raises(CareError):
        services.update_fertilizer(other, FertilizerData("tomato feed"))

    assert raised.value.code == "fertilizer_exists"
    # Saving one under its own name is fine.
    assert services.update_fertilizer(other, FertilizerData("Rose Feed")).name == "Rose Feed"


# --- API --------------------------------------------------------------------------------------


@pytest.mark.django_db
def test_gardener_manages_fertilizers(client_as: ClientAs) -> None:
    client = client_as(Role.GARDENER)

    created = send(client, "POST", "/api/v1/fertilizers", TOMATO_FEED)
    url = f"/api/v1/fertilizers/{created.json()['id']}"
    changed = send(client, "PUT", url, {"name": "Sticks", "form": "slow_release", "lasts_weeks": 8})
    deleted = send(client, "DELETE", url)

    assert created.status_code == 201
    assert created.json() | {"id": 0} == TOMATO_FEED | {
        "id": 0,
        "lasts_weeks": None,
        "bottle": None,
    }
    assert changed.json() | {"id": 0} == {
        "id": 0,
        "name": "Sticks",
        "form": "slow_release",
        "nitrogen": None,
        "phosphorus": None,
        "potassium": None,
        "dose_amount": None,
        "dose_unit": None,
        "dose_water_litres": None,
        "lasts_weeks": 8,
        "notes": "",
        "bottle": None,
    }
    assert deleted.status_code == 204
    assert not Fertilizer.objects.exists()


@pytest.mark.django_db
def test_fertilizers_are_listed_by_name_in_few_queries(
    client_as: ClientAs, household: Household, django_assert_num_queries: Any
) -> None:
    for name in ("Tomato feed", "Orchid feed", "Bonsai feed"):
        services.create_fertilizer(household, FertilizerData(name))
    services.create_fertilizer(HouseholdFactory.create(), FertilizerData("Not ours"))
    client = client_as(Role.VIEWER)

    with django_assert_num_queries(4):  # session, user, membership, then one for the list
        page = client.get("/api/v1/fertilizers").json()
    second = client.get("/api/v1/fertilizers?limit=1&offset=1").json()

    assert [item["name"] for item in page["items"]] == ["Bonsai feed", "Orchid feed", "Tomato feed"]
    assert page["count"] == 3
    assert [item["name"] for item in second["items"]] == ["Orchid feed"]
    assert second["count"] == 3


@pytest.mark.django_db
def test_viewer_cannot_change_fertilizers(client_as: ClientAs, household: Household) -> None:
    fertilizer = services.create_fertilizer(household, FertilizerData("Tomato feed"))
    client = client_as(Role.VIEWER)
    url = f"/api/v1/fertilizers/{fertilizer.pk}"

    assert send(client, "POST", "/api/v1/fertilizers", TOMATO_FEED).status_code == 403
    assert send(client, "PUT", url, TOMATO_FEED).status_code == 403
    assert send(client, "DELETE", url).status_code == 403


@pytest.mark.django_db
def test_another_households_fertilizer_is_not_found(client_as: ClientAs) -> None:
    theirs = services.create_fertilizer(HouseholdFactory.create(), FertilizerData("Theirs"))
    client = client_as(Role.ADMIN)

    changed = send(client, "PUT", f"/api/v1/fertilizers/{theirs.pk}", {"name": "Mine"})
    deleted = send(client, "DELETE", f"/api/v1/fertilizers/{theirs.pk}")

    assert changed.status_code == 404
    assert changed.json()["error"]["code"] == "fertilizer_not_found"
    assert deleted.status_code == 404
    theirs.refresh_from_db()
    assert theirs.name == "Theirs"


@pytest.mark.django_db
def test_fertilizer_errors_name_the_field(client_as: ClientAs) -> None:
    client = client_as(Role.GARDENER)

    incomplete = send(client, "POST", "/api/v1/fertilizers", {"name": "A", "nitrogen": 5})
    too_strong = send(client, "POST", "/api/v1/fertilizers", {"name": "A", "lasts_weeks": 53})

    assert incomplete.json()["error"] == {
        "code": "npk_incomplete",
        "message": "Give all three of N, P and K, or none.",
        "details": {"field": "nitrogen"},
    }
    assert too_strong.status_code == 422


# --- The bottle -------------------------------------------------------------------------------

BOTTLE_DAY = datetime(2026, 6, 1, 9, tzinfo=UTC)


def _feed(household: Household, **fields: Any) -> Fertilizer:
    return services.create_fertilizer(
        household,
        FertilizerData(
            "Tomato feed",
            dose_amount=20,
            dose_unit=DoseUnit.MILLILITRES,
            dose_water_litres=4.5,
            **fields,
        ),
    )


def _again(fertilizer: Fertilizer, **fields: Any) -> FertilizerData:
    """The fertilizer as it is, with some fields changed."""
    current: dict[str, Any] = {
        "name": fertilizer.name,
        "form": fertilizer.form,
        "dose_amount": fertilizer.dose_amount,
        "dose_unit": fertilizer.dose_unit or None,
        "dose_water_litres": fertilizer.dose_water_litres,
    }
    return FertilizerData(**(current | fields))


@pytest.mark.django_db
@time_machine.travel(BOTTLE_DAY, tick=False)
def test_a_bottle_is_opened_when_first_given_kept_when_left_out_and_removed_with_0(
    household: Household,
) -> None:
    feed = _feed(household, bottle_amount=500)
    opened = (feed.bottle_amount, feed.bottle_opened_on)
    services.update_fertilizer(feed, _again(feed))
    kept = (feed.bottle_amount, feed.bottle_opened_on)
    services.update_fertilizer(feed, _again(feed, bottle_amount=0))

    assert opened == kept == (500, date(2026, 6, 1))
    assert (feed.bottle_amount, feed.bottle_opened_on) == (None, None)


@pytest.mark.django_db
def test_a_bottle_needs_a_dose_to_be_measured_in(household: Household) -> None:
    feed = _feed(household, bottle_amount=500)
    services.update_fertilizer(
        feed,
        FertilizerData("Tomato feed"),  # the dose was removed
    )
    with pytest.raises(CareError) as error:
        services.create_fertilizer(
            household,
            FertilizerData("Sticks", form=FertilizerForm.SLOW_RELEASE, bottle_amount=200),
        )

    assert (feed.bottle_amount, feed.bottle_opened_on) == (None, None)
    assert (error.value.code, error.value.field) == ("bottle_needs_dose", "bottle_amount")


@pytest.mark.django_db
def test_a_new_bottle_is_opened_today(household: Household) -> None:
    with time_machine.travel(BOTTLE_DAY, tick=False):
        feed = _feed(household, bottle_amount=500)
    with time_machine.travel(datetime(2026, 8, 3, 9, tzinfo=UTC), tick=False):
        services.new_bottle(feed)
    with pytest.raises(CareError) as error:
        services.new_bottle(_feed(HouseholdFactory.create()))

    assert feed.bottle_opened_on == date(2026, 8, 3)
    assert error.value.code == "no_bottle"


@pytest.mark.django_db
def test_what_is_left_in_the_bottle_and_how_long_it_lasts(household: Household) -> None:
    with time_machine.travel(datetime(2026, 3, 1, 9, tzinfo=UTC), tick=False):
        feed = _feed(household, bottle_amount=500)
    plant = PlantFactory.create(household=household)
    fertilize = builtin("fertilize")
    # Before it was opened: the last bottle's.
    CareEventFactory.create(
        plant=plant,
        care_type=fertilize,
        fertilizer=feed,
        amount_ml=4500,
        performed_at=datetime(2026, 2, 20, 9, tzinfo=UTC),
    )
    # 4.5 litres at full strength (20 ml) every two weeks from 1 March: 9 feeds, 180 ml.
    for week in range(0, 18, 2):
        CareEventFactory.create(
            plant=plant,
            care_type=fertilize,
            fertilizer=feed,
            amount_ml=4500,
            performed_at=datetime(2026, 3, 2, 9, tzinfo=UTC) + timedelta(weeks=week),
        )

    found = usage.bottles([feed], date(2026, 6, 30))[feed.pk]

    assert (found.amount, found.opened_on, found.used, found.left) == (
        500,
        date(2026, 3, 1),
        180.0,
        320.0,
    )
    # The last 90 days (from 2 April) had 6 feeds, 120 ml: 320 ml lasts about 7.9 months.
    assert found.months_left == 7.9
    assert usage.bottles([feed], date(2026, 3, 5))[feed.pk].months_left is None  # too soon


@pytest.mark.django_db
def test_fertilizers_with_bottles_are_listed_in_few_queries(
    client_as: ClientAs, household: Household, django_assert_max_num_queries: Any
) -> None:
    for number in range(5):
        feed = services.create_fertilizer(
            household,
            FertilizerData(
                f"Feed {number}",
                dose_amount=20,
                dose_unit=DoseUnit.MILLILITRES,
                dose_water_litres=4.5,
                bottle_amount=500,
            ),
        )
        CareEventFactory.create(care_type=builtin("fertilize"), fertilizer=feed, amount_ml=4500)
    client = client_as(Role.VIEWER)

    with django_assert_max_num_queries(7):
        page = client.get("/api/v1/fertilizers").json()

    assert [item["bottle"]["amount"] for item in page["items"]] == [500] * 5


@pytest.mark.django_db
def test_a_gardener_opens_a_new_bottle(client_as: ClientAs, household: Household) -> None:
    feed = _feed(household, bottle_amount=500)
    client = client_as(Role.GARDENER)

    with time_machine.travel(datetime(2026, 9, 1, 9, tzinfo=UTC), tick=False):
        response = send(client, "POST", f"/api/v1/fertilizers/{feed.pk}/new-bottle")

    assert response.status_code == 200
    assert response.json()["bottle"]["opened_on"] == "2026-09-01"
