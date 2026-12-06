"""Care logged by the app with an id it made (`client_id`): sent again, it's logged once."""

import json
import uuid
from collections.abc import Callable
from typing import Any

import pytest
from django.db import IntegrityError, transaction
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.tests.factories import HouseholdFactory
from sunfleck.care import services
from sunfleck.care.models import CareEvent
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory

ClientAs = Callable[[Role], Client]
CARE_ID = uuid.UUID("0b6f6f6a-3c1e-4c55-9d0c-6f1f1b2a7e10")


def send(client: Client, method: str, url: str, data: dict[str, Any]) -> Any:
    return client.generic(method, url, json.dumps(data), content_type="application/json")


@pytest.fixture
def plant(household: Household) -> Plant:
    return PlantFactory.create(household=household)


def water(**fields: Any) -> dict[str, Any]:
    return {"care_type_id": builtin("water").pk, "client_id": str(CARE_ID), **fields}


@pytest.mark.django_db
def test_care_sent_twice_is_logged_once(client_as: ClientAs, plant: Plant) -> None:
    client = client_as(Role.GARDENER)
    url = f"/api/v1/plants/{plant.pk}/care-events"

    first = send(client, "POST", url, water(notes="From the garden"))
    # The answer was lost (the connection dropped), so the app sends it again.
    again = send(client, "POST", url, water(notes="From the garden"))

    assert (first.status_code, again.status_code) == (201, 201)
    assert again.json() == first.json()
    assert first.json()["client_id"] == str(CARE_ID)
    assert CareEvent.objects.filter(plant=plant).count() == 1


@pytest.mark.django_db
def test_care_sent_again_is_returned_as_it_was_logged(client_as: ClientAs, plant: Plant) -> None:
    client = client_as(Role.GARDENER)
    url = f"/api/v1/plants/{plant.pk}/care-events"
    send(client, "POST", url, water(notes="First"))

    again = send(client, "POST", url, water(notes="Second", skipped=True))

    assert again.status_code == 201
    assert (again.json()["notes"], again.json()["skipped"]) == ("First", False)


@pytest.mark.django_db
def test_an_id_is_only_for_its_plant(client_as: ClientAs, plant: Plant) -> None:
    client = client_as(Role.GARDENER)
    other = PlantFactory.create(household=plant.household)

    send(client, "POST", f"/api/v1/plants/{plant.pk}/care-events", water())
    response = send(client, "POST", f"/api/v1/plants/{other.pk}/care-events", water())

    assert response.status_code == 201
    assert CareEvent.objects.filter(client_id=CARE_ID).count() == 2


@pytest.mark.django_db
def test_care_for_several_plants_sent_twice_is_logged_once(
    client_as: ClientAs, plant: Plant
) -> None:
    client = client_as(Role.GARDENER)
    other = PlantFactory.create(household=plant.household)
    body = water(plant_ids=[plant.pk, other.pk])

    first = send(client, "POST", "/api/v1/care-events/bulk", body)
    again = send(client, "POST", "/api/v1/care-events/bulk", body)

    assert (first.status_code, again.status_code) == (201, 201)
    assert again.json() == first.json()
    assert CareEvent.objects.count() == 2
    # Each plant's care has its own id, made from the one sent.
    ids = {event["client_id"] for event in first.json()}
    assert ids == {str(uuid.uuid5(CARE_ID, str(plant.pk))), str(uuid.uuid5(CARE_ID, str(other.pk)))}


@pytest.mark.django_db
def test_care_sent_twice_at_the_same_moment_is_logged_once(
    monkeypatch: pytest.MonkeyPatch, plant: Plant
) -> None:
    data = services.CareEventData(builtin("water").pk, client_id=CARE_ID)
    logged = services.log_care(plant, data, None)
    # As if the second request had looked before the first one saved.
    looks = iter([None, logged])
    monkeypatch.setattr(services, "_logged_as", lambda plant, client_id: next(looks))

    again = services.log_care(plant, data, None)

    assert again.pk == logged.pk
    assert CareEvent.objects.filter(plant=plant).count() == 1


@pytest.mark.django_db
def test_correcting_care_keeps_the_apps_id(client_as: ClientAs, plant: Plant) -> None:
    event = CareEventFactory.create(plant=plant, client_id=CARE_ID)

    response = send(
        client_as(Role.GARDENER),
        "PUT",
        f"/api/v1/care-events/{event.pk}",
        {"care_type_id": builtin("water").pk, "client_id": str(uuid.uuid4())},
    )

    assert response.status_code == 200
    assert response.json()["client_id"] == str(CARE_ID)


@pytest.mark.django_db
def test_care_without_an_id_is_logged_each_time(client_as: ClientAs, plant: Plant) -> None:
    client = client_as(Role.GARDENER)
    url = f"/api/v1/plants/{plant.pk}/care-events"
    body = {"care_type_id": builtin("water").pk}

    send(client, "POST", url, body)
    response = send(client, "POST", url, body)

    assert response.json()["client_id"] is None
    assert CareEvent.objects.filter(plant=plant).count() == 2


@pytest.mark.django_db
def test_another_households_id_finds_none_of_their_care(client_as: ClientAs, plant: Plant) -> None:
    theirs = CareEventFactory.create(
        plant__household=HouseholdFactory.create(), client_id=CARE_ID, notes="Theirs"
    )

    response = send(
        client_as(Role.GARDENER), "POST", f"/api/v1/plants/{plant.pk}/care-events", water()
    )

    assert response.status_code == 201
    assert response.json()["id"] != theirs.pk
    assert response.json()["notes"] == ""
    assert CareEvent.objects.get(pk=theirs.pk).plant_id == theirs.plant_id


@pytest.mark.django_db
def test_the_database_keeps_an_id_once_for_each_plant(plant: Plant) -> None:
    CareEventFactory.create(plant=plant, client_id=CARE_ID)

    with pytest.raises(IntegrityError), transaction.atomic():
        CareEventFactory.create(plant=plant, client_id=CARE_ID)
    # Care without an id, as much as anyone likes.
    CareEventFactory.create(plant=plant)
    CareEventFactory.create(plant=plant)
