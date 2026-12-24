"""Garden API: the seeds the household has, the sowing calendar, and harvests.

Everyone in the household can see them; Gardeners and Admins can change them.
"""

from django.http import HttpRequest
from ninja import Query, Router, Status
from ninja.security import django_auth

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.permissions import require_role
from sunfleck.core.errors import ApiError
from sunfleck.core.pagination import ListQuery, paginate
from sunfleck.garden import calendar, seedlings, services
from sunfleck.garden.models import Harvest, SeedPacket, Sowing
from sunfleck.garden.schemas import (
    CameUpIn,
    HardeningIn,
    HardeningOut,
    HardeningPageOut,
    HarvestIn,
    HarvestOut,
    HarvestsOut,
    HarvestTotalsOut,
    PlaceSowingDatesOut,
    PlantedOutIn,
    PlantSowingOut,
    SeedIn,
    SeedlingLightOut,
    SeedOut,
    SeedPage,
    SowingCalendarOut,
    SowingDatesOut,
    SowingEntryOut,
    SowingIn,
    SowingOut,
    SownIn,
    SownOut,
    StartNowListOut,
    StartNowOut,
    StepDatesOut,
    TooLateOut,
    WishSowingEntryOut,
    coming_up_out,
    grown_from_seed,
    hardening_out,
    harvest_out,
    seed_out,
    seedling_light_out,
    sowing_out,
)
from sunfleck.places.models import Site
from sunfleck.places.time import site_today
from sunfleck.plants.selectors import get_plant
from sunfleck.plants.time import plant_today
from sunfleck.taxonomy.api import language
from sunfleck.taxonomy.models import Taxon, translated_names
from sunfleck.taxonomy.selectors import seedling_rules

router = Router(tags=["garden"], auth=django_auth)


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


def _get_seed(household: Household, seed_id: int) -> SeedPacket:
    packet = (
        SeedPacket.objects.select_related("taxon__archetype")
        .filter(pk=seed_id, household=household)
        .first()
    )
    if packet is None:
        raise ApiError(404, "seed_not_found", "These seeds don't exist.")
    return packet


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
    return SeedPage(items=[seed_out(packet, lang) for packet in items], count=count)


@router.post("/seeds", response={201: SeedOut})
def create_seed(request: HttpRequest, data: SeedIn) -> Status[SeedOut]:
    household = require_role(request, Role.GARDENER).household
    packet = services.create_seed(household, services.SeedData(**data.model_dump()))
    return Status(201, seed_out(packet, language(request)))


@router.put("/seeds/{seed_id}", response=SeedOut)
def update_seed(request: HttpRequest, seed_id: int, data: SeedIn) -> SeedOut:
    household = require_role(request, Role.GARDENER).household
    packet = _get_seed(household, seed_id)
    services.update_seed(packet, services.SeedData(**data.model_dump()))
    return seed_out(packet, language(request))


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
                sown_on=entry.sown_on,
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
        sowing=sowing_out(sowing) if sowing else None,
        from_seed=grown_from_seed(plant.taxon.crop if plant.taxon else None),
        coming_up=coming_up_out(plant, sowing) if sowing else None,
        hardening_off=_plant_hardening(household, sowing) if sowing else None,
        seedling_light=_plant_seedling_light(household, sowing) if sowing else None,
    )


def _plant_seedling_light(household: Household, sowing: Sowing) -> SeedlingLightOut | None:
    rules = seedling_rules()
    default = calendar.default_site(household)
    if rules is None or default is None:
        return None
    item = seedlings.seedling_light(sowing, default, rules)
    return seedling_light_out(item, rules) if item else None


def _plant_hardening(household: Household, sowing: Sowing) -> HardeningOut | None:
    rules = seedling_rules()
    default = calendar.default_site(household)
    if rules is None or default is None:
        return None
    item = seedlings.hardening(sowing, default, rules)
    return hardening_out(item, rules) if item else None


@router.get("/hardening-off", response=HardeningPageOut)
def hardening_off(request: HttpRequest, query: Query[ListQuery]) -> HardeningPageOut:
    """For Today: the seedlings to start hardening off, or hardening off, today. Empty unless
    the household uses the Garden area."""
    household = require_role(request, Role.VIEWER).household
    found = seedlings.hardening_off(household)
    rules = seedling_rules()
    page = found[query.offset : query.offset + query.limit]
    return HardeningPageOut(
        items=[hardening_out(item, rules) for item in page] if rules else [],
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
    return sowing_out(sowing)


@router.put("/plants/{plant_id}/sowing/hardening-off", response=SowingOut)
def sowing_hardening_off(request: HttpRequest, plant_id: int, data: HardeningIn) -> SowingOut:
    """Hardening off started on that day (or, with none, hasn't yet)."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    sowing = services.set_hardening_from(plant, data.hardening_from, plant_today(plant))
    return sowing_out(sowing)


@router.put("/plants/{plant_id}/sowing", response=SowingOut)
def set_sowing(request: HttpRequest, plant_id: int, data: SowingIn) -> SowingOut:
    """Say when and where a plant was sown: for one grown from seed before Sunfleck knew, or to
    correct it."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    sowing = services.set_sowing(
        plant, services.SowingData(sown_on=data.sown_on, indoors=data.indoors), plant_today(plant)
    )
    return sowing_out(sowing)


@router.put("/plants/{plant_id}/sowing/came-up", response=SowingOut)
def sowing_came_up(request: HttpRequest, plant_id: int, data: CameUpIn) -> SowingOut:
    """The seedlings came up on that day (or, with none, haven't yet)."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    return sowing_out(services.set_came_up(plant, data.came_up_on, plant_today(plant)))


@router.delete("/plants/{plant_id}/sowing", response={204: None})
def delete_sowing(request: HttpRequest, plant_id: int) -> Status[None]:
    """It wasn't grown from seed after all: forget its sowing. The plant stays."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    Sowing.objects.filter(plant=plant).delete()
    return Status(204, None)


# --- Harvests ---------------------------------------------------------------------------------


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
        items=[harvest_out(harvest) for harvest in harvests],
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
    return Status(201, harvest_out(harvest))


@router.delete("/harvests/{harvest_id}", response={204: None})
def delete_harvest(request: HttpRequest, harvest_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    harvest = Harvest.objects.filter(pk=harvest_id, plant__household=household).first()
    if harvest is None:
        raise ApiError(404, "harvest_not_found", "This harvest doesn't exist.")
    harvest.delete()
    return Status(204, None)
