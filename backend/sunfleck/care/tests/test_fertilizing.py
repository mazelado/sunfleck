"""Which fertilizer was used, and how strong, when fertilizing is logged."""

import json
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.tests.factories import HouseholdFactory
from sunfleck.care import services
from sunfleck.care.models import CareEvent, Fertilizer, FertilizerForm, Strength
from sunfleck.care.services import CareError, CareEventData, FertilizerData
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory

ClientAs = Callable[[Role], Client]
NOW = datetime(2026, 6, 1, 9, tzinfo=UTC)


def send(client: Client, method: str, url: str, data: dict[str, Any] | None = None) -> Any:
    return client.generic(method, url, json.dumps(data or {}), content_type="application/json")


@pytest.fixture
def plant(household: Household) -> Plant:
    return PlantFactory.create(household=household)


@pytest.fixture
def feed(household: Household) -> Fertilizer:
    return services.create_fertilizer(household, FertilizerData("Tomato feed"))


@pytest.fixture
def granules(household: Household) -> Fertilizer:
    return services.create_fertilizer(
        household, FertilizerData("Granules", form=FertilizerForm.SLOW_RELEASE, lasts_weeks=12)
    )


def fertilize(**fields: Any) -> CareEventData:
    return CareEventData(builtin("fertilize").pk, **fields)


# --- Services ---------------------------------------------------------------------------------


@pytest.mark.django_db
def test_fertilizing_records_the_fertilizer_and_strength(plant: Plant, feed: Fertilizer) -> None:
    event = services.log_care(plant, fertilize(fertilizer_id=feed.pk, strength=Strength.HALF), None)

    event.refresh_from_db()
    assert (event.fertilizer, event.strength) == (feed, "half")


@pytest.mark.django_db
def test_fertilizing_with_a_mixed_fertilizer_can_say_how_much_was_mixed(
    plant: Plant, feed: Fertilizer
) -> None:
    mixed = services.log_care(plant, fertilize(fertilizer_id=feed.pk, amount_ml=1500), None)
    unnamed = services.log_care(plant, fertilize(amount_ml=500), None)

    mixed.refresh_from_db()
    assert (mixed.fertilizer, mixed.amount_ml, unnamed.amount_ml) == (feed, 1500, 500)


@pytest.mark.django_db
def test_granules_arent_mixed_so_have_no_amount(plant: Plant, granules: Fertilizer) -> None:
    with pytest.raises(CareError) as error:
        services.log_care(plant, fertilize(fertilizer_id=granules.pk, amount_ml=500), None)

    assert (error.value.code, error.value.field) == ("amount_only_for_liquid", "amount_ml")


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("make", "code", "field"),
    [
        # Only fertilizing has a fertilizer.
        (
            lambda f: CareEventData(builtin("water").pk, fertilizer_id=f.pk),
            "fertilizer_only_for_fertilizing",
            "fertilizer_id",
        ),
        (
            lambda f: CareEventData(builtin("water").pk, strength=Strength.HALF),
            "fertilizer_only_for_fertilizing",
            "strength",
        ),
        (
            lambda f: fertilize(fertilizer_id=f.pk, skipped=True),
            "fertilizer_when_skipped",
            "fertilizer_id",
        ),
        (lambda f: fertilize(fertilizer_id=999_999), "fertilizer_not_found", "fertilizer_id"),
    ],
)
def test_a_fertilizer_only_goes_with_fertilizing(
    plant: Plant,
    feed: Fertilizer,
    make: Callable[[Fertilizer], CareEventData],
    code: str,
    field: str,
) -> None:
    with pytest.raises(CareError) as raised:
        services.log_care(plant, make(feed), None)

    assert (raised.value.code, raised.value.field) == (code, field)
    assert not CareEvent.objects.exists()


@pytest.mark.django_db
def test_a_slow_release_fertilizer_has_no_strength(plant: Plant, granules: Fertilizer) -> None:
    with pytest.raises(CareError) as raised:
        services.log_care(plant, fertilize(fertilizer_id=granules.pk, strength=Strength.HALF), None)

    assert raised.value.code == "strength_only_for_liquid"
    # On its own, without a strength, it's fine.
    assert (
        services.log_care(plant, fertilize(fertilizer_id=granules.pk), None).fertilizer == granules
    )


@pytest.mark.django_db
def test_another_households_fertilizer_cant_be_used(plant: Plant) -> None:
    theirs = services.create_fertilizer(HouseholdFactory.create(), FertilizerData("Theirs"))

    with pytest.raises(CareError) as raised:
        services.log_care(plant, fertilize(fertilizer_id=theirs.pk), None)

    assert raised.value.code == "fertilizer_not_found"


@pytest.mark.django_db
def test_care_logged_in_one_tap_uses_what_was_used_last_time(
    plant: Plant, feed: Fertilizer, granules: Fertilizer
) -> None:
    CareEventFactory.create(
        plant=plant,
        care_type=builtin("fertilize"),
        performed_at=datetime(2026, 4, 1, tzinfo=UTC),
        fertilizer=granules,
    )
    CareEventFactory.create(
        plant=plant,
        care_type=builtin("fertilize"),
        performed_at=datetime(2026, 5, 1, tzinfo=UTC),
        fertilizer=feed,
        strength=Strength.QUARTER,
    )
    # Skipped, and another plant's: not counted.
    CareEventFactory.create(
        plant=plant,
        care_type=builtin("fertilize"),
        performed_at=datetime(2026, 5, 10, tzinfo=UTC),
        skipped=True,
    )
    CareEventFactory.create(
        plant=PlantFactory.create(household=plant.household),
        care_type=builtin("fertilize"),
        performed_at=datetime(2026, 5, 20, tzinfo=UTC),
        fertilizer=granules,
    )

    event = services.log_care(plant, fertilize(fertilizer_not_given=True), None)
    watering = services.log_care(
        plant, CareEventData(builtin("water").pk, fertilizer_not_given=True), None
    )

    assert (event.fertilizer, event.strength) == (feed, "quarter")
    assert (watering.fertilizer, watering.strength) == (None, "")


@pytest.mark.django_db
def test_one_tap_care_drops_a_strength_that_no_longer_fits(plant: Plant, feed: Fertilizer) -> None:
    services.log_care(plant, fertilize(fertilizer_id=feed.pk, strength=Strength.HALF), None)
    feed.form = FertilizerForm.OTHER
    feed.save()

    event = services.log_care(plant, fertilize(fertilizer_not_given=True), None)

    assert (event.fertilizer, event.strength) == (feed, "")


@pytest.mark.django_db
def test_corrected_care_keeps_its_fertilizer_unless_its_given(
    plant: Plant, feed: Fertilizer
) -> None:
    event = services.log_care(plant, fertilize(fertilizer_id=feed.pk, strength=Strength.HALF), None)

    services.update_care_event(event, fertilize(notes="Late", fertilizer_not_given=True))
    assert (event.fertilizer, event.strength, event.notes) == (feed, "half", "Late")

    services.update_care_event(event, fertilize())
    assert (event.fertilizer, event.strength) == (None, "")


@pytest.mark.django_db
def test_deleting_a_fertilizer_keeps_the_care(plant: Plant, feed: Fertilizer) -> None:
    event = services.log_care(plant, fertilize(fertilizer_id=feed.pk), None)

    feed.delete()

    event.refresh_from_db()
    assert event.fertilizer is None


# --- API --------------------------------------------------------------------------------------


@pytest.mark.django_db
@time_machine.travel(NOW, tick=False)
def test_quick_and_bulk_care_use_last_times_fertilizer(
    client_as: ClientAs, household: Household, plant: Plant, feed: Fertilizer
) -> None:
    other = PlantFactory.create(household=household)
    client = client_as(Role.GARDENER)
    fertilize_id = builtin("fertilize").pk

    first = send(
        client,
        "POST",
        f"/api/v1/plants/{plant.pk}/care-events",
        {"care_type_id": fertilize_id, "fertilizer_id": feed.pk, "strength": "half"},
    )
    quick = send(
        client, "POST", f"/api/v1/plants/{plant.pk}/care-events", {"care_type_id": fertilize_id}
    )
    bulk = send(
        client,
        "POST",
        "/api/v1/care-events/bulk",
        {"care_type_id": fertilize_id, "plant_ids": [plant.pk, other.pk]},
    )
    # Saying "none" is kept as none.
    none = send(
        client,
        "POST",
        f"/api/v1/plants/{plant.pk}/care-events",
        {"care_type_id": fertilize_id, "fertilizer_id": None},
    )

    assert first.status_code == 201
    assert first.json()["fertilizer"] == {"id": feed.pk, "name": "Tomato feed"}
    assert first.json()["strength"] == "half"
    assert (quick.json()["fertilizer"]["id"], quick.json()["strength"]) == (feed.pk, "half")
    assert [(e["fertilizer"] or {}).get("id") for e in bulk.json()] == [feed.pk, None]
    assert (none.json()["fertilizer"], none.json()["strength"]) == (None, None)


@pytest.mark.django_db
def test_last_fertilizing_is_what_to_start_from(
    client_as: ClientAs, plant: Plant, feed: Fertilizer
) -> None:
    client = client_as(Role.VIEWER)
    url = f"/api/v1/plants/{plant.pk}/last-fertilizing"
    before = client.get(url).json()
    services.log_care(plant, fertilize(fertilizer_id=feed.pk, strength=Strength.FULL), None)

    after = client.get(url).json()

    assert before == {"fertilizer": None, "strength": None}
    assert after["fertilizer"]["name"] == "Tomato feed"
    assert after["strength"] == "full"


@pytest.mark.django_db
def test_another_households_plant_has_no_last_fertilizing(client_as: ClientAs) -> None:
    theirs = PlantFactory.create(household=HouseholdFactory.create())

    response = client_as(Role.ADMIN).get(f"/api/v1/plants/{theirs.pk}/last-fertilizing")

    assert response.status_code == 404


@pytest.mark.django_db
def test_a_fertilizer_error_names_the_field(
    client_as: ClientAs, plant: Plant, granules: Fertilizer
) -> None:
    response = send(
        client_as(Role.GARDENER),
        "POST",
        f"/api/v1/plants/{plant.pk}/care-events",
        {"care_type_id": builtin("fertilize").pk, "fertilizer_id": granules.pk, "strength": "half"},
    )

    assert response.json()["error"]["code"] == "strength_only_for_liquid"
    assert response.json()["error"]["details"] == {"field": "strength"}
