"""The garden API's request and response schemas, and the conversions from models to them (split
from api.py to keep it readable; the endpoints are there)."""

from datetime import date, timedelta
from decimal import Decimal
from typing import Literal

from ninja import Schema
from pydantic import Field

from sunfleck.garden import calendar, seedlings
from sunfleck.garden.models import Harvest, HarvestUnit, SeedPacket, Sowing
from sunfleck.places.models import Direction
from sunfleck.plants.models import Plant
from sunfleck.plants.time import plant_today
from sunfleck.taxonomy.api import SpeciesOut, species_out
from sunfleck.taxonomy.selectors import SeedlingRules, seedling_rules


class SeedIn(Schema):
    name: str = Field(min_length=1, max_length=100, description="As on the packet, e.g. Tomato.")
    taxon_id: int | None = Field(
        default=None, description="Its species, for when to sow and plant it out."
    )
    variety: str = Field(default="", max_length=100)
    quantity: str = Field(default="", max_length=50, description="e.g. about 20 seeds.")
    sow_by: int | None = Field(
        default=None, ge=2000, le=2100, description="The last year to sow them in."
    )
    notes: str = Field(default="", max_length=2000)


class SeedOut(Schema):
    id: int
    name: str
    species: SpeciesOut | None
    variety: str
    quantity: str
    sow_by: int | None
    notes: str


def seed_out(packet: SeedPacket, lang: str) -> SeedOut:
    return SeedOut(
        id=packet.pk,
        name=packet.name,
        species=species_out(packet.taxon, lang) if packet.taxon else None,
        variety=packet.variety,
        quantity=packet.quantity,
        sow_by=packet.sow_by,
        notes=packet.notes,
    )


class SowingEntryOut(Schema):
    seed_id: int
    name: str = Field(description="The seeds' name, with their variety.")
    action: calendar.Action
    starts_on: date
    ends_on: date
    sown_on: date | None = Field(
        default=None, description="When these seeds were last sown for this step, if they were."
    )


class WishSowingEntryOut(Schema):
    wish_id: int
    name: str = Field(description="The wish's name.")
    action: calendar.Action
    starts_on: date
    ends_on: date


class SowingCalendarOut(Schema):
    site_id: int
    site_name: str
    frost: calendar.FrostState = Field(
        description="`known`: timed from the site's frost dates. `none`: it doesn't freeze "
        "there, so nothing is timed. `unknown`: the frost dates aren't known yet."
    )
    today: date = Field(description="Today at the site.")
    entries: list[SowingEntryOut]
    wishes: list[WishSowingEntryOut] = Field(
        description="When to sow or plant out the crops on the wishlist, so they can be bought "
        "in time. No harvests.",
    )


class SownIn(Schema):
    location_id: int | None = Field(default=None, description="Where the seedlings are.")
    sown_on: date | None = Field(
        default=None, description="When they were sown, if not today: at most a year ago."
    )
    indoors: bool | None = Field(
        default=None,
        description="Sown indoors, to plant out later. If not given: whether the location is "
        "indoors, or, without one, whether the crop is usually sown indoors first.",
    )


class SownOut(Schema):
    plant_id: int


class SeedPage(Schema):
    items: list[SeedOut]
    count: int = Field(description="How many seed packets there are, across all pages.")


class StepDatesOut(Schema):
    action: calendar.Action
    starts_on: date
    ends_on: date


class TooLateOut(Schema):
    sow_outdoors_from: date | None = Field(description="Sow outdoors from this day, if it can be.")
    plant_out_from: date | None = Field(
        description="Buy young plants, and plant them out from this day."
    )


class PlaceSowingDatesOut(Schema):
    site_id: int
    site_name: str
    frost: calendar.FrostState
    today: date = Field(description="Today at the site.")
    steps: list[StepDatesOut] = Field(
        description="Its next season there, from its frost dates: the season with a step still "
        "to come, and its harvest. Empty unless `frost` is `known`."
    )
    too_late: TooLateOut | None = Field(
        description="When it's too late to sow it indoors this season: what's left instead."
    )


class SowingDatesOut(Schema):
    items: list[PlaceSowingDatesOut] = Field(description="Each of the household's places.")
    count: int


class StartNowOut(Schema):
    taxon_id: int
    scientific_name: str
    common_name: str | None = Field(description="The most common name in your language.")
    action: calendar.Sowing
    starts_on: date
    ends_on: date
    seeds: int = Field(description="How many of the household's seed packets are of it.")
    on_wishlist: bool


class StartNowListOut(Schema):
    site_id: int
    site_name: str
    frost: calendar.FrostState
    today: date = Field(description="Today at the site.")
    items: list[StartNowOut] = Field(description="Soonest first, then by name.")
    count: int


class SowingIn(Schema):
    sown_on: date = Field(description="At most a year ago.")
    indoors: bool = Field(description="Sown indoors, to plant out later.")


class SowingOut(Schema):
    sown_on: date
    indoors: bool
    seed_id: int | None = Field(description="The packet it was sown from, if it's still there.")
    came_up_on: date | None
    hardening_from: date | None
    planted_out_on: date | None


class ComingUpOut(Schema):
    days: list[int] = Field(description="How many days seeds usually take: fewest and most.")
    expected_by: date = Field(description="When they've usually come up: sown on, plus the most.")
    late: bool = Field(description='Whether that day has passed: "Nothing yet?"')
    sow_by: int | None = Field(
        description="The packet's sow-by year, if it was sown after that year: old seeds may "
        "not come up."
    )


class PlantingOutOut(Schema):
    verdict: Literal["frost", "cold_nights", "good", "typical"] = Field(
        description="`frost`: frost is forecast on `on`. `cold_nights`: a crop that waits for "
        "warm nights has colder ones until `on`. `good`: neither in the `days` checked. "
        "`typical`: no forecast (no weather plugin), so only the typical dates are known."
    )
    warm_nights: bool = Field(
        description="Whether this crop waits for warm nights too, not only for frost to pass."
    )
    days: int = Field(description="How many days ahead were checked.")
    on: date | None
    min_c: float | None = Field(description="The frost's low, or the coldest night (°C).")


class HardeningOut(Schema):
    plant_id: int
    nickname: str
    state: Literal["start", "hardening"] = Field(
        description="`start`: time to start hardening it off. `hardening`: it has started."
    )
    days: int = Field(description="How long hardening off takes.")
    day: int | None = Field(
        description="Once started: which day it is (1 is the first). Past `days`, it's ready to "
        "plant out."
    )
    hours: list[int] | None = Field(
        description="Once started: about how many hours outside today, fewest and most. None "
        "from the last day on: all day and night."
    )
    plant_out_from: date = Field(description="Its crop's typical planting out, at its place.")
    plant_out_until: date
    nights_min_c: float = Field(
        description="Bring it in at night until nights stay at least this warm (°C)."
    )
    planting_out: PlantingOutOut | None = Field(
        default=None,
        description="From a week before its typical planting out: whether to plant out now, "
        "from the forecast.",
    )


def hardening_out(item: seedlings.Hardening, rules: SeedlingRules) -> HardeningOut:
    return HardeningOut(
        plant_id=item.sowing.plant_id,
        nickname=item.sowing.plant.nickname,
        state=item.state,
        days=item.days,
        day=item.day,
        hours=list(item.hours) if item.hours else None,
        plant_out_from=item.plant_out.starts_on,
        plant_out_until=item.plant_out.ends_on,
        nights_min_c=rules.warm_night_min_c,
        planting_out=PlantingOutOut(
            verdict=item.planting_out.verdict,
            warm_nights=item.planting_out.warm_nights,
            days=item.planting_out.days,
            on=item.planting_out.on,
            min_c=item.planting_out.min_c,
        )
        if item.planting_out
        else None,
    )


class MonthLightOut(Schema):
    year: int
    month: int
    dli: float = Field(description="Estimated light at its spot that month, mol/m²/day.")


class BrightestSpotOut(Schema):
    location_id: int
    location_name: str
    site_id: int
    kind: Literal["window", "grow_light"]
    light_name: str
    direction: Direction | None
    dli: float = Field(description="Its light in the darkest of those months, mol/m²/day.")


class SeedlingLightOut(Schema):
    needs: float = Field(
        description="About how much light these seedlings need, mol/m²/day: their crop's own "
        "where the care dataset gives one (tomatoes, peppers and aubergines need more), or the "
        "general one."
    )
    months: list[MonthLightOut] = Field(
        description="From now until its typical planting out. Empty when the light where it is "
        "can't be estimated (no window or grow light known to reach it)."
    )
    brightest: BrightestSpotOut | None = Field(
        description="When it's too weak: the brightest window or grow light Sunfleck knows."
    )
    rooms: int = Field(description="How many rooms have a light estimate, to compare.")
    grow_light_hours: list[int] = Field(description="A grow light's hours a day: fewest, most.")
    grow_light_distance_cm: list[int] = Field(
        description="How far above the seedlings: nearest, furthest."
    )


def seedling_light_out(item: seedlings.SeedlingLight, rules: SeedlingRules) -> SeedlingLightOut:
    best = item.brightest
    return SeedlingLightOut(
        needs=item.needs,
        months=[MonthLightOut(year=m.year, month=m.month, dli=m.dli) for m in item.months],
        brightest=BrightestSpotOut(
            location_id=best.light.location_id,
            location_name=best.light.location.name,
            site_id=best.light.location.site_id,
            kind="window" if best.light.kind == "window" else "grow_light",
            light_name=best.light.name,
            direction=Direction(best.light.direction) if best.light.direction else None,
            dli=best.dli,
        )
        if best
        else None,
        rooms=item.rooms,
        grow_light_hours=list(rules.grow_light_hours),
        grow_light_distance_cm=list(rules.grow_light_distance_cm),
    )


class PlantSowingOut(Schema):
    sowing: SowingOut | None = Field(description="None if it isn't known to be grown from seed.")
    from_seed: bool = Field(
        description="Whether its species is grown from seed (it has sowing times), so a sowing "
        "can be added."
    )
    coming_up: ComingUpOut | None = Field(
        default=None,
        description="While it hasn't come up (and isn't hardening off or planted out): how long "
        "seeds usually take.",
    )
    hardening_off: HardeningOut | None = Field(
        default=None,
        description="Sown indoors and not planted out: time to start hardening it off, or the "
        "day of it.",
    )
    seedling_light: SeedlingLightOut | None = Field(
        default=None,
        description="Indoors, until its typical planting out: the light where it is, month by "
        "month, compared with what seedlings need.",
    )


class PlantedOutIn(Schema):
    planted_out_on: date | None = Field(description="None: it hasn't been planted out, after all.")
    location_id: int | None = Field(
        default=None, description="An outdoor location to move it to, if it's moving."
    )


class HardeningIn(Schema):
    hardening_from: date | None = Field(description="None: it hasn't started yet, after all.")


class HardeningPageOut(Schema):
    items: list[HardeningOut] = Field(description="By name.")
    count: int


class CameUpIn(Schema):
    came_up_on: date | None = Field(description="None: it hasn't come up yet, after all.")


def sowing_out(sowing: Sowing) -> SowingOut:
    return SowingOut(
        sown_on=sowing.sown_on,
        indoors=sowing.indoors,
        seed_id=sowing.seed_id,
        came_up_on=sowing.came_up_on,
        hardening_from=sowing.hardening_from,
        planted_out_on=sowing.planted_out_on,
    )


def coming_up_out(plant: Plant, sowing: Sowing) -> ComingUpOut | None:
    if sowing.came_up_on or sowing.hardening_from or sowing.planted_out_on:
        return None
    crop = plant.taxon.crop if plant.taxon else {}
    days = crop.get("germination_days")
    if not days:
        rules = seedling_rules()
        if rules is None:
            return None
        days = list(rules.germination_days)
    expected_by = sowing.sown_on + timedelta(days=days[1])
    packet = sowing.seed
    old = packet is not None and packet.sow_by is not None and packet.sow_by < sowing.sown_on.year
    return ComingUpOut(
        days=list(days),
        expected_by=expected_by,
        late=plant_today(plant) > expected_by,
        sow_by=packet.sow_by if old and packet else None,
    )


def grown_from_seed(crop: dict[str, object] | None) -> bool:
    steps = (crop or {}).get("steps")
    return isinstance(steps, list) and any(
        step["action"] in ("sow_indoors", "sow_outdoors") for step in steps
    )


class HarvestIn(Schema):
    harvested_on: date
    amount: Decimal | None = Field(default=None, ge=0, max_digits=8, decimal_places=2)
    unit: HarvestUnit | None = Field(default=None, description="Needed with an amount.")
    notes: str = Field(default="", max_length=2000)


class HarvestOut(Schema):
    id: int
    harvested_on: date
    amount: float | None
    unit: HarvestUnit | None
    notes: str
    logged_by: str | None = Field(description="The name of who logged it.")


class HarvestTotalsOut(Schema):
    year: int
    grams: float | None = Field(description="The weighed harvests, in grams.")
    pieces: float | None
    bunches: float | None


class HarvestsOut(Schema):
    items: list[HarvestOut] = Field(description="The latest first.")
    count: int = Field(description="How many harvests the plant has, across all pages.")
    this_year: HarvestTotalsOut


def harvest_out(harvest: Harvest) -> HarvestOut:
    return HarvestOut(
        id=harvest.pk,
        harvested_on=harvest.harvested_on,
        amount=float(harvest.amount) if harvest.amount is not None else None,
        unit=HarvestUnit(harvest.unit) if harvest.unit else None,
        notes=harvest.notes,
        logged_by=harvest.logged_by.get_full_name() if harvest.logged_by else None,
    )
