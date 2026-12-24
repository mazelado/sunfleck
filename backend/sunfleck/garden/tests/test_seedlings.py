"""Hardening off seedlings sown indoors: when to start, and each day's step."""

import json
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, time, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.garden import seedlings
from sunfleck.garden.models import Sowing
from sunfleck.places.models import FrostSource, LightSource, Location, LocationKind, Site
from sunfleck.places.tests.factories import LocationFactory, SiteFactory
from sunfleck.plants.models import Plant, PlantLight
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.plugins import DayForecast, PluginInfo, SiteConditions, hookimpl
from sunfleck.plugins import services as plugin_services
from sunfleck.plugins.registry import registry
from sunfleck.taxonomy.models import Taxon
from sunfleck.taxonomy.selectors import SeedlingRules, seedling_rules

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db

# From a last frost on 15 April, tomatoes are planted out from 22 April to 6 May, so hardening
# off starts on 8 April.
START = date(2027, 4, 8)


def on(day: date) -> time_machine.travel:
    return time_machine.travel(datetime(day.year, day.month, day.day, 10, tzinfo=UTC), tick=False)


def send(client: Client, method: str, url: str, data: dict[str, Any]) -> Any:
    return client.generic(method, url, json.dumps(data), content_type="application/json")


@pytest.fixture
def site(household: Household) -> Site:
    household.garden = True
    household.save(update_fields=["garden"])
    return SiteFactory.create(
        household=household,
        last_frost=date(2000, 4, 15),
        first_frost=date(2000, 10, 25),
        frost_source=FrostSource.ESTIMATED,
    )


@pytest.fixture
def windowsill(site: Site) -> Location:
    return LocationFactory.create(site=site)


def _tomatoes(location: Location, **sowing: Any) -> Plant:
    plant = PlantFactory.create(
        household=location.site.household,
        location=location,
        nickname="Tomatoes",
        taxon=Taxon.objects.get(scientific_name="Solanum lycopersicum"),
    )
    fields: dict[str, Any] = {"sown_on": date(2027, 3, 1), "indoors": True, **sowing}
    Sowing.objects.create(plant=plant, **fields)
    return plant


@pytest.mark.parametrize(
    ("day", "hours"),
    [
        (1, (2, 3)),
        (3, (2, 3)),
        # A little longer each day.
        (4, (3, 4)),
        (8, (6, 8)),
        (11, (9, 11)),
        (12, (10, 12)),
        (13, (10, 12)),
        # The last day, and after: all day and night.
        (14, None),
        (20, None),
    ],
)
def test_hours_outside_grow_each_day(day: int, hours: tuple[int, int] | None) -> None:
    rules = seedling_rules()
    assert rules is not None

    assert seedlings.hours_outside(day, rules) == hours


def test_hours_outside_only_grow() -> None:
    rules = seedling_rules()
    assert rules is not None
    hours = [seedlings.hours_outside(day, rules) for day in range(1, 14)]

    assert hours == sorted(hours)  # type: ignore[type-var]


def test_its_time_to_start_from_two_weeks_before_planting_out(windowsill: Location) -> None:
    _tomatoes(windowsill)
    household = windowsill.site.household

    with on(date(2027, 4, 7)):
        before = seedlings.hardening_off(household)
    with on(START):
        start = seedlings.hardening_off(household)
    with on(date(2027, 5, 7)):
        after = seedlings.hardening_off(household)

    assert before == []
    assert [(item.state, item.plant_out.starts_on) for item in start] == [
        ("start", date(2027, 4, 22))
    ]
    # Planting out is over: next year's season isn't these seedlings'.
    assert after == []


def test_once_started_each_day_has_its_step(windowsill: Location) -> None:
    _tomatoes(windowsill, hardening_from=date(2027, 4, 10))

    with on(date(2027, 4, 12)):
        (item,) = seedlings.hardening_off(windowsill.site.household)

    assert (item.state, item.day, item.days, item.hours) == ("hardening", 3, 14, (2, 3))


@pytest.mark.parametrize(
    "sowing",
    [{"indoors": False}, {"planted_out_on": date(2027, 4, 1)}],
)
def test_nothing_to_harden_off_when_sown_outdoors_or_planted_out(
    windowsill: Location, sowing: dict[str, Any]
) -> None:
    _tomatoes(windowsill, **sowing)

    with on(START):
        assert seedlings.hardening_off(windowsill.site.household) == []


def test_nothing_without_the_garden_area(windowsill: Location) -> None:
    _tomatoes(windowsill)
    household = windowsill.site.household
    household.garden = False
    household.save(update_fields=["garden"])

    with on(START):
        assert seedlings.hardening_off(household) == []


def test_today_lists_seedlings_to_harden_off(client_as: ClientAs, windowsill: Location) -> None:
    _tomatoes(windowsill)
    _tomatoes(windowsill, hardening_from=date(2027, 4, 1))

    with on(START):
        answer = client_as(Role.VIEWER).get("/api/v1/hardening-off").json()

    assert answer["count"] == 2
    started = next(item for item in answer["items"] if item["state"] == "hardening")
    assert started | {"plant_id": 0} == {
        "plant_id": 0,
        "nickname": "Tomatoes",
        "state": "hardening",
        "days": 14,
        "day": 8,
        "hours": [6, 8],
        "plant_out_from": "2027-04-22",
        "plant_out_until": "2027-05-06",
        "nights_min_c": 10.0,
        # Two weeks before planting out: too early to check the forecast.
        "planting_out": None,
    }


def test_a_plants_page_shows_its_hardening_off(client_as: ClientAs, windowsill: Location) -> None:
    plant = _tomatoes(windowsill)

    with on(START):
        answer = client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sowing").json()

    assert answer["hardening_off"]["state"] == "start"


def test_a_gardener_starts_hardening_off_and_can_take_it_back(
    client_as: ClientAs, windowsill: Location
) -> None:
    plant = _tomatoes(windowsill, came_up_on=date(2027, 3, 9))
    url = f"/api/v1/plants/{plant.pk}/sowing/hardening-off"

    with on(START):
        client = client_as(Role.GARDENER)
        started = send(client, "PUT", url, {"hardening_from": "2027-04-08"})
        early = send(client, "PUT", url, {"hardening_from": "2027-03-08"})
        future = send(client, "PUT", url, {"hardening_from": "2027-04-09"})
        undone = send(client, "PUT", url, {"hardening_from": None})
        viewer = send(client_as(Role.VIEWER), "PUT", url, {"hardening_from": None})

    assert started.json()["hardening_from"] == "2027-04-08"
    assert early.json()["error"]["code"] == "hardening_too_early"
    assert future.json()["error"]["code"] == "hardening_in_future"
    assert undone.json()["hardening_from"] is None
    assert viewer.status_code == 403


def test_seedlings_sown_outdoors_arent_hardened_off(
    client_as: ClientAs, windowsill: Location
) -> None:
    plant = _tomatoes(windowsill, indoors=False)

    with on(START):
        answer = send(
            client_as(Role.GARDENER),
            "PUT",
            f"/api/v1/plants/{plant.pk}/sowing/hardening-off",
            {"hardening_from": "2027-04-08"},
        )

    assert answer.json()["error"]["code"] == "sown_outdoors"


# --- Planting out with the forecast -----------------------------------------------------------

CHECK = date(2027, 4, 16)  # 6 days before the typical planting out


def _days(*lows: float) -> tuple[DayForecast, ...]:
    return tuple(
        DayForecast(CHECK + timedelta(days=n), min_c=low, max_c=low + 10)
        for n, low in enumerate(lows)
    )


def _rules() -> SeedlingRules:
    rules = seedling_rules()
    assert rules is not None
    return rules


def test_crops_planted_out_after_the_frost_wait_for_warm_nights() -> None:
    def crop(name: str) -> dict[str, Any]:
        crop: dict[str, Any] = Taxon.objects.get(scientific_name=name).crop
        return crop

    assert seedlings.waits_for_warm_nights(crop("Solanum lycopersicum"))
    assert seedlings.waits_for_warm_nights(crop("Cosmos"))  # flowers too (decision 5 A)
    # Cabbages go out before the frost date.
    assert not seedlings.waits_for_warm_nights(crop("Brassica oleracea"))


@pytest.mark.parametrize(
    ("lows", "warm_nights", "expected"),
    [
        # Frost first, whatever the crop.
        ((12, 11, -1, 12), True, seedlings.PlantingOut("frost", True, 4, CHECK + timedelta(2), -1)),
        ((12, 0.0, 12), False, seedlings.PlantingOut("frost", False, 3, CHECK + timedelta(1), 0.0)),
        # Today's low has passed.
        ((-1, 12, 12), True, seedlings.PlantingOut("cold_nights", True, 3, CHECK, -1)),
        # Nights below 10 °C: until the last of them, with the coldest.
        (
            (6, 8, 12, 9, 12, 13),
            True,
            seedlings.PlantingOut("cold_nights", True, 6, CHECK + timedelta(3), 6),
        ),
        # Cabbages don't wait for them.
        ((6, 8, 12), False, seedlings.PlantingOut("good", False, 3)),
        ((10, 11, 12), True, seedlings.PlantingOut("good", True, 3)),
        # No forecast.
        ((), True, seedlings.PlantingOut("typical", True)),
    ],
)
def test_whether_to_plant_out_now(
    lows: tuple[float, ...], warm_nights: bool, expected: seedlings.PlantingOut
) -> None:
    assert seedlings.planting_out(_days(*lows), warm_nights, _rules()) == expected


class Weather:
    @hookimpl
    def site_conditions(self, site: Any) -> SiteConditions:
        return SiteConditions(
            attribution="Test weather",
            updated_at=datetime(2027, 4, 16, tzinfo=UTC),
            days=_days(7, 9, 11, 12),
        )


@pytest.fixture
def weather(site: Site) -> Iterator[None]:
    registry.add(PluginInfo("test_weather", "Test weather", "1", "1"), Weather())
    plugin_services.update(site.household, "test_weather", True, {})
    yield
    registry.remove("test_weather")


def test_a_week_before_planting_out_the_forecast_is_checked(
    client_as: ClientAs, windowsill: Location, weather: None, django_assert_max_num_queries: Any
) -> None:
    for _ in range(3):
        _tomatoes(windowsill, hardening_from=date(2027, 4, 8))

    with on(CHECK):
        client = client_as(Role.VIEWER)
        # The same however many seedlings: the forecast is read once per place.
        with django_assert_max_num_queries(15):
            items = client.get("/api/v1/hardening-off").json()["items"]

    assert {json.dumps(item["planting_out"]) for item in items} == {
        json.dumps(
            {
                "verdict": "cold_nights",
                "warm_nights": True,
                "days": 4,
                "on": "2027-04-17",
                "min_c": 7.0,
            }
        )
    }


def test_without_a_weather_plugin_the_dates_are_typical(
    client_as: ClientAs, windowsill: Location
) -> None:
    plant = _tomatoes(windowsill, hardening_from=date(2027, 4, 8))

    with on(CHECK):
        answer = client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sowing").json()

    assert answer["hardening_off"]["planting_out"]["verdict"] == "typical"


@pytest.fixture
def bed(site: Site) -> Location:
    return LocationFactory.create(site=site, name="Bed", kind=LocationKind.OUTDOOR)


def test_a_gardener_plants_out_seedlings_into_a_bed(
    client_as: ClientAs, windowsill: Location, bed: Location
) -> None:
    plant = _tomatoes(windowsill, hardening_from=date(2027, 4, 8))
    url = f"/api/v1/plants/{plant.pk}/sowing/planted-out"

    with on(date(2027, 4, 23)):
        client = client_as(Role.GARDENER)
        planted = send(client, "PUT", url, {"planted_out_on": "2027-04-23", "location_id": bed.pk})
        listed = client.get("/api/v1/hardening-off").json()

    plant.refresh_from_db()
    assert planted.json()["planted_out_on"] == "2027-04-23"
    assert plant.location == bed
    # Done: nothing left to harden off.
    assert listed["count"] == 0


def test_planting_out_can_be_taken_back_and_keeps_the_location(
    client_as: ClientAs, windowsill: Location
) -> None:
    plant = _tomatoes(windowsill, planted_out_on=date(2027, 4, 20))

    with on(date(2027, 4, 23)):
        undone = send(
            client_as(Role.GARDENER),
            "PUT",
            f"/api/v1/plants/{plant.pk}/sowing/planted-out",
            {"planted_out_on": None, "location_id": None},
        )

    assert undone.json()["planted_out_on"] is None


@pytest.mark.parametrize(
    ("body", "code"),
    [
        ({"planted_out_on": "2027-04-24"}, "planted_out_in_future"),
        ({"planted_out_on": "2027-04-07"}, "planted_out_too_early"),  # before hardening off
        ({"planted_out_on": "2027-04-23", "location_id": "indoors"}, "location_indoors"),
        ({"planted_out_on": "2027-04-23", "location_id": "elsewhere"}, "location_not_found"),
    ],
)
def test_planting_out_is_refused(
    client_as: ClientAs, windowsill: Location, body: dict[str, Any], code: str
) -> None:
    plant = _tomatoes(windowsill, hardening_from=date(2027, 4, 8))
    elsewhere = LocationFactory.create(site=SiteFactory.create(), kind=LocationKind.OUTDOOR)
    ids = {"indoors": windowsill.pk, "elsewhere": elsewhere.pk}
    body = {**body, "location_id": ids.get(body.get("location_id", ""))}

    with on(date(2027, 4, 23)):
        answer = send(
            client_as(Role.GARDENER), "PUT", f"/api/v1/plants/{plant.pk}/sowing/planted-out", body
        )

    assert answer.json()["error"]["code"] == code
    plant.refresh_from_db()
    assert plant.location == windowsill


# --- A bright enough spot ---------------------------------------------------------------------

SOWN = date(2027, 2, 1)


def _east_windowsill(site: Site) -> tuple[Location, LightSource]:
    room = LocationFactory.create(site=site, name="Kitchen")
    return room, LightSource.objects.create(location=room, kind="window", direction="E")


def test_the_light_each_month_until_planting_out(client_as: ClientAs, site: Site) -> None:
    kitchen, window = _east_windowsill(site)
    plant = _tomatoes(kitchen, sown_on=SOWN)
    PlantLight.objects.create(plant=plant, light_source=window, distance_cm=30)
    bedroom = LocationFactory.create(site=site, name="Bedroom")
    LightSource.objects.create(location=bedroom, kind="window", direction="S")

    with on(date(2027, 2, 10)):
        light = (
            client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sowing").json()["seedling_light"]
        )

    # February (winter), then March and April (spring), until planting out on 22 April. An east
    # window in Amsterdam is far below the 15 tomato seedlings need.
    assert [(m["year"], m["month"]) for m in light["months"]] == [(2027, 2), (2027, 3), (2027, 4)]
    february, march, april = (m["dli"] for m in light["months"])
    assert february < march == april < 15
    assert light["needs"] == 15.0
    # The brightest Sunfleck knows: the bedroom's south window, still too weak.
    assert (light["brightest"]["location_name"], light["brightest"]["direction"]) == (
        "Bedroom",
        "S",
    )
    assert light["brightest"]["dli"] < 15
    assert (light["rooms"], light["grow_light_hours"], light["grow_light_distance_cm"]) == (
        2,
        [14, 16],
        [5, 10],
    )


def test_a_grow_light_close_above_is_bright_enough(client_as: ClientAs, site: Site) -> None:
    shelf = LocationFactory.create(site=site, name="Shelf")
    lamp = LightSource.objects.create(
        location=shelf, kind="grow_light", ppfd=200, on_time=time(6), off_time=time(22)
    )
    plant = _tomatoes(shelf, sown_on=SOWN)
    # 10 cm below a lamp measured at 30 cm: brighter than where it was measured.
    PlantLight.objects.create(plant=plant, light_source=lamp, distance_cm=10)

    with on(date(2027, 2, 10)):
        light = (
            client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sowing").json()["seedling_light"]
        )

    assert all(month["dli"] >= 15 for month in light["months"])
    # Enough: nothing else to suggest.
    assert light["brightest"] is None


def _under_a_lamp(site: Site, species: str) -> Plant:
    """Seedlings at the distance a lamp was measured, giving about 13 mol/m²/day."""
    shelf = LocationFactory.create(site=site, name="Shelf")
    lamp = LightSource.objects.create(
        location=shelf, kind="grow_light", ppfd=230, on_time=time(6), off_time=time(22)
    )
    plant = _tomatoes(shelf, sown_on=SOWN)
    plant.taxon = Taxon.objects.get(scientific_name=species)
    plant.save(update_fields=["taxon"])
    PlantLight.objects.create(plant=plant, light_source=lamp, distance_cm=30)
    return plant


@pytest.mark.parametrize(
    ("species", "needs", "enough"),
    [
        ("Brassica oleracea", 12.0, True),  # the general light, from seedlings.yaml
        ("Solanum lycopersicum", 15.0, False),  # the crop's own
        ("Capsicum annuum", 15.0, False),
        ("Solanum melongena", 15.0, False),
    ],
)
def test_some_crops_need_more_light_than_others(
    client_as: ClientAs, site: Site, species: str, needs: float, enough: bool
) -> None:
    plant = _under_a_lamp(site, species)

    with on(date(2027, 2, 10)):
        light = (
            client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sowing").json()["seedling_light"]
        )

    assert all(12 <= month["dli"] < 15 for month in light["months"])
    assert light["needs"] == needs
    # When it's enough, nothing else is suggested.
    assert (light["brightest"] is None) == enough


def test_the_light_needed_falls_back_to_the_general_one() -> None:
    rules = _rules()

    assert seedlings.light_needed({"seedling_dli": 15}, rules) == 15.0
    assert seedlings.light_needed({"steps": []}, rules) == rules.dli
    assert seedlings.light_needed(None, rules) == rules.dli


def test_without_a_known_light_there_are_no_months(client_as: ClientAs, site: Site) -> None:
    plant = _tomatoes(LocationFactory.create(site=site, name="Box room"), sown_on=SOWN)

    with on(date(2027, 2, 10)):
        light = (
            client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sowing").json()["seedling_light"]
        )

    assert (light["months"], light["brightest"], light["rooms"]) == ([], None, 0)


@pytest.mark.parametrize(
    ("sowing", "today"),
    [
        ({"indoors": False}, date(2027, 2, 10)),
        ({"planted_out_on": date(2027, 4, 1)}, date(2027, 4, 2)),
        ({}, date(2027, 4, 22)),  # time to go out
    ],
)
def test_no_light_check_outdoors_or_once_its_time_to_go_out(
    client_as: ClientAs, site: Site, sowing: dict[str, Any], today: date
) -> None:
    kitchen, window = _east_windowsill(site)
    plant = _tomatoes(kitchen, sown_on=SOWN, **sowing)
    PlantLight.objects.create(plant=plant, light_source=window, distance_cm=30)

    with on(today):
        answer = client_as(Role.VIEWER).get(f"/api/v1/plants/{plant.pk}/sowing").json()

    assert answer["seedling_light"] is None
