"""Sowings: when and where a plant grown from seed was sown."""

import json
from collections.abc import Callable
from datetime import UTC, date, datetime
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.garden.models import SeedPacket, Sowing
from sunfleck.places.models import LocationKind, Site
from sunfleck.places.tests.factories import LocationFactory, SiteFactory
from sunfleck.plants.models import Plant, PropagationMethod
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import Taxon

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db

TODAY = datetime(2027, 2, 20, 12, tzinfo=UTC)


def send(client: Client, method: str, url: str, data: dict[str, Any] | None = None) -> Any:
    return client.generic(method, url, json.dumps(data or {}), content_type="application/json")


@pytest.fixture
def site(household: Household) -> Site:
    return SiteFactory.create(household=household, timezone="Europe/Amsterdam")


def _packet(household: Household, species: str = "Solanum lycopersicum") -> SeedPacket:
    return SeedPacket.objects.create(
        household=household, name="Tomato", taxon=Taxon.objects.get(scientific_name=species)
    )


def _sown(client_as: ClientAs, packet: SeedPacket, data: dict[str, Any]) -> Any:
    # Signed in on the day, so the session hasn't expired.
    with time_machine.travel(TODAY, tick=False):
        client = client_as(Role.GARDENER)
        return send(client, "POST", f"/api/v1/seeds/{packet.pk}/sown", data)


def test_sown_seeds_become_a_plant_grown_from_seed_with_its_sowing(
    client_as: ClientAs, site: Site
) -> None:
    packet = _packet(site.household)
    windowsill = LocationFactory.create(site=site)

    sown = _sown(client_as, packet, {"location_id": windowsill.pk})

    plant = Plant.objects.get(pk=sown.json()["plant_id"])
    assert plant.propagation_method == PropagationMethod.SEED
    assert (plant.sowing.seed, plant.sowing.sown_on, plant.sowing.indoors) == (
        packet,
        date(2027, 2, 20),
        True,
    )


@pytest.mark.parametrize(
    ("species", "kind", "indoors"),
    [
        # In a location: where that is.
        ("Solanum lycopersicum", LocationKind.OUTDOOR, False),
        ("Lactuca sativa", LocationKind.INDOOR, True),
        # Without one: as the crop is usually sown first.
        ("Solanum lycopersicum", None, True),
        ("Lactuca sativa", None, False),
    ],
)
def test_where_seeds_were_sown_if_not_said(
    client_as: ClientAs, site: Site, species: str, kind: LocationKind | None, indoors: bool
) -> None:
    packet = _packet(site.household, species)
    location = LocationFactory.create(site=site, kind=kind) if kind else None

    sown = _sown(client_as, packet, {"location_id": location and location.pk})

    assert Plant.objects.get(pk=sown.json()["plant_id"]).sowing.indoors is indoors


def test_seeds_sown_a_few_days_ago_and_said_where(client_as: ClientAs, site: Site) -> None:
    packet = _packet(site.household)

    sown = _sown(client_as, packet, {"sown_on": "2027-02-14", "indoors": False})

    plant = Plant.objects.get(pk=sown.json()["plant_id"])
    assert (plant.acquired_on, plant.sowing.sown_on, plant.sowing.indoors) == (
        date(2027, 2, 14),
        date(2027, 2, 14),
        False,
    )


@pytest.mark.parametrize(
    ("sown_on", "code"), [("2027-02-21", "sown_in_future"), ("2026-02-19", "sown_too_long_ago")]
)
def test_seeds_cant_be_sown_tomorrow_or_over_a_year_ago(
    client_as: ClientAs, site: Site, sown_on: str, code: str
) -> None:
    packet = _packet(site.household)

    sown = _sown(client_as, packet, {"sown_on": sown_on})

    assert sown.status_code == 422
    assert sown.json()["error"]["code"] == code
    assert not Plant.objects.exists()


def test_a_plant_says_whether_it_was_grown_from_seed(
    client_as: ClientAs, household: Household
) -> None:
    tomato = PlantFactory.create(
        household=household, taxon=Taxon.objects.get(scientific_name="Solanum lycopersicum")
    )
    monstera = PlantFactory.create(
        household=household, taxon=Taxon.objects.get(scientific_name="Monstera deliciosa")
    )
    unknown = PlantFactory.create(household=household)
    client = client_as(Role.VIEWER)

    answers = [
        client.get(f"/api/v1/plants/{plant.pk}/sowing").json()
        for plant in [tomato, monstera, unknown]
    ]

    # Not known to be grown from seed, but a tomato can be: a sowing can be added.
    assert answers == [
        {"sowing": None, "from_seed": True},
        {"sowing": None, "from_seed": False},
        {"sowing": None, "from_seed": False},
    ]


def test_a_gardener_adds_a_sowing_to_a_plant_grown_before_sunfleck_knew(
    client_as: ClientAs, household: Household
) -> None:
    plant = PlantFactory.create(
        household=household, taxon=Taxon.objects.get(scientific_name="Solanum lycopersicum")
    )
    url = f"/api/v1/plants/{plant.pk}/sowing"

    with time_machine.travel(TODAY, tick=False):
        client = client_as(Role.GARDENER)
        added = send(client, "PUT", url, {"sown_on": "2027-02-01", "indoors": True})
        changed = send(client, "PUT", url, {"sown_on": "2027-02-03", "indoors": True})
        future = send(client, "PUT", url, {"sown_on": "2027-03-01", "indoors": True})
        read = client.get(url).json()

    assert added.status_code == 200
    assert added.json() == {
        "sown_on": "2027-02-01",
        "indoors": True,
        "seed_id": None,
        "came_up_on": None,
        "hardening_from": None,
        "planted_out_on": None,
    }
    assert changed.json()["sown_on"] == "2027-02-03"
    assert future.json()["error"]["code"] == "sown_in_future"
    assert read["sowing"]["sown_on"] == "2027-02-03"
    plant.refresh_from_db()
    assert plant.propagation_method == PropagationMethod.SEED
    assert Sowing.objects.count() == 1


def test_a_sowing_cant_move_after_it_came_up(client_as: ClientAs, household: Household) -> None:
    plant = PlantFactory.create(household=household)
    Sowing.objects.create(
        plant=plant, sown_on=date(2027, 2, 1), indoors=True, came_up_on=date(2027, 2, 9)
    )

    with time_machine.travel(TODAY, tick=False):
        moved = send(
            client_as(Role.GARDENER),
            "PUT",
            f"/api/v1/plants/{plant.pk}/sowing",
            {"sown_on": "2027-02-10", "indoors": True},
        )

    assert moved.json()["error"]["code"] == "sown_after_next_step"


def test_a_sowing_added_by_mistake_is_removed_and_the_plant_stays(
    client_as: ClientAs, household: Household
) -> None:
    plant = PlantFactory.create(household=household)
    Sowing.objects.create(plant=plant, sown_on=date(2027, 2, 1), indoors=True)
    url = f"/api/v1/plants/{plant.pk}/sowing"

    assert send(client_as(Role.VIEWER), "DELETE", url).status_code == 403
    assert send(client_as(Role.GARDENER), "DELETE", url).status_code == 204
    assert not Sowing.objects.exists()
    assert Plant.objects.filter(pk=plant.pk).exists()


def test_a_sowing_keeps_its_plant_when_the_packet_is_deleted(household: Household) -> None:
    packet = _packet(household)
    plant = PlantFactory.create(household=household)
    Sowing.objects.create(plant=plant, seed=packet, sown_on=date(2027, 2, 1), indoors=True)

    packet.delete()

    assert Sowing.objects.get().seed is None
