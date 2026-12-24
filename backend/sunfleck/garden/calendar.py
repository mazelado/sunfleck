"""The sowing calendar: when to sow, plant out and harvest the household's seeds.

Each seed's species has crop timing in the care dataset (`Taxon.crop`): steps in weeks from the
site's typical last spring or first autumn frost, and the days to the first harvest. Here
they become dates, from the site's frost dates (places.frost).
"""

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any, Literal

from sunfleck.accounts.models import Household
from sunfleck.garden.models import SeedPacket
from sunfleck.places.models import Site
from sunfleck.plants.models import Wish
from sunfleck.taxonomy.models import Taxon

Action = Literal["sow_indoors", "sow_outdoors", "plant_out", "harvest"]
Sowing = Literal["sow_indoors", "sow_outdoors"]
# Frost dates known; known not to happen (it doesn't freeze there, so nothing is timed by
# them); or not known yet.
FrostState = Literal["known", "none", "unknown"]
# How far ahead the calendar looks.
AHEAD = timedelta(days=365)
# Seeds sown this long before their window count as sown for it.
EARLY = timedelta(weeks=4)


@dataclass(frozen=True)
class Entry:
    seed: SeedPacket
    action: Action
    starts_on: date
    ends_on: date
    # When the packet was last sown for this step, if it was.
    sown_on: date | None = None


def default_site(household: Household) -> Site | None:
    """The place the calendar is for unless one is chosen: the first with frost dates, or the
    first."""
    sites = Site.objects.filter(household=household).order_by("pk")
    return sites.exclude(frost_source="").first() or sites.first()


def frost_state(site: Site) -> FrostState:
    if not site.frost_source:
        return "unknown"
    return "known" if site.last_frost or site.first_frost else "none"


def _frost_on(site: Site, after: str, year: int) -> date | None:
    """The site's frost date (`last_frost` or `first_frost`) in the given year."""
    frost = site.last_frost if after == "last_frost" else site.first_frost
    if frost is None:
        return None
    try:
        return date(year, frost.month, frost.day)
    except ValueError:  # 29 February, in a year without one
        return date(year, 2, 28)


def windows(crop: dict[str, Any], site: Site, year: int) -> list[tuple[Action, date, date]]:
    """The crop's steps as dates, for the season timed from the given year's frost dates, then
    its harvest. Empty when a step's frost date isn't known (or it doesn't freeze there)."""
    found: list[tuple[Action, date, date]] = []
    for step in crop.get("steps", []):
        frost = _frost_on(site, step["after"], year)
        if frost is None:
            return []
        first, last = step["weeks"]
        found.append(
            (step["action"], frost + timedelta(weeks=first), frost + timedelta(weeks=last))
        )
    harvest = crop.get("harvest_days")
    if found and harvest:
        _, starts_on, ends_on = found[-1]
        found.append(
            (
                "harvest",
                starts_on + timedelta(days=harvest[0]),
                ends_on + timedelta(days=harvest[1]),
            )
        )
    return found


def ahead(crop: dict[str, Any], site: Site, today: date) -> list[tuple[Action, date, date]]:
    """The crop's steps from today to a year ahead: this season's not yet over, and next
    season's."""
    found = []
    # The season timed from last year's frost dates may still be going (e.g. garlic planted in
    # autumn and harvested the next summer).
    for year in (today.year - 1, today.year, today.year + 1):
        for action, starts_on, ends_on in windows(crop, site, year):
            if ends_on >= today and starts_on <= today + AHEAD:
                found.append((action, starts_on, ends_on))
    return found


def sown_for(seed: SeedPacket, action: Action, starts_on: date, ends_on: date) -> date | None:
    """When the packet was last sown for a step: in its window, or up to four weeks early (from
    when the app offers it). None for steps that aren't sowing. Reads the prefetched sowings."""
    if action not in ("sow_indoors", "sow_outdoors"):
        return None
    days = [
        sowing.sown_on
        for sowing in seed.sowings.all()
        if starts_on - EARLY <= sowing.sown_on <= ends_on
    ]
    return max(days, default=None)


def calendar(site: Site, today: date) -> list[Entry]:
    """What to do with the household's seeds from today to a year ahead, soonest first."""
    seeds = (
        SeedPacket.objects.filter(household=site.household)
        .select_related("taxon")
        .prefetch_related("sowings")
    )
    entries = [
        Entry(seed, action, starts_on, ends_on, sown_for(seed, action, starts_on, ends_on))
        for seed in seeds
        if seed.taxon and seed.taxon.crop
        for action, starts_on, ends_on in ahead(seed.taxon.crop, site, today)
    ]
    return sorted(entries, key=lambda entry: (entry.starts_on, entry.seed.name, entry.action))


@dataclass(frozen=True)
class WishEntry:
    wish: Wish
    action: Action
    starts_on: date
    ends_on: date


def wish_calendar(site: Site, today: date) -> list[WishEntry]:
    """When to sow or plant out the crops on the household's wishlist, from today to a year
    ahead, soonest first: so the seeds or young plants can be bought in time. No harvests."""
    wishes = Wish.objects.filter(household=site.household).select_related("taxon")
    entries = [
        WishEntry(wish, action, starts_on, ends_on)
        for wish in wishes
        if wish.taxon and wish.taxon.crop
        for action, starts_on, ends_on in ahead(wish.taxon.crop, site, today)
        if action != "harvest"
    ]
    return sorted(
        entries, key=lambda entry: (entry.starts_on, entry.wish.name, entry.wish.pk, entry.action)
    )


def next_season(crop: dict[str, Any], site: Site, today: date) -> list[tuple[Action, date, date]]:
    """The crop's steps in its next season at the site: the first, from last year's, with a step
    still to come (its harvest aside), and that season's harvest. Empty if it isn't timed
    there."""
    for year in (today.year - 1, today.year, today.year + 1):
        found = windows(crop, site, year)
        if any(action != "harvest" and ends_on >= today for action, _, ends_on in found):
            return found
    return []


@dataclass(frozen=True)
class TooLate:
    """It's too late to sow indoors this season: what's left instead, if anything."""

    # Sow outdoors from this day, if the crop can be.
    sow_outdoors_from: date | None
    # Buy young plants, and plant them out from this day.
    plant_out_from: date | None


def too_late(season: list[tuple[Action, date, date]], today: date) -> TooLate | None:
    """None unless the season's indoor sowing is over and its other steps aren't."""
    indoors = next((step for step in season if step[0] == "sow_indoors"), None)
    if indoors is None or indoors[2] >= today:
        return None

    def from_(wanted: Action) -> date | None:
        step = next((step for step in season if step[0] == wanted and step[2] >= today), None)
        return max(step[1], today) if step else None

    return TooLate(sow_outdoors_from=from_("sow_outdoors"), plant_out_from=from_("plant_out"))


@dataclass(frozen=True)
class Startable:
    taxon: Taxon
    action: Sowing
    starts_on: date
    ends_on: date


def startable(site: Site, today: date) -> list[Startable]:
    """The crops in the care dataset that can be sown at the site now: whose indoor or outdoor
    sowing window is open today, or opens later this month. Soonest first, then by name."""
    month_end = date(today.year + today.month // 12, today.month % 12 + 1, 1) - timedelta(days=1)
    found = []
    for taxon in Taxon.objects.filter(crop__has_key="steps").order_by("scientific_name"):
        for action, starts_on, ends_on in ahead(taxon.crop, site, today):
            if (action == "sow_indoors" or action == "sow_outdoors") and starts_on <= month_end:
                found.append(Startable(taxon, action, starts_on, ends_on))
    return sorted(found, key=lambda item: (item.starts_on, item.taxon.scientific_name))
