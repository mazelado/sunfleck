import json
from collections.abc import Callable
from datetime import UTC, date, datetime
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.tests.factories import HouseholdFactory
from sunfleck.garden import calendar
from sunfleck.garden.models import SeedPacket
from sunfleck.places.models import FrostSource, Site
from sunfleck.places.tests.factories import LocationFactory, SiteFactory
from sunfleck.plants.models import Plant, Wish
from sunfleck.taxonomy.models import Taxon

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db

TOMATO = {
    "steps": [
        {"action": "sow_indoors", "after": "last_frost", "weeks": [-8, -6]},
        {"action": "plant_out", "after": "last_frost", "weeks": [1, 3]},
    ],
    "harvest_days": [60, 85],
}
GARLIC = {
    "steps": [{"action": "plant_out", "after": "first_frost", "weeks": [-6, -2]}],
    "harvest_days": [240, 270],
}


def send(client: Client, method: str, url: str, data: dict[str, Any] | None = None) -> Any:
    return client.generic(method, url, json.dumps(data or {}), content_type="application/json")


@pytest.fixture
def site(household: Household) -> Site:
    return SiteFactory.create(
        household=household,
        timezone="Europe/Amsterdam",
        last_frost=date(2000, 4, 15),
        first_frost=date(2000, 10, 25),
        frost_source=FrostSource.ESTIMATED,
    )


def test_steps_become_dates_from_the_frost_dates(site: Site) -> None:
    assert calendar.windows(TOMATO, site, 2027) == [
        ("sow_indoors", date(2027, 2, 18), date(2027, 3, 4)),
        ("plant_out", date(2027, 4, 22), date(2027, 5, 6)),
        # 60 to 85 days after planting out.
        ("harvest", date(2027, 6, 21), date(2027, 7, 30)),
    ]


def test_nothing_is_timed_without_the_frost_date_a_step_needs(site: Site) -> None:
    site.first_frost = None

    assert calendar.windows(GARLIC, site, 2027) == []
    assert calendar.windows(TOMATO, site, 2027) != []


def test_a_frost_on_29_february_falls_on_the_28th_in_other_years(site: Site) -> None:
    site.last_frost = date(2000, 2, 29)

    assert calendar.windows(TOMATO, site, 2027)[1][1] == date(2027, 3, 7)


def test_where_it_doesnt_freeze_the_calendar_says_so(site: Site) -> None:
    site.last_frost = site.first_frost = None

    assert calendar.frost_state(site) == "none"
    site.frost_source = ""
    assert calendar.frost_state(site) == "unknown"


def test_the_calendar_lists_what_is_still_to_come_this_season_and_next(
    site: Site, household: Household
) -> None:
    SeedPacket.objects.create(
        household=household,
        name="Tomato",
        taxon=Taxon.objects.get(scientific_name="Solanum lycopersicum"),
    )
    garlic = SeedPacket.objects.create(household=household, name="Garlic")
    garlic.taxon = Taxon(crop=GARLIC)  # not saved: just its timing
    SeedPacket.objects.create(household=household, name="Mystery seeds")  # no species

    # In June 2027: tomatoes are planted out; their harvest is to come, and next year's sowing.
    entries = [
        (entry.seed.name, entry.action, entry.starts_on)
        for entry in calendar.calendar(site, date(2027, 6, 1))
        if entry.seed.name == "Tomato"
    ]

    assert entries == [
        ("Tomato", "harvest", date(2027, 6, 21)),
        ("Tomato", "sow_indoors", date(2028, 2, 26)),  # 2028 is a leap year
        ("Tomato", "plant_out", date(2028, 4, 22)),
    ]


def test_the_calendar_api_gives_the_dates_at_the_site(client_as: ClientAs, site: Site) -> None:
    SeedPacket.objects.create(
        household=site.household,
        name="Tomato",
        variety="Gardener's Delight",
        taxon=Taxon.objects.get(scientific_name="Solanum lycopersicum"),
    )

    # Signed in then (a session from today would have expired).
    with time_machine.travel(datetime(2027, 2, 20, 12, tzinfo=UTC), tick=False):
        found = client_as(Role.VIEWER).get("/api/v1/calendar").json()

    assert (found["site_name"], found["frost"], found["today"]) == (
        site.name,
        "known",
        "2027-02-20",
    )
    assert found["entries"][0] == {
        "seed_id": SeedPacket.objects.get().pk,
        "name": "Tomato 'Gardener's Delight'",
        "action": "sow_indoors",
        "starts_on": "2027-02-25",
        "ends_on": "2027-03-11",
        "sown_on": None,
    }


def test_the_calendar_needs_a_place(client_as: ClientAs) -> None:
    other = SiteFactory.create(household=HouseholdFactory.create())
    client = client_as(Role.VIEWER)

    assert client.get("/api/v1/calendar").json()["error"]["code"] == "site_not_found"
    assert client.get("/api/v1/calendar", {"site_id": other.pk}).status_code == 404


def test_sown_seeds_become_a_plant(client_as: ClientAs, site: Site) -> None:
    packet = SeedPacket.objects.create(
        household=site.household,
        name="Tomato",
        variety="Gardener's Delight",
        taxon=Taxon.objects.get(scientific_name="Solanum lycopersicum"),
    )
    windowsill = LocationFactory.create(site=site)
    elsewhere = LocationFactory.create(site=SiteFactory.create(household=HouseholdFactory.create()))
    url = f"/api/v1/seeds/{packet.pk}/sown"

    with time_machine.travel(datetime(2027, 2, 20, 12, tzinfo=UTC), tick=False):
        sown = send(client_as(Role.GARDENER), "POST", url, {"location_id": windowsill.pk})
    not_ours = send(client_as(Role.GARDENER), "POST", url, {"location_id": elsewhere.pk})

    assert sown.status_code == 201
    plant = Plant.objects.get(pk=sown.json()["plant_id"])
    assert (plant.nickname, plant.taxon, plant.location) == (
        "Tomato 'Gardener's Delight'",
        packet.taxon,
        windowsill,
    )
    assert plant.acquired_on == date(2027, 2, 20)
    assert not_ours.json()["error"]["code"] == "location_not_found"
    assert send(client_as(Role.VIEWER), "POST", url, {}).status_code == 403


# --- Wishes, a crop's dates at each place, and what to start now ------------------------------

TOMATO_TAXON = "Solanum lycopersicum"


def _tomato() -> Taxon:
    return Taxon.objects.get(scientific_name=TOMATO_TAXON)


@pytest.mark.parametrize(
    ("today", "plant_out_from"),
    [
        # Before indoor sowing ends (25 February to 11 March, from a 15 April frost): not late.
        (date(2027, 3, 1), None),
        # After it: young plants, planted out from 22 April.
        (date(2027, 3, 20), date(2027, 4, 22)),
        # While planting out: from today.
        (date(2027, 4, 30), date(2027, 4, 30)),
    ],
)
def test_too_late_to_sow_indoors_offers_young_plants(
    site: Site, today: date, plant_out_from: date | None
) -> None:
    season = calendar.next_season(_tomato().crop, site, today)
    late = calendar.too_late(season, today)

    assert season[0] == ("sow_indoors", date(2027, 2, 25), date(2027, 3, 11))
    if plant_out_from is None:
        assert late is None
    else:
        assert late == calendar.TooLate(sow_outdoors_from=None, plant_out_from=plant_out_from)


def test_once_planting_out_is_over_the_next_season_is_shown(site: Site) -> None:
    season = calendar.next_season(_tomato().crop, site, date(2027, 6, 1))

    # 2028 is a leap year.
    assert season[0] == ("sow_indoors", date(2028, 2, 26), date(2028, 3, 11))
    assert calendar.too_late(season, date(2027, 6, 1)) is None


def test_too_late_indoors_can_still_be_sown_outdoors(site: Site) -> None:
    crop = {
        "steps": [
            {"action": "sow_indoors", "after": "last_frost", "weeks": [-6, -4]},
            {"action": "sow_outdoors", "after": "last_frost", "weeks": [0, 4]},
        ]
    }
    season = calendar.next_season(crop, site, date(2027, 4, 1))

    assert calendar.too_late(season, date(2027, 4, 1)) == calendar.TooLate(
        sow_outdoors_from=date(2027, 4, 15), plant_out_from=None
    )


def test_what_can_be_started_now_is_open_or_opens_this_month(site: Site) -> None:
    found = calendar.startable(site, date(2027, 2, 10))
    names = [item.taxon.scientific_name for item in found]

    # Tomatoes are sown indoors from 25 February: this month.
    assert TOMATO_TAXON in names
    # Potatoes are only planted out, not sown.
    assert "Solanum tuberosum" not in names
    assert all(item.action in ("sow_indoors", "sow_outdoors") for item in found)
    assert all(item.starts_on <= date(2027, 2, 28) for item in found)
    assert all(item.ends_on >= date(2027, 2, 10) for item in found)
    assert [item.starts_on for item in found] == sorted(item.starts_on for item in found)


def test_wishes_are_on_the_calendar_without_harvests(client_as: ClientAs, site: Site) -> None:
    Wish.objects.create(household=site.household, name="Cherry tomato", taxon=_tomato())
    Wish.objects.create(household=site.household, name="A monstera")  # no species

    with time_machine.travel(datetime(2027, 2, 1, 12, tzinfo=UTC), tick=False):
        answer = client_as(Role.VIEWER).get("/api/v1/calendar").json()

    assert answer["entries"] == []
    assert [(entry["name"], entry["action"]) for entry in answer["wishes"]] == [
        ("Cherry tomato", "sow_indoors"),
        ("Cherry tomato", "plant_out"),
    ]


def test_a_crops_dates_at_each_place(client_as: ClientAs, site: Site) -> None:
    SiteFactory.create(household=site.household, name="Allotment")  # frost dates unknown
    SiteFactory.create()  # another household's

    with time_machine.travel(datetime(2027, 3, 20, 12, tzinfo=UTC), tick=False):
        client = client_as(Role.VIEWER)
        answer = client.get(f"/api/v1/species/{_tomato().pk}/sowing-dates").json()
        basil = client.get(
            "/api/v1/species/{}/sowing-dates".format(
                Taxon.objects.get(scientific_name="Monstera deliciosa").pk
            )
        ).json()
        unknown = client.get("/api/v1/species/999999/sowing-dates")

    home, allotment = answer["items"]
    assert answer["count"] == 2
    assert (home["site_name"], home["frost"], home["today"]) == (site.name, "known", "2027-03-20")
    assert [step["action"] for step in home["steps"]] == ["sow_indoors", "plant_out", "harvest"]
    assert home["too_late"] == {"sow_outdoors_from": None, "plant_out_from": "2027-04-22"}
    assert (allotment["frost"], allotment["steps"], allotment["too_late"]) == ("unknown", [], None)
    # Not a crop.
    assert basil == {"items": [], "count": 0}
    assert unknown.json()["error"]["code"] == "species_not_found"


def test_what_to_start_now_says_which_seeds_and_wishes_there_are(
    client_as: ClientAs, site: Site, django_assert_max_num_queries: Any
) -> None:
    for _ in range(2):
        SeedPacket.objects.create(household=site.household, name="Tomato", taxon=_tomato())
    Wish.objects.create(household=site.household, name="Cherry tomato", taxon=_tomato())

    with time_machine.travel(datetime(2027, 2, 10, 12, tzinfo=UTC), tick=False):
        client = client_as(Role.VIEWER)
        # However many crops there are.
        with django_assert_max_num_queries(10):
            answer = client.get("/api/v1/calendar/start-now").json()
        page = client.get("/api/v1/calendar/start-now", {"limit": 1}).json()

    tomato = next(item for item in answer["items"] if item["scientific_name"] == TOMATO_TAXON)
    assert (answer["site_name"], answer["today"]) == (site.name, "2027-02-10")
    assert tomato == {
        "taxon_id": _tomato().pk,
        "scientific_name": TOMATO_TAXON,
        "common_name": "tomato",
        "action": "sow_indoors",
        "starts_on": "2027-02-25",
        "ends_on": "2027-03-11",
        "seeds": 2,
        "on_wishlist": True,
    }
    assert (len(page["items"]), page["count"]) == (1, answer["count"])


def test_what_to_start_now_needs_a_place(client_as: ClientAs) -> None:
    answer = client_as(Role.VIEWER).get("/api/v1/calendar/start-now")

    assert answer.json()["error"]["code"] == "site_not_found"


def test_the_calendar_says_when_seeds_were_sown_for_a_step(
    client_as: ClientAs, site: Site, django_assert_max_num_queries: Any
) -> None:
    packets = [
        SeedPacket.objects.create(household=site.household, taxon=_tomato(), name=name)
        for name in ("Tomato", "Other tomato")
    ]
    with time_machine.travel(datetime(2027, 2, 20, 12, tzinfo=UTC), tick=False):
        client = client_as(Role.GARDENER)
        # Last year's sowing isn't this season's.
        for sown_on in ("2026-02-25", "2027-02-10"):
            sent = send(
                client,
                "POST",
                f"/api/v1/seeds/{packets[0].pk}/sown",
                {"sown_on": sown_on, "indoors": True},
            )
            assert sent.status_code == 201
        with django_assert_max_num_queries(8):
            entries = client.get("/api/v1/calendar").json()["entries"]

    sowings = {
        entry["name"]: entry["sown_on"]
        for entry in entries
        if entry["action"] == "sow_indoors" and entry["starts_on"].startswith("2027")
    }
    assert sowings == {"Tomato": "2027-02-10", "Other tomato": None}
    assert all(entry["sown_on"] is None for entry in entries if entry["action"] == "plant_out")
