"""Seedlings sown indoors, on their way out: when to start hardening them off, and each day's
step once it has started (decision 6 of the Rose plan: worked out, not scheduled).

Hardening off takes `hardening_off.days` (14) before the crop's typical planting out, from the
care dataset's `seedlings.yaml`. The hours outside grow from the first days' to the last days'
a little each day; the last day, they stay out day and night.
"""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

from sunfleck.accounts.models import Household
from sunfleck.garden import calendar
from sunfleck.garden.models import Sowing
from sunfleck.places.forecast import forecast_days
from sunfleck.places.light_report import source_light
from sunfleck.places.models import LightSource, LocationKind, Site
from sunfleck.places.time import site_today
from sunfleck.plants.models import CARED_FOR
from sunfleck.plugins.types import DayForecast
from sunfleck.prediction.light import MAX_INDOOR_DLI
from sunfleck.prediction.seasons import Season, season_of
from sunfleck.taxonomy.selectors import SeedlingRules, seedling_rules

# A night at or below this is frost, for the planting-out check (the Rose plan, decision 7).
FROST_C = 0.0
# The planting-out check starts this many days before the typical planting out.
CHECK_FROM_DAYS = 7

# The first and the last days of hardening off, as `seedlings.yaml` describes them.
FIRST_DAYS = 3
LAST_DAYS = 3  # including the last, a whole day and night out


@dataclass(frozen=True)
class PlantOut:
    """Where a seedling is timed, today there, and its crop's typical planting out."""

    site: Site
    today: date
    starts_on: date
    ends_on: date


def plant_out(sowing: Sowing, default: Site) -> PlantOut | None:
    """When a seedling sown indoors is typically planted out, in the season it was sown for.
    None if its crop isn't planted out, or isn't timed there. Reads `sowing.plant.taxon` and
    `.location.site`: select them for many."""
    plant = sowing.plant
    crop = plant.taxon.crop if plant.taxon else None
    if not crop:
        return None
    site = plant.location.site if plant.location else default
    step = next(
        (
            step
            for step in calendar.next_season(crop, site, sowing.sown_on)
            if step[0] == "plant_out"
        ),
        None,
    )
    return PlantOut(site, site_today(site), step[1], step[2]) if step else None


def hours_outside(day: int, rules: SeedlingRules) -> tuple[int, int] | None:
    """About how many hours outside on that day of hardening off (1 is the first): the first
    days' hours, growing to the last days'. None from the last day on: all day and night."""
    days = rules.hardening_days
    if day >= days:
        return None
    if day <= FIRST_DAYS:
        return rules.first_hours_outside
    if day > days - LAST_DAYS:
        return rules.last_hours_outside
    share = (day - FIRST_DAYS) / (days - LAST_DAYS + 1 - FIRST_DAYS)
    first, last = rules.first_hours_outside, rules.last_hours_outside
    return (
        round(first[0] + (last[0] - first[0]) * share),
        round(first[1] + (last[1] - first[1]) * share),
    )


def waits_for_warm_nights(crop: dict[str, object]) -> bool:
    """Whether a crop waits for warm nights too: every crop planted out after the last frost
    (the seed-starting review, decision 5)."""
    steps = crop.get("steps")
    if not isinstance(steps, list):
        return False
    return any(
        step["action"] == "plant_out" and step["after"] == "last_frost" and step["weeks"][0] >= 0
        for step in steps
    )


@dataclass(frozen=True)
class PlantingOut:
    """Whether to plant out now, from the forecast.

    `frost`: frost is forecast on `on` (low `min_c`). `cold_nights`: a crop that waits for warm
    nights has nights below them until `on` (the coldest `min_c`). `good`: neither in the
    `days` checked. `typical`: no forecast, so only the typical dates are known.
    """

    verdict: Literal["frost", "cold_nights", "good", "typical"]
    warm_nights: bool
    days: int = 0
    on: date | None = None
    min_c: float | None = None


def planting_out(
    forecast: tuple[DayForecast, ...], warm_nights: bool, rules: SeedlingRules
) -> PlantingOut:
    """Whether the days ahead are good for planting out: no frost, and for a crop that waits
    for them, nights at least `warm_nights` warm. `forecast` starts with today, whose low has
    usually passed (it comes before dawn), so frost counts from tonight, tomorrow's low."""
    lows = [(day.date, day.min_c) for day in forecast if day.min_c is not None]
    if not lows:
        return PlantingOut("typical", warm_nights)
    frost = next(((on, low) for on, low in lows if on > forecast[0].date and low <= FROST_C), None)
    if frost:
        return PlantingOut("frost", warm_nights, len(lows), frost[0], frost[1])
    cold = [(on, low) for on, low in lows if low < rules.warm_night_min_c]
    if warm_nights and cold:
        return PlantingOut(
            "cold_nights", warm_nights, len(lows), cold[-1][0], min(low for _, low in cold)
        )
    return PlantingOut("good", warm_nights, len(lows))


@dataclass(frozen=True)
class Hardening:
    sowing: Sowing
    # `start`: time to start hardening off. `hardening`: it has started.
    state: Literal["start", "hardening"]
    plant_out: PlantOut
    days: int
    # Once started: which day it is (1 is the first; past `days` it's ready to plant out), and
    # about how many hours outside (None: all day and night).
    day: int | None = None
    hours: tuple[int, int] | None = None
    # From a week before the typical planting out: whether to plant out now, from the forecast.
    planting_out: PlantingOut | None = None


Forecasts = Callable[[Site], tuple[DayForecast, ...]]


def hardening(
    sowing: Sowing, default: Site, rules: SeedlingRules, forecasts: Forecasts = forecast_days
) -> Hardening | None:
    """Where a seedling sown indoors is with hardening off today: time to start it, a day of
    it, or (None) neither."""
    if not sowing.indoors or sowing.planted_out_on:
        return None
    timing = plant_out(sowing, default)
    if timing is None:
        return None
    days = rules.hardening_days
    check = None
    if timing.today >= timing.starts_on - timedelta(days=CHECK_FROM_DAYS):
        crop = sowing.plant.taxon.crop if sowing.plant.taxon else {}
        check = planting_out(forecasts(timing.site), waits_for_warm_nights(crop), rules)
    if sowing.hardening_from:
        day = (timing.today - sowing.hardening_from).days + 1
        return Hardening(sowing, "hardening", timing, days, day, hours_outside(day, rules), check)
    if timing.starts_on - timedelta(days=days) <= timing.today <= timing.ends_on:
        return Hardening(sowing, "start", timing, days, planting_out=check)
    return None


def hardening_off(household: Household) -> list[Hardening]:
    """The household's seedlings to start hardening off, or hardening off, today, by name.
    None when it doesn't use the Garden area."""
    rules = seedling_rules()
    default = calendar.default_site(household) if household.garden else None
    if rules is None or default is None:
        return []
    sowings = Sowing.objects.filter(
        plant__household=household,
        plant__status__in=CARED_FOR,
        indoors=True,
        planted_out_on__isnull=True,
    ).select_related("plant__taxon", "plant__location__site")
    known: dict[int, tuple[DayForecast, ...]] = {}

    def forecasts(site: Site) -> tuple[DayForecast, ...]:
        # Once per place, however many seedlings are there.
        if site.pk not in known:
            known[site.pk] = forecast_days(site)
        return known[site.pk]

    found = [item for sowing in sowings if (item := hardening(sowing, default, rules, forecasts))]
    return sorted(found, key=lambda item: (item.sowing.plant.nickname, item.sowing.plant.pk))


# --- A bright enough spot (the Rose plan, decision 5) -----------------------------------------

# How many months ahead the light check looks, at most.
LIGHT_MONTHS = 6


@dataclass(frozen=True)
class MonthLight:
    year: int
    month: int
    # Estimated light at the spot that month (mol/m²/day), from its season's estimate.
    dli: float


@dataclass(frozen=True)
class BrightestSpot:
    """The brightest window or grow light in the household's rooms, in the darkest of the
    months the seedlings are indoors."""

    light: LightSource
    dli: float


@dataclass(frozen=True)
class SeedlingLight:
    """Whether a seedling's spot indoors is bright enough, month by month until it goes out.
    `months` is empty when its light can't be estimated there."""

    months: list[MonthLight]
    brightest: BrightestSpot | None
    rooms: int
    # The light these seedlings need (mol/m²/day): their crop's own, or the general one.
    needs: float


def light_needed(crop: dict[str, object] | None, rules: SeedlingRules) -> float:
    """The light a crop's seedlings need, in mol/m²/day: the crop's own `seedling_dli` (for
    crops that need more, such as tomatoes), or the general one from `seedlings.yaml`."""
    own = (crop or {}).get("seedling_dli")
    return float(own) if isinstance(own, int | float) else rules.dli


def _months(first: date, last: date) -> list[tuple[int, int]]:
    found: list[tuple[int, int]] = []
    year, month = first.year, first.month
    while (year, month) <= (last.year, last.month) and len(found) < LIGHT_MONTHS:
        found.append((year, month))
        year, month = (year + 1, 1) if month == 12 else (year, month + 1)
    return found


def seedling_light(sowing: Sowing, default: Site, rules: SeedlingRules) -> SeedlingLight | None:
    """The light where seedlings sown indoors are, in each month from now until their typical
    planting out, with the brightest spot in the house when it's too weak. None once they're
    out, or if they aren't indoors (or have no planting out)."""
    plant = sowing.plant
    location = plant.location
    if not sowing.indoors or sowing.planted_out_on or location is None:
        return None
    if location.kind != LocationKind.INDOOR:
        return None
    timing = plant_out(sowing, default)
    if timing is None or timing.today >= timing.starts_on:
        return None
    latitude = location.site.latitude
    sources = [
        found
        for link in plant.light_links.select_related("light_source")
        if link.light_source.enabled
        and (found := source_light(link.light_source, latitude, link.distance_cm))
    ]
    months = _months(max(timing.today, sowing.sown_on), timing.starts_on - timedelta(days=1))
    seasons = {(year, month): season_of(date(year, month, 15), latitude) for year, month in months}
    light = (
        [
            MonthLight(
                year,
                month,
                round(min(sum(s.dli[seasons[year, month]] for s in sources), MAX_INDOOR_DLI), 1),
            )
            for year, month in months
        ]
        if sources
        else []
    )
    brightest, rooms = _brightest(plant.household_id, set(seasons.values()))
    needs = light_needed(plant.taxon.crop if plant.taxon else None, rules)
    weak = not light or any(item.dli < needs for item in light)
    return SeedlingLight(light, brightest if weak else None, rooms, needs)


def _brightest(household_id: int, seasons: set[Season]) -> tuple[BrightestSpot | None, int]:
    """The window (at a typical distance) or grow light with the most light in the darkest of
    those seasons, and how many rooms have a light estimate."""
    best: BrightestSpot | None = None
    rooms: set[int] = set()
    lights = LightSource.objects.filter(
        location__site__household_id=household_id,
        location__kind=LocationKind.INDOOR,
        enabled=True,
    ).select_related("location__site")
    for light in lights.order_by("location__name", "pk"):
        found = source_light(light, light.location.site.latitude)
        if found is None:
            continue
        rooms.add(light.location_id)
        darkest = min(found.dli[season] for season in seasons) if seasons else 0.0
        if best is None or darkest > best.dli:
            best = BrightestSpot(light, round(darkest, 1))
    return best, len(rooms)
