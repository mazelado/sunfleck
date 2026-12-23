"""Garden API: the seeds the household has, the sowing calendar, and harvests.

Everyone in the household can see them; Gardeners and Admins can change them.
"""

from datetime import date, timedelta
from decimal import Decimal
from typing import Literal

from django.http import HttpRequest
from ninja import Query, Router, Schema, Status
from ninja.security import django_auth
from pydantic import Field

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.permissions import require_role
from sunfleck.core.errors import ApiError
from sunfleck.core.pagination import ListQuery, paginate
from sunfleck.garden import calendar, seedlings, services
from sunfleck.garden.models import Harvest, HarvestUnit, SeedPacket, Sowing
from sunfleck.places.models import Direction, Site
from sunfleck.places.time import site_today
from sunfleck.plants.models import Plant
from sunfleck.plants.selectors import get_plant
from sunfleck.plants.time import plant_today
from sunfleck.taxonomy.api import SpeciesOut, language, species_out
from sunfleck.taxonomy.models import Taxon, translated_names
from sunfleck.taxonomy.selectors import SeedlingRules, seedling_rules

router = Router(tags=["garden"], auth=django_auth)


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


def _seed_out(packet: SeedPacket, lang: str) -> SeedOut:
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


def _site(household: Household, site_id: int | None) -> Site:
    """The site asked for, or by default the first with frost dates, or the first.

    Raises:
        ApiError: If there's no such site, or none at all.
    """
    if site_id is not None:
        site = Site.objects.filter(household=household, pk=site_id).first()
    else:
        site = calendar.default_site(household)
    if site is None:
        raise ApiError(404, "site_not_found", "There's no place yet to grow them.")
    return site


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


def _get_seed(household: Household, seed_id: int) -> SeedPacket:
    packet = (
        SeedPacket.objects.select_related("taxon__archetype")
        .filter(pk=seed_id, household=household)
        .first()
    )
    if packet is None:
        raise ApiError(404, "seed_not_found", "These seeds don't exist.")
    return packet


class SeedPage(Schema):
    items: list[SeedOut]
    count: int = Field(description="How many seed packets there are, across all pages.")


@router.get("/seeds", response=SeedPage)
def list_seeds(request: HttpRequest, query: Query[ListQuery]) -> SeedPage:
    """The household's seeds, by name."""
    household = require_role(request, Role.VIEWER).household
    lang = language(request)
    packets = (
        SeedPacket.objects.filter(household=household)
        .select_related("taxon__archetype")
        .order_by("name", "variety", "id")  # the id too, so pages don't overlap
    )
    items, count = paginate(packets, query)
    return SeedPage(items=[_seed_out(packet, lang) for packet in items], count=count)


@router.post("/seeds", response={201: SeedOut})
def create_seed(request: HttpRequest, data: SeedIn) -> Status[SeedOut]:
    household = require_role(request, Role.GARDENER).household
    packet = services.create_seed(household, services.SeedData(**data.model_dump()))
    return Status(201, _seed_out(packet, language(request)))


@router.put("/seeds/{seed_id}", response=SeedOut)
def update_seed(request: HttpRequest, seed_id: int, data: SeedIn) -> SeedOut:
    household = require_role(request, Role.GARDENER).household
    packet = _get_seed(household, seed_id)
    services.update_seed(packet, services.SeedData(**data.model_dump()))
    return _seed_out(packet, language(request))


@router.delete("/seeds/{seed_id}", response={204: None})
def delete_seed(request: HttpRequest, seed_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    _get_seed(household, seed_id).delete()
    return Status(204, None)


@router.get("/calendar", response=SowingCalendarOut)
def sowing_calendar(request: HttpRequest, site_id: int | None = None) -> SowingCalendarOut:
    """When to sow, plant out and harvest the household's seeds, from today to a year ahead,
    at a site (by default the first with frost dates, or the first)."""
    household = require_role(request, Role.VIEWER).household
    site = _site(household, site_id)
    today = site_today(site)
    return SowingCalendarOut(
        site_id=site.pk,
        site_name=site.name,
        frost=calendar.frost_state(site),
        today=today,
        entries=[
            SowingEntryOut(
                seed_id=entry.seed.pk,
                name=entry.seed.display_name,
                action=entry.action,
                starts_on=entry.starts_on,
                ends_on=entry.ends_on,
            )
            for entry in calendar.calendar(site, today)
        ],
        wishes=[
            WishSowingEntryOut(
                wish_id=entry.wish.pk,
                name=entry.wish.name,
                action=entry.action,
                starts_on=entry.starts_on,
                ends_on=entry.ends_on,
            )
            for entry in calendar.wish_calendar(site, today)
        ],
    )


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


@router.get("/species/{taxon_id}/sowing-dates", response=SowingDatesOut)
def sowing_dates(request: HttpRequest, taxon_id: int, query: Query[ListQuery]) -> SowingDatesOut:
    """When to sow, plant out and harvest a crop at each of the household's places. Empty for
    a species without sowing times."""
    household = require_role(request, Role.VIEWER).household
    taxon = Taxon.objects.filter(pk=taxon_id).first()
    if taxon is None:
        raise ApiError(404, "species_not_found", "This species isn't in the list.")
    if not taxon.crop:
        return SowingDatesOut(items=[], count=0)
    sites, count = paginate(Site.objects.filter(household=household).order_by("pk"), query)
    items = []
    for site in sites:
        today = site_today(site)
        season = calendar.next_season(taxon.crop, site, today)
        late = calendar.too_late(season, today)
        items.append(
            PlaceSowingDatesOut(
                site_id=site.pk,
                site_name=site.name,
                frost=calendar.frost_state(site),
                today=today,
                steps=[
                    StepDatesOut(action=action, starts_on=starts_on, ends_on=ends_on)
                    for action, starts_on, ends_on in season
                ],
                too_late=TooLateOut(
                    sow_outdoors_from=late.sow_outdoors_from, plant_out_from=late.plant_out_from
                )
                if late
                else None,
            )
        )
    return SowingDatesOut(items=items, count=count)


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


@router.get("/calendar/start-now", response=StartNowListOut)
def start_now(
    request: HttpRequest, query: Query[ListQuery], site_id: int | None = None
) -> StartNowListOut:
    """The crops that can be sown now at a site (by default as for the calendar), whether or
    not the household has their seeds: their sowing window is open, or opens this month."""
    household = require_role(request, Role.VIEWER).household
    site = _site(household, site_id)
    today = site_today(site)
    found = calendar.startable(site, today)
    page = found[query.offset : query.offset + query.limit]
    seeds: dict[int, int] = {}
    for taxon_id in SeedPacket.objects.filter(household=household).values_list(
        "taxon_id", flat=True
    ):
        if taxon_id is not None:
            seeds[taxon_id] = seeds.get(taxon_id, 0) + 1
    wished = set(household.wishlist.values_list("taxon_id", flat=True))
    lang = language(request)
    items = []
    for item in page:
        names = translated_names(item.taxon.common_names, lang)
        items.append(
            StartNowOut(
                taxon_id=item.taxon.pk,
                scientific_name=item.taxon.scientific_name,
                common_name=names[0] if names else None,
                action=item.action,
                starts_on=item.starts_on,
                ends_on=item.ends_on,
                seeds=seeds.get(item.taxon.pk, 0),
                on_wishlist=item.taxon.pk in wished,
            )
        )
    return StartNowListOut(
        site_id=site.pk,
        site_name=site.name,
        frost=calendar.frost_state(site),
        today=today,
        items=items,
        count=len(found),
    )


@router.post("/seeds/{seed_id}/sown", response={201: SownOut})
def seeds_sown(request: HttpRequest, seed_id: int, data: SownIn) -> Status[SownOut]:
    """The seeds were sown today: add the seedlings as a plant, of the seeds' species."""
    household = require_role(request, Role.GARDENER).household
    packet = _get_seed(household, seed_id)
    sites = Site.objects.filter(household=household)
    # The day it is where they're sown; without a place, at the household's first.
    site = sites.filter(locations=data.location_id).first() if data.location_id else None
    today = site_today(site or sites.order_by("pk").first())
    plant = services.sown(packet, data.location_id, today, data.sown_on, data.indoors)
    return Status(201, SownOut(plant_id=plant.pk))


# --- Sowings ----------------------------------------------------------------------------------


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


def _hardening_out(item: seedlings.Hardening, rules: SeedlingRules) -> HardeningOut:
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


def _seedling_light_out(item: seedlings.SeedlingLight, rules: SeedlingRules) -> SeedlingLightOut:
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


def _sowing_out(sowing: Sowing) -> SowingOut:
    return SowingOut(
        sown_on=sowing.sown_on,
        indoors=sowing.indoors,
        seed_id=sowing.seed_id,
        came_up_on=sowing.came_up_on,
        hardening_from=sowing.hardening_from,
        planted_out_on=sowing.planted_out_on,
    )


def _coming_up(plant: Plant, sowing: Sowing) -> ComingUpOut | None:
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


def _from_seed(crop: dict[str, object] | None) -> bool:
    steps = (crop or {}).get("steps")
    return isinstance(steps, list) and any(
        step["action"] in ("sow_indoors", "sow_outdoors") for step in steps
    )


@router.get("/plants/{plant_id}/sowing", response=PlantSowingOut)
def plant_sowing(request: HttpRequest, plant_id: int) -> PlantSowingOut:
    """When and where a plant was sown, if it was grown from seed."""
    household = require_role(request, Role.VIEWER).household
    plant = get_plant(household, plant_id)
    sowing = (
        Sowing.objects.filter(plant=plant)
        .select_related("seed", "plant__taxon", "plant__location__site")
        .first()
    )
    return PlantSowingOut(
        sowing=_sowing_out(sowing) if sowing else None,
        from_seed=_from_seed(plant.taxon.crop if plant.taxon else None),
        coming_up=_coming_up(plant, sowing) if sowing else None,
        hardening_off=_plant_hardening(household, sowing) if sowing else None,
        seedling_light=_plant_seedling_light(household, sowing) if sowing else None,
    )


def _plant_seedling_light(household: Household, sowing: Sowing) -> SeedlingLightOut | None:
    rules = seedling_rules()
    default = calendar.default_site(household)
    if rules is None or default is None:
        return None
    item = seedlings.seedling_light(sowing, default, rules)
    return _seedling_light_out(item, rules) if item else None


def _plant_hardening(household: Household, sowing: Sowing) -> HardeningOut | None:
    rules = seedling_rules()
    default = calendar.default_site(household)
    if rules is None or default is None:
        return None
    item = seedlings.hardening(sowing, default, rules)
    return _hardening_out(item, rules) if item else None


@router.get("/hardening-off", response=HardeningPageOut)
def hardening_off(request: HttpRequest, query: Query[ListQuery]) -> HardeningPageOut:
    """For Today: the seedlings to start hardening off, or hardening off, today. Empty unless
    the household uses the Garden area."""
    household = require_role(request, Role.VIEWER).household
    found = seedlings.hardening_off(household)
    rules = seedling_rules()
    page = found[query.offset : query.offset + query.limit]
    return HardeningPageOut(
        items=[_hardening_out(item, rules) for item in page] if rules else [],
        count=len(found),
    )


@router.put("/plants/{plant_id}/sowing/planted-out", response=SowingOut)
def sowing_planted_out(request: HttpRequest, plant_id: int, data: PlantedOutIn) -> SowingOut:
    """It was planted out on that day, moving to an outdoor location if one is given (or, with
    no day, it hasn't been yet)."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    sowing = services.set_planted_out(
        plant, data.planted_out_on, data.location_id, plant_today(plant)
    )
    return _sowing_out(sowing)


@router.put("/plants/{plant_id}/sowing/hardening-off", response=SowingOut)
def sowing_hardening_off(request: HttpRequest, plant_id: int, data: HardeningIn) -> SowingOut:
    """Hardening off started on that day (or, with none, hasn't yet)."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    sowing = services.set_hardening_from(plant, data.hardening_from, plant_today(plant))
    return _sowing_out(sowing)


@router.put("/plants/{plant_id}/sowing", response=SowingOut)
def set_sowing(request: HttpRequest, plant_id: int, data: SowingIn) -> SowingOut:
    """Say when and where a plant was sown: for one grown from seed before Sunfleck knew, or to
    correct it."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    sowing = services.set_sowing(
        plant, services.SowingData(sown_on=data.sown_on, indoors=data.indoors), plant_today(plant)
    )
    return _sowing_out(sowing)


@router.put("/plants/{plant_id}/sowing/came-up", response=SowingOut)
def sowing_came_up(request: HttpRequest, plant_id: int, data: CameUpIn) -> SowingOut:
    """The seedlings came up on that day (or, with none, haven't yet)."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    return _sowing_out(services.set_came_up(plant, data.came_up_on, plant_today(plant)))


@router.delete("/plants/{plant_id}/sowing", response={204: None})
def delete_sowing(request: HttpRequest, plant_id: int) -> Status[None]:
    """It wasn't grown from seed after all: forget its sowing. The plant stays."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    Sowing.objects.filter(plant=plant).delete()
    return Status(204, None)


# --- Harvests ---------------------------------------------------------------------------------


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


def _harvest_out(harvest: Harvest) -> HarvestOut:
    return HarvestOut(
        id=harvest.pk,
        harvested_on=harvest.harvested_on,
        amount=float(harvest.amount) if harvest.amount is not None else None,
        unit=HarvestUnit(harvest.unit) if harvest.unit else None,
        notes=harvest.notes,
        logged_by=harvest.logged_by.get_full_name() if harvest.logged_by else None,
    )


@router.get("/plants/{plant_id}/harvests", response=HarvestsOut)
def list_harvests(request: HttpRequest, plant_id: int, query: Query[ListQuery]) -> HarvestsOut:
    """A plant's harvests, the latest first, and this year's total."""
    household = require_role(request, Role.VIEWER).household
    plant = get_plant(household, plant_id)
    totals = services.harvest_totals(plant, plant_today(plant).year)
    harvests, count = paginate(
        # The id too, so pages don't overlap.
        plant.harvests.select_related("logged_by").order_by("-harvested_on", "-created_at", "-id"),
        query,
    )
    return HarvestsOut(
        items=[_harvest_out(harvest) for harvest in harvests],
        count=count,
        this_year=HarvestTotalsOut(
            year=totals.year,
            grams=totals.grams,
            pieces=float(totals.pieces) if totals.pieces is not None else None,
            bunches=float(totals.bunches) if totals.bunches is not None else None,
        ),
    )


@router.post("/plants/{plant_id}/harvests", response={201: HarvestOut})
def log_harvest(request: HttpRequest, plant_id: int, data: HarvestIn) -> Status[HarvestOut]:
    membership = require_role(request, Role.GARDENER)
    plant = get_plant(membership.household, plant_id)
    if data.harvested_on > plant_today(plant):
        raise ApiError(
            422, "harvest_in_future", "A harvest can't be in the future.", {"field": "harvested_on"}
        )
    harvest = services.log_harvest(
        plant, services.HarvestData(**data.model_dump()), membership.user
    )
    return Status(201, _harvest_out(harvest))


@router.delete("/harvests/{harvest_id}", response={204: None})
def delete_harvest(request: HttpRequest, harvest_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    harvest = Harvest.objects.filter(pk=harvest_id, plant__household=household).first()
    if harvest is None:
        raise ApiError(404, "harvest_not_found", "This harvest doesn't exist.")
    harvest.delete()
    return Status(204, None)
