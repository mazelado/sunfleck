"""The garden's lines in the morning digest: once, on the day each step's time starts."""

from collections.abc import Callable
from datetime import UTC, date, datetime

import pytest
import time_machine

from sunfleck.accounts.models import Household, Membership, Role
from sunfleck.garden.models import SeedPacket, Sowing
from sunfleck.garden.reminders import Reminder, reminders
from sunfleck.notifications.digest import compose
from sunfleck.notifications.models import NotificationKind
from sunfleck.places.models import FrostSource, Location, Site
from sunfleck.places.tests.factories import LocationFactory, SiteFactory
from sunfleck.plants.models import PlantStatus, Wish
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import Taxon

pytestmark = pytest.mark.django_db

# From a last frost on 15 April: tomatoes are sown indoors from 25 February to 11 March, and
# planted out from 22 April to 6 May, so hardening off starts on 8 April.
SOW = date(2027, 2, 25)
HARDEN = date(2027, 4, 8)
PLANT_OUT = date(2027, 4, 22)


def on(day: date) -> time_machine.travel:
    """Early morning on that day, in Amsterdam."""
    return time_machine.travel(datetime(day.year, day.month, day.day, 6, tzinfo=UTC), tick=False)


@pytest.fixture
def garden(household: Household) -> Household:
    household.garden = True
    household.save(update_fields=["garden"])
    return household


@pytest.fixture
def site(garden: Household) -> Site:
    return SiteFactory.create(
        household=garden,
        last_frost=date(2000, 4, 15),
        first_frost=date(2000, 10, 25),
        frost_source=FrostSource.ESTIMATED,
    )


@pytest.fixture
def windowsill(site: Site) -> Location:
    return LocationFactory.create(site=site, name="Windowsill")


def _tomato() -> Taxon:
    return Taxon.objects.get(scientific_name="Solanum lycopersicum")


def _seedlings(location: Location, **sowing: object) -> Sowing:
    plant = PlantFactory.create(
        household=location.site.household, location=location, nickname="Tomatoes", taxon=_tomato()
    )
    fields: dict[str, object] = {"sown_on": date(2027, 3, 1), "indoors": True, **sowing}
    return Sowing.objects.create(plant=plant, **fields)


def test_seeds_and_wishes_on_the_day_their_time_starts(site: Site) -> None:
    for _ in range(2):
        SeedPacket.objects.create(
            household=site.household, name="Tomato", variety="Roma", taxon=_tomato()
        )
    Wish.objects.create(household=site.household, name="Cherry tomato", taxon=_tomato())
    Wish.objects.create(household=site.household, name="A monstera")

    with on(SOW):
        today = reminders(site.household)
    with on(date(2027, 2, 26)):
        tomorrow = reminders(site.household)

    assert today == [
        Reminder("sow_indoors", "Tomato 'Roma'", date(2027, 3, 11), count=2),
        Reminder("buy", "Cherry tomato", date(2027, 3, 11), step="sow_indoors"),
    ]
    # Once only.
    assert tomorrow == []


def test_no_reminder_for_seeds_already_sown(windowsill: Location) -> None:
    packet = SeedPacket.objects.create(
        household=windowsill.site.household, name="Tomato", taxon=_tomato()
    )
    _seedlings(windowsill, seed=packet, sown_on=date(2027, 2, 20))

    with on(SOW):
        assert reminders(windowsill.site.household) == []


def test_seedlings_sown_indoors_are_hardened_off_then_planted_out(windowsill: Location) -> None:
    _seedlings(windowsill)

    with on(HARDEN):
        harden = reminders(windowsill.site.household)
    with on(PLANT_OUT):
        plant_out = reminders(windowsill.site.household)

    assert harden == [Reminder("harden_off", "Tomatoes", count=14)]
    assert plant_out == [Reminder("plant_out", "Tomatoes", date(2027, 5, 6))]


@pytest.mark.parametrize(
    "change",
    [
        {"hardening_from": date(2027, 4, 1)},  # already started
        {"planted_out_on": date(2027, 4, 5)},
        {"indoors": False},
    ],
)
def test_no_hardening_off_once_started_planted_out_or_sown_outdoors(
    windowsill: Location, change: dict[str, object]
) -> None:
    _seedlings(windowsill, **change)

    with on(HARDEN):
        assert reminders(windowsill.site.household) == []


def test_nothing_for_seedlings_that_died(windowsill: Location) -> None:
    sowing = _seedlings(windowsill)
    sowing.plant.status = PlantStatus.DECEASED
    sowing.plant.save(update_fields=["status"])

    with on(PLANT_OUT):
        assert reminders(windowsill.site.household) == []


def test_nothing_without_the_garden_area(windowsill: Location) -> None:
    household = windowsill.site.household
    _seedlings(windowsill)
    household.garden = False
    household.save(update_fields=["garden"])

    with on(HARDEN):
        assert reminders(household) == []


def test_the_garden_alone_is_worth_a_digest(
    site: Site, windowsill: Location, member_of: Callable[[Role], Membership]
) -> None:
    ada = member_of(Role.GARDENER).user
    SeedPacket.objects.create(household=site.household, name="Tomato", taxon=_tomato())
    SeedPacket.objects.create(household=site.household, name="Tomato", taxon=_tomato())
    Wish.objects.create(household=site.household, name="Cherry tomato", taxon=_tomato())

    with on(SOW):
        digest = compose(ada, site.household, NotificationKind.DIGEST)
        evening = compose(ada, site.household, NotificationKind.REMINDER)

    assert digest is not None
    assert (digest.title, digest.body.split("\n")) == (
        "In the garden today",
        [
            "Time to sow Tomato indoors, until March 11 (2 packets).",
            "On your wishlist: Cherry tomato is sown indoors from today. Time to buy the seeds.",
        ],
    )
    # The morning digest only.
    assert evening is None


def test_hardening_off_and_planting_out_in_the_digest(
    windowsill: Location, member_of: Callable[[Role], Membership]
) -> None:
    ada = member_of(Role.GARDENER).user
    _seedlings(windowsill)

    with on(HARDEN):
        harden = compose(ada, windowsill.site.household, NotificationKind.DIGEST)
    with on(PLANT_OUT):
        plant_out = compose(ada, windowsill.site.household, NotificationKind.DIGEST)

    assert harden is not None
    assert plant_out is not None
    assert harden.body == (
        "Start hardening off Tomatoes: a little longer outside each day, for 14 days before "
        "planting out."
    )
    assert plant_out.body == "Time to plant out Tomatoes, typically from today until May 6."
