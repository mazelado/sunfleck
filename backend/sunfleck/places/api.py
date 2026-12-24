"""Places API: sites, their locations, and the locations' windows and grow lights.

Everyone in the household can see places; Gardeners and Admins can change them.
"""

from datetime import date, time
from typing import Literal

from django.db.models import Prefetch, QuerySet
from django.http import HttpRequest
from ninja import Query, Router, Schema, Status
from ninja.security import django_auth
from pydantic import Field

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.permissions import require_role
from sunfleck.core.errors import ApiError
from sunfleck.core.pagination import ListQuery
from sunfleck.places import frost, light_report, services, spots
from sunfleck.places.humidity import estimated_humidity
from sunfleck.places.light import (
    DEFAULT_PPFD_DISTANCE_CM,
    MAX_DISTANCE_CM,
    MIN_DISTANCE_CM,
    grow_light_dli,
    hours_on,
)
from sunfleck.places.models import (
    BedType,
    Direction,
    Exposure,
    FrostSource,
    Humidity,
    LightSource,
    LightSourceKind,
    Location,
    LocationKind,
    Site,
)
from sunfleck.places.time import site_today
from sunfleck.plants.models import Plant, Wish
from sunfleck.plants.selectors import get_plant
from sunfleck.prediction.light import ASSUMED_WINDOW_DISTANCE_CM
from sunfleck.prediction.seasons import Season
from sunfleck.taxonomy.api import language
from sunfleck.taxonomy.models import CareArchetype, translated

router = Router(tags=["places"], auth=django_auth)

# --- Schemas ----------------------------------------------------------------------------------


class LightSourceIn(Schema):
    kind: LightSourceKind
    name: str = Field(default="", max_length=100)
    direction: Direction | None = None
    ppfd: int | None = Field(default=None, ge=1, le=2500)
    ppfd_distance_cm: int = Field(
        default=DEFAULT_PPFD_DISTANCE_CM,
        ge=MIN_DISTANCE_CM,
        le=MAX_DISTANCE_CM,
        description="Grow lights: how far below the light its PPFD was measured.",
    )
    on_time: time | None = None
    off_time: time | None = None
    enabled: bool = True


class LightSourceOut(Schema):
    id: int
    kind: LightSourceKind
    name: str
    direction: Direction | None
    ppfd: int | None
    ppfd_distance_cm: int
    on_time: time | None
    off_time: time | None
    enabled: bool
    hours_per_day: float | None = Field(description="Grow lights: hours on per day.")
    dli: float | None = Field(description="Grow lights: daily light integral, mol/m²/day.")


class LocationIn(Schema):
    name: str = Field(min_length=1, max_length=100)
    kind: LocationKind
    temperature_min_c: float | None = Field(default=None, ge=-50, le=60)
    temperature_max_c: float | None = Field(default=None, ge=-50, le=60)
    humidity: Humidity | None = None
    exposure: Exposure | None = None
    bed_type: BedType | None = Field(default=None, description="Outdoors: a garden bed's kind.")
    bed_width_cm: int | None = Field(default=None, ge=1, le=10_000)
    bed_length_cm: int | None = Field(default=None, ge=1, le=10_000)


class LocationCreateIn(LocationIn):
    direction: Direction | None = Field(
        default=None, description="Indoors: which way its window faces, to add it as well."
    )


class LocationOut(Schema):
    id: int
    site_id: int
    name: str
    kind: LocationKind
    temperature_min_c: float | None
    temperature_max_c: float | None
    humidity: Humidity | None
    exposure: Exposure | None
    bed_type: BedType | None
    bed_width_cm: int | None
    bed_length_cm: int | None
    light_sources: list[LightSourceOut]
    humidity_estimate: int | None = Field(
        default=None,
        description="Indoors, on a single location: today's humidity in % estimated from the "
        "weather (a plugin). None when there's no weather, or it's warm outside.",
    )
    light_estimate: bool = Field(
        description="Whether its light can be estimated: indoors, a window in use with its "
        "direction, or a grow light with its brightness and hours; outdoors, its sun exposure."
    )
    light_now: float | None = Field(
        description="Its estimated light this season (DLI, mol/m²/day), at a typical distance "
        "from its windows; none without an estimate."
    )


class RoomIn(Schema):
    name: str = Field(min_length=1, max_length=100)
    kind: LocationKind = LocationKind.INDOOR
    direction: Direction | None = Field(
        default=None, description="Indoors: which way its window faces, if it has one."
    )
    exposure: Exposure | None = Field(default=None, description="Outdoors: how much sun.")


class RoomsIn(Schema):
    rooms: list[RoomIn] = Field(min_length=1, max_length=12)


class SeasonDli(Schema):
    spring: float
    summer: float
    autumn: float
    winter: float


class SourceLightOut(Schema):
    """A window or grow light and the light it gives through the year (DLI, mol/m²/day)."""

    id: int
    kind: LightSourceKind
    name: str
    distance_cm: int = Field(
        description="Windows: how far from the glass. On a location, a typical distance."
    )
    dli: SeasonDli


class SeasonLightOut(Schema):
    season: str
    dli: float
    ideal: float = Field(description="What the plant's care profile likes there then.")
    verdict: str = Field(description="low, a_bit_low, good, or bright (more than it likes).")


class PlantLightReportOut(Schema):
    current_season: str
    seasons: list[SeasonLightOut]
    sources: list[SourceLightOut]


class SiteIn(Schema):
    name: str = Field(min_length=1, max_length=100)
    latitude: float
    longitude: float
    timezone: str = Field(max_length=64)


# A frost date's day and month, e.g. "04-20" for 20 April.
MONTH_DAY = r"^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$"


class FrostDatesIn(Schema):
    last_frost: str | None = Field(default=None, pattern=MONTH_DAY, examples=["04-20"])
    first_frost: str | None = Field(default=None, pattern=MONTH_DAY, examples=["10-25"])


class SiteOut(Schema):
    id: int
    name: str
    latitude: float
    longitude: float
    timezone: str
    last_frost: str | None = Field(
        description="The typical last spring frost, as MM-DD. With `frost_source` but none, "
        "it typically doesn't freeze in spring there."
    )
    first_frost: str | None = Field(description="The typical first autumn frost, as MM-DD.")
    frost_source: FrostSource | None = Field(
        description="Where the frost dates come from; none while they're not known."
    )
    frost_years: int | None = Field(description="For an estimate: the years of weather it's from.")
    locations: list[LocationOut]


# --- Conversions ------------------------------------------------------------------------------


def light_source_out(light: LightSource) -> LightSourceOut:
    """Convert a light source for the API. Also used by the plants API."""
    hours = dli = None
    if light.kind == LightSourceKind.GROW_LIGHT and light.on_time and light.off_time:
        hours = round(hours_on(light.on_time, light.off_time), 2)
        if light.ppfd:
            dli = round(grow_light_dli(light.ppfd, light.on_time, light.off_time), 1)
    return LightSourceOut(
        id=light.pk,
        kind=LightSourceKind(light.kind),
        name=light.name,
        direction=Direction(light.direction) if light.direction else None,
        ppfd=light.ppfd,
        ppfd_distance_cm=light.ppfd_distance_cm,
        on_time=light.on_time,
        off_time=light.off_time,
        enabled=light.enabled,
        hours_per_day=hours,
        dli=dli,
    )


def source_light_out(light: light_report.SourceLight) -> SourceLightOut:
    """Also used by the plants API."""
    distance = light.distance_cm
    if distance is None and light.source.kind == LightSourceKind.WINDOW:
        distance = ASSUMED_WINDOW_DISTANCE_CM
    return SourceLightOut(
        id=light.source.pk,
        kind=LightSourceKind(light.source.kind),
        name=light.source.name,
        distance_cm=distance or 0,
        dli=SeasonDli(**{season.value: dli for season, dli in light.dli.items()}),
    )


def _location_out(location: Location, *, with_estimate: bool = False) -> LocationOut:
    estimate = None
    if with_estimate and location.kind == LocationKind.INDOOR:
        estimate = estimated_humidity(location)
    light = light_report.light_now(location, site_today(location.site))
    return LocationOut(
        id=location.pk,
        site_id=location.site_id,
        name=location.name,
        kind=LocationKind(location.kind),
        temperature_min_c=location.temperature_min_c,
        temperature_max_c=location.temperature_max_c,
        humidity=Humidity(location.humidity) if location.humidity else None,
        exposure=Exposure(location.exposure) if location.exposure else None,
        bed_type=BedType(location.bed_type) if location.bed_type else None,
        bed_width_cm=location.bed_width_cm,
        bed_length_cm=location.bed_length_cm,
        light_sources=[light_source_out(light) for light in location.light_sources.all()],
        humidity_estimate=round(estimate) if estimate is not None else None,
        light_estimate=light is not None,
        light_now=light,
    )


def _site_out(site: Site) -> SiteOut:
    return SiteOut(
        id=site.pk,
        name=site.name,
        latitude=site.latitude,
        longitude=site.longitude,
        timezone=site.timezone,
        last_frost=site.last_frost.strftime("%m-%d") if site.last_frost else None,
        first_frost=site.first_frost.strftime("%m-%d") if site.first_frost else None,
        frost_source=FrostSource(site.frost_source) if site.frost_source else None,
        frost_years=site.frost_years,
        locations=[_location_out(location) for location in site.locations.all()],
    )


# --- Lookups (always within the user's household) ---------------------------------------------


def _sites(household: Household) -> QuerySet[Site]:
    locations = Location.objects.prefetch_related("light_sources")
    return household.sites.prefetch_related(Prefetch("locations", queryset=locations))


def _get_site(household: Household, site_id: int) -> Site:
    site = _sites(household).filter(pk=site_id).first()
    if site is None:
        raise ApiError(404, "site_not_found", "This site doesn't exist.")
    return site


def _get_location(household: Household, location_id: int) -> Location:
    location = (
        Location.objects.prefetch_related("light_sources")
        .filter(pk=location_id, site__household=household)
        .first()
    )
    if location is None:
        raise ApiError(404, "location_not_found", "This location doesn't exist.")
    return location


def _get_light_source(household: Household, light_id: int) -> LightSource:
    light = LightSource.objects.filter(pk=light_id, location__site__household=household).first()
    if light is None:
        raise ApiError(404, "light_source_not_found", "This light source doesn't exist.")
    return light


# --- Sites ------------------------------------------------------------------------------------


@router.get("/sites", response=list[SiteOut])
def list_sites(request: HttpRequest) -> list[SiteOut]:
    """All of the household's sites, with their locations and light sources."""
    household = require_role(request, Role.VIEWER).household
    return [_site_out(site) for site in _sites(household)]


@router.post("/sites", response={201: SiteOut})
def create_site(request: HttpRequest, data: SiteIn) -> Status[SiteOut]:
    household = require_role(request, Role.GARDENER).household
    site = services.create_site(household, services.SiteData(**data.model_dump()))
    return Status(201, _site_out(_get_site(household, site.pk)))


@router.get("/sites/{site_id}", response=SiteOut)
def get_site(request: HttpRequest, site_id: int) -> SiteOut:
    household = require_role(request, Role.VIEWER).household
    return _site_out(_get_site(household, site_id))


@router.put("/sites/{site_id}", response=SiteOut)
def update_site(request: HttpRequest, site_id: int, data: SiteIn) -> SiteOut:
    household = require_role(request, Role.GARDENER).household
    site = _get_site(household, site_id)
    services.update_site(site, services.SiteData(**data.model_dump()))
    return _site_out(_get_site(household, site_id))


@router.put("/sites/{site_id}/frost-dates", response=SiteOut)
def set_frost_dates(request: HttpRequest, site_id: int, data: FrostDatesIn) -> SiteOut:
    """Enter the site's typical frost dates. Leaving both out goes back to an estimate, from a
    plugin that can make one (within the hour)."""
    household = require_role(request, Role.GARDENER).household
    site = _get_site(household, site_id)

    def day(value: str | None, field: str) -> date | None:
        if value is None:
            return None
        month, day_of_month = (int(part) for part in value.split("-"))
        try:
            return frost.frost_day(month, day_of_month)
        except ValueError as exc:
            raise ApiError(422, "invalid_date", "There's no such day.", {"field": field}) from exc

    frost.set_frost_dates(
        site, day(data.last_frost, "last_frost"), day(data.first_frost, "first_frost")
    )
    return _site_out(_get_site(household, site_id))


@router.delete("/sites/{site_id}", response={204: None})
def delete_site(request: HttpRequest, site_id: int) -> Status[None]:
    """Delete a site, with all its locations and light sources."""
    household = require_role(request, Role.GARDENER).household
    _get_site(household, site_id).delete()
    return Status(204, None)


# --- Locations --------------------------------------------------------------------------------


@router.post("/sites/{site_id}/locations", response={201: LocationOut})
def create_location(
    request: HttpRequest, site_id: int, data: LocationCreateIn
) -> Status[LocationOut]:
    household = require_role(request, Role.GARDENER).household
    site = _get_site(household, site_id)
    fields = data.model_dump(exclude={"direction"})
    location = services.create_location(site, services.LocationData(**fields), data.direction)
    return Status(201, _location_out(location))


@router.post("/sites/{site_id}/locations/several", response={201: list[LocationOut]})
def create_locations(
    request: HttpRequest, site_id: int, data: RoomsIn
) -> Status[list[LocationOut]]:
    """Add several rooms or spots at once (up to 12), each with the window that lets Sunfleck
    estimate its light: all of them, or none."""
    household = require_role(request, Role.GARDENER).household
    site = _get_site(household, site_id)
    created = services.create_locations(
        site, [services.RoomData(**room.model_dump()) for room in data.rooms]
    )
    return Status(201, [_location_out(location) for location in created])


@router.get("/locations/{location_id}", response=LocationOut)
def get_location(request: HttpRequest, location_id: int) -> LocationOut:
    household = require_role(request, Role.VIEWER).household
    return _location_out(_get_location(household, location_id), with_estimate=True)


@router.get("/locations/{location_id}/light", response=list[SourceLightOut])
def location_light(request: HttpRequest, location_id: int) -> list[SourceLightOut]:
    """How much light each window (at a typical distance) and grow light gives, by season."""
    household = require_role(request, Role.VIEWER).household
    location = _get_location(household, location_id)
    return [source_light_out(light) for light in light_report.location_light(location)]


@router.put("/locations/{location_id}", response=LocationOut)
def update_location(request: HttpRequest, location_id: int, data: LocationIn) -> LocationOut:
    household = require_role(request, Role.GARDENER).household
    location = _get_location(household, location_id)
    services.update_location(location, services.LocationData(**data.model_dump()))
    return _location_out(_get_location(household, location_id))


@router.delete("/locations/{location_id}", response={204: None})
def delete_location(request: HttpRequest, location_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    _get_location(household, location_id).delete()
    return Status(204, None)


# --- Light sources ----------------------------------------------------------------------------


@router.post("/locations/{location_id}/light-sources", response={201: LightSourceOut})
def create_light_source(
    request: HttpRequest, location_id: int, data: LightSourceIn
) -> Status[LightSourceOut]:
    household = require_role(request, Role.GARDENER).household
    location = _get_location(household, location_id)
    light = services.create_light_source(location, services.LightSourceData(**data.model_dump()))
    return Status(201, light_source_out(light))


@router.put("/light-sources/{light_id}", response=LightSourceOut)
def update_light_source(request: HttpRequest, light_id: int, data: LightSourceIn) -> LightSourceOut:
    household = require_role(request, Role.GARDENER).household
    light = _get_light_source(household, light_id)
    services.update_light_source(light, services.LightSourceData(**data.model_dump()))
    return light_source_out(light)


@router.delete("/light-sources/{light_id}", response={204: None})
def delete_light_source(request: HttpRequest, light_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    _get_light_source(household, light_id).delete()
    return Status(204, None)


# --- Finding the best spot --------------------------------------------------------------------


class SpotSeasonOut(Schema):
    season: Season
    dli: float = Field(description="Estimated light there, mol/m²/day.")
    ideal: float = Field(description="What the care profile likes then.")
    verdict: str = Field(description="`low`, `a_bit_low`, `good` or `bright`.")


class SpotOut(Schema):
    location_id: int
    location_name: str
    site_id: int
    site_name: str
    kind: Literal["window", "grow_light", "outdoor"]
    light_source_id: int | None
    light_name: str = Field(description="The window's or grow light's own name, if it has one.")
    direction: Direction | None = Field(description="A window's direction.")
    seasons: list[SpotSeasonOut]
    good_seasons: int = Field(description="In how many seasons the light suits it.")
    compared_to_now: float | None = Field(
        description="For a plant: the year's light there, as a multiple of what it gets now."
    )


class CurrentSpotOut(Schema):
    location_name: str
    seasons: list[SpotSeasonOut]
    good_seasons: int


class SpotsOut(Schema):
    care_profile: str | None = Field(
        description="The care profile compared with, in your language. None: it has none, so "
        "there's nothing to compare with."
    )
    current: CurrentSpotOut | None = Field(description="For a plant: its spot now.")
    rooms: int = Field(
        description="How many rooms (or spots outdoors) have a light estimate to compare."
    )
    site_id: int | None = Field(description="Where to add more rooms: its place, or the first.")
    items: list[SpotOut] = Field(description="Best first. Always estimates.")
    count: int


def _seasons_out(spot: spots.Spot) -> list[SpotSeasonOut]:
    return [
        SpotSeasonOut(season=fit.season, dli=fit.dli, ideal=fit.ideal, verdict=fit.verdict)
        for fit in spot.seasons
    ]


def _spot_out(spot: spots.Spot, current: spots.Spot | None) -> SpotOut:
    light = spot.light
    kind: Literal["window", "grow_light", "outdoor"] = (
        "outdoor" if light is None else "window" if light.kind == "window" else "grow_light"
    )
    compared = None
    if current is not None and current.mean_dli > 0:
        compared = round(spot.mean_dli / current.mean_dli, 1)
    return SpotOut(
        location_id=spot.location.pk,
        location_name=spot.location.name,
        site_id=spot.location.site_id,
        site_name=spot.location.site.name,
        kind=kind,
        light_source_id=light.pk if light else None,
        light_name=light.name if light else "",
        direction=Direction(light.direction) if light and light.direction else None,
        seasons=_seasons_out(spot),
        good_seasons=spot.good_seasons,
        compared_to_now=compared,
    )


def _spots_out(
    household: Household,
    archetype: CareArchetype | None,
    query: ListQuery,
    lang: str,
    plant: Plant | None = None,
) -> SpotsOut:
    site = (
        plant.location.site if plant and plant.location else household.sites.order_by("pk").first()
    )
    site_id = site.pk if site else None
    if archetype is None:
        return SpotsOut(
            care_profile=None, current=None, rooms=0, site_id=site_id, items=[], count=0
        )
    finding = spots.find(household, archetype, plant)
    page = finding.spots[query.offset : query.offset + query.limit]
    current = finding.current
    return SpotsOut(
        care_profile=translated(archetype.name, lang),
        current=CurrentSpotOut(
            location_name=current.location.name,
            seasons=_seasons_out(current),
            good_seasons=current.good_seasons,
        )
        if current
        else None,
        rooms=finding.rooms,
        site_id=site_id,
        items=[_spot_out(spot, current) for spot in page],
        count=len(finding.spots),
    )


@router.get("/plants/{plant_id}/spots", response=SpotsOut)
def plant_spots(request: HttpRequest, plant_id: int, query: Query[ListQuery]) -> SpotsOut:
    """ "Would it do better somewhere else?": the household's spots that suit the plant's care
    profile, best first, by estimated light through the year, compared with its spot now."""
    household = require_role(request, Role.VIEWER).household
    plant = get_plant(
        household,
        plant_id,
        Plant.objects.select_related("location__site", "taxon__archetype", "care_profile"),
    )
    return _spots_out(household, plant.effective_care_profile, query, language(request), plant)


@router.get("/wishlist/{wish_id}/spots", response=SpotsOut)
def wish_spots(request: HttpRequest, wish_id: int, query: Query[ListQuery]) -> SpotsOut:
    """ "Where it would do well": the household's spots that suit a wish's species, best first,
    before buying it."""
    household = require_role(request, Role.VIEWER).household
    wish = (
        Wish.objects.filter(household=household, pk=wish_id)
        .select_related("taxon__archetype")
        .first()
    )
    if wish is None:
        raise ApiError(404, "wish_not_found", "This wish doesn't exist.")
    archetype = wish.taxon.archetype if wish.taxon else None
    return _spots_out(household, archetype, query, language(request))
