"""Plants API: plants, the light that reaches them, their photos, and when they flowered.

Everyone in the household can see plants; Gardeners and Admins can change them.
"""

import io
import logging
from dataclasses import asdict
from datetime import date, datetime
from pathlib import PurePosixPath

from django.db import transaction
from django.db.models import (
    Count,
    IntegerField,
    Max,
    OuterRef,
    Prefetch,
    Q,
    QuerySet,
    Subquery,
)
from django.db.models.functions import Coalesce
from django.http import FileResponse, HttpRequest
from django.urls import reverse
from ninja import File, Form, Query, Router, Schema, Status
from ninja.files import UploadedFile
from ninja.security import django_auth
from pydantic import Field

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.permissions import require_role
from sunfleck.ai import diagnosis
from sunfleck.care import services as care_services
from sunfleck.care.glance import glance
from sunfleck.care.models import CareEvent, CareSchedule
from sunfleck.care.schedules import local_today
from sunfleck.core import images, limits
from sunfleck.core.errors import ApiError
from sunfleck.core.pagination import ListQuery, paginate
from sunfleck.places.api import (
    LightSourceOut,
    PlantLightReportOut,
    SeasonLightOut,
    light_source_out,
    source_light_out,
)
from sunfleck.places.light_report import plant_light_report
from sunfleck.places.models import LocationKind
from sunfleck.plants import selectors, services
from sunfleck.plants.models import (
    CARED_FOR,
    ContainerMaterial,
    Flowering,
    LossCause,
    Photo,
    Plant,
    PlantLight,
    PlantStatus,
    PropagationMethod,
    SoilType,
    Wish,
)
from sunfleck.plants.time import plant_today
from sunfleck.taxonomy.api import (
    HarmToPeopleOut,
    ToxicityOut,
    care_profile_ref,
    harm_to_people_out,
    language,
    toxicity_out,
)
from sunfleck.taxonomy.models import Taxon, fold, translated_names

logger = logging.getLogger(__name__)

router = Router(tags=["plants"], auth=django_auth)

# Photos never change (only their caption does), so browsers may keep them.
PHOTO_CACHE_CONTROL = "private, max-age=31536000, immutable"

# --- Schemas ----------------------------------------------------------------------------------


class PlantLightIn(Schema):
    light_source_id: int
    distance_cm: int | None = Field(
        default=None,
        ge=0,
        le=10_000,
        description="The plant's distance from the window, or below the grow light.",
    )


class PlantIn(Schema):
    nickname: str = Field(min_length=1, max_length=100)
    location_id: int | None = None
    status: PlantStatus = PlantStatus.ACTIVE
    status_since: date | None = Field(
        default=None,
        description="The day the status changed. Leave out to set it to today when the "
        "status changes, and to keep it otherwise.",
    )
    container_diameter_cm: int | None = Field(default=None, ge=1, le=500)
    container_height_cm: int | None = Field(default=None, ge=1, le=500)
    container_material: ContainerMaterial | None = None
    soil_type: SoilType | None = None
    acquired_on: date | None = None
    notes: str = Field(default="", max_length=5000)
    sitter_note: str | None = Field(
        default=None,
        max_length=500,
        description="For a plant sitter: what to know about this plant. Leave out to keep it.",
    )
    light_sources: list[PlantLightIn] = Field(
        default=[], max_length=50, description="The windows and grow lights that reach it."
    )
    taxon_id: int | None = Field(default=None, description="Its genus or species.")
    care_profile_key: str | None = Field(
        default=None,
        max_length=50,
        description="A care profile chosen for it; leave out to use its species' profile.",
    )


class PlantCreateIn(PlantIn):
    last_watered_days_ago: int | None = Field(
        default=None,
        ge=0,
        le=365,
        description="Roughly when it was last watered (0: today); leave out if not known.",
    )
    last_fertilized_days_ago: int | None = Field(
        default=None,
        ge=0,
        le=365,
        description="Roughly when it was last fertilized; leave out if not known or never.",
    )
    from_wish_id: int | None = Field(
        default=None, description="The wishlist entry it was on; taken off the wishlist."
    )


class PlantLocationOut(Schema):
    id: int
    name: str
    kind: LocationKind
    site_id: int
    site_name: str


class PhotoCropAreaIn(Schema):
    """A part of a photo, as fractions (0 to 1) of its width and height from the top left."""

    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    width: float = Field(gt=0, le=1)
    height: float = Field(gt=0, le=1)


class PhotoCropOut(PhotoCropAreaIn):
    pass


class PhotoOut(Schema):
    id: int
    plant_id: int
    caption: str
    taken_at: datetime
    width: int
    height: int
    image_url: str
    thumbnail_url: str = Field(description="Shows the crop, when the photo has one.")
    crop: PhotoCropOut | None = Field(
        description="The part of the photo its thumbnail and the plant's cover show."
    )


class PhotoIn(Schema):
    caption: str = Field(default="", max_length=200)


class PhotoCropIn(Schema):
    crop: PhotoCropAreaIn | None = Field(description="None shows the whole photo.")


class CoverIn(Schema):
    photo_id: int


class PlantLightOut(Schema):
    light_source: LightSourceOut
    distance_cm: int | None


class PlantSpeciesOut(Schema):
    id: int
    scientific_name: str
    common_name: str | None
    toxicity: ToxicityOut | None = Field(
        default=None, description="Known toxicity to pets; None means unknown, never safe."
    )
    harmful_to_people: HarmToPeopleOut | None = Field(
        default=None, description="Known harm to people; None means unknown, never safe."
    )


class WishIn(Schema):
    name: str = Field(min_length=1, max_length=100)
    taxon_id: int | None = Field(default=None, description="Its species, if known.")
    link: str = Field(
        default="",
        max_length=500,
        pattern=r"^(https?://\S+)?$",
        description="Where to get it, e.g. a shop's page.",
    )
    notes: str = Field(default="", max_length=2000)


class WishOut(Schema):
    id: int
    name: str
    species: PlantSpeciesOut | None
    link: str
    notes: str
    created_at: datetime


class PlantCareProfileOut(Schema):
    key: str
    name: str
    chosen: bool = Field(description="Chosen for this plant, rather than from its species.")


class CareLevelOut(Schema):
    level: float | None = Field(
        description="1 just after the care, down to 0 when it's due; None while it rests."
    )
    due_in_days: int | None = Field(description="Negative when overdue; None while it rests.")
    resting_until: date | None = Field(description="While it rests: when it starts again.")


class LightLevelOut(Schema):
    dli: float = Field(description="The light at the plant's spot, mol/m²/day.")
    ideal: float = Field(description="What its care profile likes there at this time of year.")


class GlanceOut(Schema):
    """For the slim water, fertilizer and light bars. Each is None when it isn't known."""

    water: CareLevelOut | None
    fertilizer: CareLevelOut | None
    light: LightLevelOut | None


class PlantRefOut(Schema):
    id: int
    nickname: str


class OffspringOut(Schema):
    id: int
    nickname: str
    status: PlantStatus
    propagation_method: PropagationMethod | None
    acquired_on: date | None


class LineageOut(Schema):
    parent: PlantRefOut | None = Field(description="The plant it was grown from, if it's kept.")
    propagation_method: PropagationMethod | None = Field(description="How it was grown.")
    took_on: date | None = Field(
        default=None,
        description="The day it went from propagating to active or dormant; null while it's "
        "propagating, if it never was, or if it took before 2.6.",
    )
    offspring: list[OffspringOut] = Field(description="The plants grown from it, newest first.")


class PlantSummaryOut(Schema):
    id: int
    nickname: str
    status: PlantStatus
    location: PlantLocationOut | None
    cover_thumbnail_url: str | None
    last_watered_at: datetime | None
    species: PlantSpeciesOut | None
    needs_routine: bool = Field(
        description="Looked after (active, dormant or propagating) but has no care schedule yet."
    )
    glance: GlanceOut


class PlantOut(Schema):
    id: int
    nickname: str
    status: PlantStatus
    status_since: date | None = Field(
        description="The day its status last changed; null if it hasn't since it was added "
        "(or not since before 2.2)."
    )
    location: PlantLocationOut | None
    container_diameter_cm: int | None
    container_height_cm: int | None
    container_material: ContainerMaterial | None
    soil_type: SoilType | None
    acquired_on: date | None
    notes: str
    sitter_note: str = Field(default="", description="For a plant sitter, on their page.")
    loss_cause: LossCause | None = Field(
        default=None,
        description="For a plant that died: what the household thinks happened, if they said.",
    )
    cover_photo: PhotoOut | None
    light_sources: list[PlantLightOut]
    last_watered_at: datetime | None
    first_weeks_day: int | None = Field(
        default=None,
        description="While its tips for the first weeks are shown: how many days ago it "
        "arrived, 0 on the day, up to 27. Null when they aren't shown, or are closed.",
    )
    last_repotted_at: datetime | None = Field(
        default=None, description="When it was last repotted (the built-in `repot` care)."
    )
    species: PlantSpeciesOut | None
    care_profile: PlantCareProfileOut | None = Field(
        description="The care profile that applies: chosen for it, or its species'."
    )
    created_at: datetime
    glance: GlanceOut
    lineage: LineageOut


class PropagateIn(Schema):
    method: PropagationMethod
    count: int = Field(default=1, ge=1, le=services.MAX_PROPAGATED)
    nickname: str = Field(
        default="",
        max_length=90,
        description="Their name; by default the parent's with the method: 'Monty (cutting)'.",
    )
    location_id: int | None = Field(default=None, description="By default, the parent's.")
    started_on: date | None = Field(default=None, description="By default, today.")


class MovePlantsIn(Schema):
    location_id: int
    plant_ids: list[int] = Field(min_length=1, max_length=100)


class PlantPage(Schema):
    items: list[PlantSummaryOut]
    count: int = Field(description="How many plants match, across all pages.")


class PhotoPage(Schema):
    items: list[PhotoOut]
    count: int


class PageQuery(Schema):
    limit: int = Field(default=50, ge=1, le=100)
    offset: int = Field(default=0, ge=0)


class PlantFilters(PageQuery):
    q: str = Field(default="", max_length=100, description="Search by name.")
    location_id: int | None = None
    status: PlantStatus | None = None
    needs_routine: bool | None = Field(
        default=None, description="Only plants that do (or don't) need a care schedule."
    )
    care_profile: str | None = Field(
        default=None,
        max_length=64,
        description="Only plants with this care profile (its key): chosen, or from the species.",
    )


# --- Conversions ------------------------------------------------------------------------------


def _photo_url(photo_id: int, variant: str) -> str:
    return reverse(f"api-v1:photo_{variant}", kwargs={"photo_id": photo_id})


def thumbnail_url(photo: Photo) -> str:
    """The photo's thumbnail. It changes with the crop, and browsers keep thumbnails for good,
    so its URL names the current file."""
    version = PurePosixPath(photo.thumbnail.name or "").stem
    return f"{_photo_url(photo.pk, 'thumbnail')}?v={version}"


def photo_out(photo: Photo) -> PhotoOut:
    """Convert a photo for the API. Also used by the care timeline."""
    crop = photo.crop
    return PhotoOut(
        id=photo.pk,
        plant_id=photo.plant_id,
        caption=photo.caption,
        taken_at=photo.taken_at,
        width=photo.width,
        height=photo.height,
        image_url=_photo_url(photo.pk, "image"),
        thumbnail_url=thumbnail_url(photo),
        crop=PhotoCropOut(x=crop.x, y=crop.y, width=crop.width, height=crop.height)
        if crop
        else None,
    )


def location_out(plant: Plant) -> PlantLocationOut | None:
    """The plant's location for the API. Also used by the Today list."""
    location = plant.location
    if location is None:
        return None
    return PlantLocationOut(
        id=location.pk,
        name=location.name,
        kind=LocationKind(location.kind),
        site_id=location.site_id,
        site_name=location.site.name,
    )


def _last_watered_at(plant: Plant) -> datetime | None:
    value = getattr(plant, "last_watered_at", None)  # see _plants
    return value if isinstance(value, datetime) else None


def _last_repotted_at(plant: Plant) -> datetime | None:
    value = getattr(plant, "last_repotted_at", None)  # see _get_plant
    return value if isinstance(value, datetime) else None


def _species_out(plant: Plant, lang: str) -> PlantSpeciesOut | None:
    return _taxon_out(plant.taxon, lang)


def _taxon_out(taxon: Taxon | None, lang: str) -> PlantSpeciesOut | None:
    if taxon is None:
        return None
    names = translated_names(taxon.common_names, lang)
    return PlantSpeciesOut(
        id=taxon.pk,
        scientific_name=taxon.scientific_name,
        common_name=names[0] if names else None,
        toxicity=toxicity_out(taxon, lang),
        harmful_to_people=harm_to_people_out(taxon, lang),
    )


def _care_profile_out(plant: Plant, lang: str) -> PlantCareProfileOut | None:
    ref = care_profile_ref(plant.effective_care_profile, lang)
    if ref is None:
        return None
    return PlantCareProfileOut(key=ref.key, name=ref.name, chosen=plant.care_profile_id is not None)


def _summary_out(plant: Plant, lang: str) -> PlantSummaryOut:
    return PlantSummaryOut(
        id=plant.pk,
        nickname=plant.nickname,
        status=PlantStatus(plant.status),
        location=location_out(plant),
        cover_thumbnail_url=thumbnail_url(plant.cover_photo) if plant.cover_photo else None,
        last_watered_at=_last_watered_at(plant),
        species=_species_out(plant, lang),
        needs_routine=_needs_routine(plant),
        glance=_glance_out(plant),
    )


def _glance_out(plant: Plant) -> GlanceOut:
    found = glance(plant)
    return GlanceOut(
        water=CareLevelOut(**asdict(found.water)) if found.water else None,
        fertilizer=CareLevelOut(**asdict(found.fertilizer)) if found.fertilizer else None,
        light=LightLevelOut(**asdict(found.light)) if found.light else None,
    )


def _needs_routine(plant: Plant) -> bool:
    schedule_count: int = getattr(plant, "schedule_count", 0)
    return plant.status in CARED_FOR and schedule_count == 0


def _plant_out(plant: Plant, lang: str) -> PlantOut:
    return PlantOut(
        id=plant.pk,
        nickname=plant.nickname,
        status=PlantStatus(plant.status),
        status_since=plant.status_since,
        loss_cause=LossCause(plant.loss_cause) if plant.loss_cause else None,
        location=location_out(plant),
        container_diameter_cm=plant.container_diameter_cm,
        container_height_cm=plant.container_height_cm,
        container_material=(
            ContainerMaterial(plant.container_material) if plant.container_material else None
        ),
        soil_type=SoilType(plant.soil_type) if plant.soil_type else None,
        acquired_on=plant.acquired_on,
        notes=plant.notes,
        sitter_note=plant.sitter_note,
        cover_photo=photo_out(plant.cover_photo) if plant.cover_photo else None,
        light_sources=[
            PlantLightOut(
                light_source=light_source_out(link.light_source), distance_cm=link.distance_cm
            )
            for link in plant.light_links.all()
        ],
        last_watered_at=_last_watered_at(plant),
        last_repotted_at=_last_repotted_at(plant),
        first_weeks_day=services.first_weeks_day(plant),
        species=_species_out(plant, lang),
        care_profile=_care_profile_out(plant, lang),
        created_at=plant.created_at,
        glance=_glance_out(plant),
        lineage=_lineage_out(plant),
    )


def _lineage_out(plant: Plant) -> LineageOut:
    offspring = plant.offspring.order_by("-acquired_on", "-id")
    return LineageOut(
        parent=(
            PlantRefOut(id=plant.parent.pk, nickname=plant.parent.nickname)
            if plant.parent
            else None
        ),
        propagation_method=(
            PropagationMethod(plant.propagation_method) if plant.propagation_method else None
        ),
        took_on=plant.took_on,
        offspring=[
            OffspringOut(
                id=child.pk,
                nickname=child.nickname,
                status=PlantStatus(child.status),
                propagation_method=(
                    PropagationMethod(child.propagation_method)
                    if child.propagation_method
                    else None
                ),
                acquired_on=child.acquired_on,
            )
            for child in offspring
        ],
    )


def _plant_data(data: PlantIn) -> services.PlantData:
    fields = data.model_dump(
        exclude={
            "light_sources",
            "last_watered_days_ago",
            "last_fertilized_days_ago",
            "from_wish_id",
        }
    )
    lights = [services.PlantLightData(**light.model_dump()) for light in data.light_sources]
    return services.PlantData(**fields, light_sources=lights)


# --- Lookups (always within the user's household) ---------------------------------------------


def _plants(household: Household) -> QuerySet[Plant]:
    # When the plant was last watered, from the care log (sunfleck.care): care of any type
    # that counts as watering. Skipped waterings don't count. Both are subqueries per plant,
    # which use the index on care events by plant and time, rather than aggregates over a
    # join, which grouped every care event of the household before a page was taken (second
    # review after 2.4, V2).
    last_watered_at = (
        CareEvent.objects.filter(
            plant=OuterRef("pk"), care_type__counts_as_watering=True, skipped=False
        )
        .order_by("-performed_at")
        .values("performed_at")[:1]
    )
    schedule_count = (
        CareSchedule.objects.filter(plant=OuterRef("pk"))
        .order_by()
        .values("plant")
        .annotate(count=Count("pk"))
        .values("count")
    )
    return (
        household.plants.select_related(
            "location__site", "taxon__archetype", "care_profile", "cover_photo"
        )
        .annotate(
            last_watered_at=Subquery(last_watered_at),
            schedule_count=Coalesce(Subquery(schedule_count, output_field=IntegerField()), 0),
        )
        # For the care bars: each plant's schedules and the lights that reach it.
        .prefetch_related(
            Prefetch("schedules", CareSchedule.objects.select_related("care_type")),
            Prefetch("light_links", PlantLight.objects.select_related("light_source")),
        )
        .order_by("nickname", "id")
    )


def _get_plant(household: Household, plant_id: int) -> Plant:
    """The plant, with what its page shows."""
    # When it was last repotted: the built-in type only (a household's own types have no key).
    last_repotted_at = Max(
        "care_events__performed_at",
        filter=Q(care_events__care_type__key="repot", care_events__skipped=False),
    )
    plants = (
        _plants(household)
        .select_related("cover_photo", "parent")
        .annotate(last_repotted_at=last_repotted_at)
    )
    return selectors.get_plant(household, plant_id, plants)


def _get_photo(household: Household, photo_id: int) -> Photo:
    photo = (
        Photo.objects.select_related("plant")
        .filter(pk=photo_id, plant__household=household)
        .first()
    )
    if photo is None:
        raise ApiError(404, "photo_not_found", "This photo doesn't exist.")
    return photo


# --- Plants -----------------------------------------------------------------------------------


@router.get("/plants", response=PlantPage)
def list_plants(request: HttpRequest, filters: Query[PlantFilters]) -> PlantPage:
    """The household's plants, by name, a page at a time."""
    household = require_role(request, Role.VIEWER).household
    plants = _plants(household)
    if filters.q.strip():
        query = filters.q.strip()
        # By the plant's name, or its species' names (scientific, older, or common).
        plants = plants.filter(
            Q(nickname__icontains=query) | Q(taxon__search_text__contains=fold(query))
        )
    if filters.location_id is not None:
        plants = plants.filter(location_id=filters.location_id)
    if filters.status is not None:
        plants = plants.filter(status=filters.status)
    if filters.care_profile is not None:
        # As Plant.effective_care_profile: the one chosen for it, else its species'.
        plants = plants.filter(
            Q(care_profile__key=filters.care_profile)
            | Q(care_profile__isnull=True, taxon__archetype__key=filters.care_profile)
        )
    if filters.needs_routine is not None:
        needing = Q(status__in=CARED_FOR, schedule_count=0)
        plants = plants.filter(needing if filters.needs_routine else ~needing)
    page = plants[filters.offset : filters.offset + filters.limit]
    lang = language(request)
    return PlantPage(items=[_summary_out(plant, lang) for plant in page], count=plants.count())


@router.post("/plants", response={201: PlantOut})
def create_plant(request: HttpRequest, data: PlantCreateIn) -> Status[PlantOut]:
    """Add a plant. When it was last watered and fertilized, if known, is recorded as care
    (marked as estimated), so its first due dates start from there."""
    membership = require_role(request, Role.GARDENER)
    household = membership.household
    with transaction.atomic():
        plant = services.create_plant(household, _plant_data(data), new_arrival=True)
        care_services.log_last_care(
            plant,
            membership.user,
            data.last_watered_days_ago,
            data.last_fertilized_days_ago,
        )
        if data.from_wish_id is not None:
            # Got it: off the wishlist (if someone hasn't taken it off already).
            household.wishlist.filter(pk=data.from_wish_id).delete()
    return Status(201, _plant_out(_get_plant(household, plant.pk), language(request)))


@router.delete("/plants/{plant_id}/first-weeks", response=PlantOut)
def close_first_weeks(request: HttpRequest, plant_id: int) -> PlantOut:
    """Close the plant's tips for its first weeks for good."""
    household = require_role(request, Role.GARDENER).household
    services.close_first_weeks(selectors.get_plant(household, plant_id))
    return _plant_out(_get_plant(household, plant_id), language(request))


class LossCauseIn(Schema):
    cause: LossCause | None = Field(description="Null to clear it.")


@router.put("/plants/{plant_id}/loss-cause", response=PlantOut)
def set_loss_cause(request: HttpRequest, plant_id: int, data: LossCauseIn) -> PlantOut:
    """For a plant that died: note what the household thinks happened, for themselves."""
    household = require_role(request, Role.GARDENER).household
    services.set_loss_cause(selectors.get_plant(household, plant_id), data.cause)
    return _plant_out(_get_plant(household, plant_id), language(request))


@router.post("/plants/move", response=list[PlantSummaryOut])
def move_plants(request: HttpRequest, data: MovePlantsIn) -> list[PlantSummaryOut]:
    """Move plants into a location. Returns the plants that moved (those already there don't).
    The lights that reached them are removed, as they belong to their old location."""
    household = require_role(request, Role.GARDENER).household
    moved = services.move_plants(household, data.location_id, data.plant_ids)
    plants = _plants(household).filter(pk__in=[plant.pk for plant in moved])
    lang = language(request)
    return [_summary_out(plant, lang) for plant in plants]


@router.get("/plants/{plant_id}", response=PlantOut)
def get_plant(request: HttpRequest, plant_id: int) -> PlantOut:
    household = require_role(request, Role.VIEWER).household
    return _plant_out(_get_plant(household, plant_id), language(request))


@router.get("/plants/{plant_id}/light", response=PlantLightReportOut | None)
def plant_light(request: HttpRequest, plant_id: int) -> PlantLightReportOut | None:
    """Is the plant's spot bright enough? Its light in each season compared with what it likes,
    and what each window or grow light gives. None if the plant has no location or care
    profile, or nothing is known about the light there."""
    household = require_role(request, Role.VIEWER).household
    plant = _get_plant(household, plant_id)
    report = plant_light_report(plant, local_today(plant))
    if report is None:
        return None
    return PlantLightReportOut(
        current_season=report.current_season.value,
        seasons=[
            SeasonLightOut(
                season=season.season.value,
                dli=season.dli,
                ideal=season.ideal,
                verdict=season.verdict,
            )
            for season in report.seasons
        ],
        sources=[source_light_out(source) for source in report.sources],
    )


@router.put("/plants/{plant_id}", response=PlantOut)
def update_plant(request: HttpRequest, plant_id: int, data: PlantIn) -> PlantOut:
    household = require_role(request, Role.GARDENER).household
    plant = _get_plant(household, plant_id)
    services.update_plant(plant, _plant_data(data))
    return _plant_out(_get_plant(household, plant_id), language(request))


@router.post("/plants/{plant_id}/propagate", response={201: list[PlantSummaryOut]})
def propagate_plant(
    request: HttpRequest, plant_id: int, data: PropagateIn
) -> Status[list[PlantSummaryOut]]:
    """Add plants grown from this one (cuttings, divisions, offsets, seedlings), marked as
    propagating. They get its species, care profile and, by default, its location and
    lights."""
    household = require_role(request, Role.GARDENER).household
    parent = _get_plant(household, plant_id)
    added = services.propagate(parent, services.PropagationData(**data.model_dump()))
    plants = _plants(household).filter(pk__in=[plant.pk for plant in added]).order_by("id")
    lang = language(request)
    return Status(201, [_summary_out(plant, lang) for plant in plants])


@router.delete("/plants/{plant_id}", response={204: None})
def delete_plant(request: HttpRequest, plant_id: int) -> Status[None]:
    """Delete a plant and its photos."""
    household = require_role(request, Role.GARDENER).household
    _get_plant(household, plant_id).delete()
    return Status(204, None)


@router.put("/plants/{plant_id}/cover", response=PlantOut)
def set_cover_photo(request: HttpRequest, plant_id: int, data: CoverIn) -> PlantOut:
    """Choose which photo shows on the plant's card."""
    household = require_role(request, Role.GARDENER).household
    plant = _get_plant(household, plant_id)
    services.set_cover_photo(plant, data.photo_id)
    return _plant_out(_get_plant(household, plant_id), language(request))


# --- Photos -----------------------------------------------------------------------------------


@router.get("/plants/{plant_id}/photos", response=PhotoPage)
def list_photos(request: HttpRequest, plant_id: int, page: Query[PageQuery]) -> PhotoPage:
    """The plant's photos, newest first."""
    household = require_role(request, Role.VIEWER).household
    photos = _get_plant(household, plant_id).photos.all()
    items = photos[page.offset : page.offset + page.limit]
    return PhotoPage(items=[photo_out(photo) for photo in items], count=photos.count())


@router.post("/plants/{plant_id}/photos", response={201: PhotoOut})
def add_photo(
    request: HttpRequest,
    plant_id: int,
    file: File[UploadedFile],
    caption: Form[str] = "",
    taken_at: Form[datetime | None] = None,
) -> Status[PhotoOut]:
    """Upload a photo (JPEG, PNG, WebP, or HEIC, up to 20 MB). It's resized and its metadata,
    such as GPS position, is removed. A plant's first photo becomes its cover photo.

    `taken_at` is used only if the photo itself doesn't say when it was taken. Without a time
    zone, it's taken to be local time at the plant's site."""
    household = require_role(request, Role.GARDENER).household
    plant = _get_plant(household, plant_id)
    photo = services.add_photo(plant, file, file.size or 0, caption, taken_at)
    return Status(201, photo_out(photo))


class CauseOut(Schema):
    cause: str
    likelihood: str = Field(description="`likely` or `possible`.")
    signs: str = Field(description="What in the photo or the plant's history points to it.")


class DiagnosisOut(Schema):
    summary: str
    causes: list[CauseOut]
    next_steps: list[str]
    urgent: bool = Field(description="The plant could be lost within days without action.")
    photo_clear: bool = Field(description="False if the photo didn't clearly show the problem.")
    attribution: str = Field(description="Which AI suggested it, to show with it.")
    photo: PhotoOut | None = Field(description="The photo, if it was kept on the plant.")


DIAGNOSIS_ERROR_STATUS = {
    "diagnosis_unavailable": 404,
    "ai_quota_exceeded": 429,
}


@router.post("/plants/{plant_id}/diagnosis", response=DiagnosisOut)
def diagnose_plant(
    request: HttpRequest,
    plant_id: int,
    file: File[UploadedFile],
    description: Form[str] = "",
    keep_photo: Form[bool] = False,
) -> DiagnosisOut:
    """What might be wrong with the plant, from a photo of the problem (and a few words, if
    given), with the household's AI plugin. Sends the photo (resized, without metadata), the
    words, and the plant's species, conditions, schedules and recent care; only when asked.
    The answer is suggestions. With `keep_photo`, the photo is added to the plant's photos."""
    household = require_role(request, Role.GARDENER).household
    plant = _get_plant(household, plant_id)
    limits.per_member(request, "ai", limits.AI_PER_MINUTE)
    size = file.size or 0
    if size > images.MAX_UPLOAD_BYTES:
        limit = images.MAX_UPLOAD_BYTES // (1024 * 1024)
        raise ApiError(
            422, "photo_too_large", f"Photos can be up to {limit} MB.", {"field": "file"}
        )
    data = file.read()
    try:
        found = diagnosis.diagnose(plant, io.BytesIO(data), description, language(request))
    except diagnosis.DiagnosisError as exc:
        status = DIAGNOSIS_ERROR_STATUS.get(exc.code, 502 if exc.code.startswith("ai_") else 422)
        raise ApiError(status, exc.code, str(exc)) from exc
    photo = None
    if keep_photo:
        caption = description.strip()[: services.MAX_CAPTION_LENGTH]
        try:
            photo = services.add_photo(plant, io.BytesIO(data), len(data), caption)
        except services.PlantsError:
            # The diagnosis is already paid for: return it, without the photo.
            logger.warning("A diagnosis photo for plant %s couldn't be kept", plant.pk)
    return DiagnosisOut(
        summary=found.summary,
        causes=[CauseOut(**vars(cause)) for cause in found.causes],
        next_steps=found.next_steps,
        urgent=found.urgent,
        photo_clear=found.photo_clear,
        attribution=found.attribution,
        photo=photo_out(photo) if photo else None,
    )


@router.put("/photos/{photo_id}", response=PhotoOut)
def update_photo(request: HttpRequest, photo_id: int, data: PhotoIn) -> PhotoOut:
    household = require_role(request, Role.GARDENER).household
    photo = services.update_photo(_get_photo(household, photo_id), data.caption)
    return photo_out(photo)


@router.put("/photos/{photo_id}/crop", response=PhotoOut)
def crop_photo(request: HttpRequest, photo_id: int, data: PhotoCropIn) -> PhotoOut:
    """Choose the part of the photo its thumbnail and the plant's cover show, or show all of
    it again (`crop` null). The photo itself is kept whole."""
    household = require_role(request, Role.GARDENER).household
    crop = images.Crop(**data.crop.model_dump()) if data.crop else None
    photo = services.crop_photo(_get_photo(household, photo_id), crop)
    return photo_out(photo)


@router.delete("/photos/{photo_id}", response={204: None})
def delete_photo(request: HttpRequest, photo_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    services.delete_photo(_get_photo(household, photo_id))
    return Status(204, None)


def _photo_file(request: HttpRequest, photo_id: int, variant: str) -> FileResponse:
    household = require_role(request, Role.VIEWER).household
    photo = _get_photo(household, photo_id)
    field = photo.image if variant == "image" else photo.thumbnail
    response = FileResponse(field.open("rb"), content_type="image/webp")
    response["Cache-Control"] = PHOTO_CACHE_CONTROL
    return response


@router.get("/photos/{photo_id}/image", url_name="photo_image")
def get_photo_image(request: HttpRequest, photo_id: int) -> FileResponse:
    """The photo itself (WebP, at most 2048 px on its long edge)."""
    return _photo_file(request, photo_id, "image")


@router.get("/photos/{photo_id}/thumbnail", url_name="photo_thumbnail")
def get_photo_thumbnail(request: HttpRequest, photo_id: int) -> FileResponse:
    """A small version of the photo (WebP, at most 512 px on its long edge)."""
    return _photo_file(request, photo_id, "thumbnail")


# --- Flowering -------------------------------------------------------------------------------


class FloweringIn(Schema):
    started_on: date
    ended_on: date | None = Field(
        default=None, description="Empty while it's still in flower; at most one can be."
    )
    notes: str = Field(default="", max_length=2000)


class FloweringOut(Schema):
    id: int
    started_on: date
    ended_on: date | None = Field(description="Empty while it's still in flower.")
    notes: str
    logged_by: str | None = Field(description="The name of who logged it.")
    ask_if_still_in_flower: bool = Field(
        description="It has been in flower 12 weeks since it started, or since someone last "
        "said it still was: ask whether it still is. It's never closed for you."
    )


class FloweringPage(Schema):
    items: list[FloweringOut] = Field(description="The latest first.")
    count: int = Field(description="How many times it has flowered, across all pages.")


def _flowering_out(flowering: Flowering, today: date) -> FloweringOut:
    return FloweringOut(
        id=flowering.pk,
        started_on=flowering.started_on,
        ended_on=flowering.ended_on,
        notes=flowering.notes,
        logged_by=flowering.logged_by.get_full_name() if flowering.logged_by else None,
        ask_if_still_in_flower=services.asks_if_still_in_flower(flowering, today),
    )


def _get_flowering(household: Household, flowering_id: int) -> Flowering:
    flowering = (
        Flowering.objects.select_related("plant__location__site", "logged_by")
        .filter(pk=flowering_id, plant__household=household)
        .first()
    )
    if flowering is None:
        raise ApiError(404, "flowering_not_found", "This time in flower doesn't exist.")
    return flowering


def _flowering_data(data: FloweringIn) -> services.FloweringData:
    return services.FloweringData(**data.model_dump())


@router.get("/plants/{plant_id}/flowerings", response=FloweringPage)
def list_flowerings(request: HttpRequest, plant_id: int, query: Query[ListQuery]) -> FloweringPage:
    """The times the plant was in flower, the latest first."""
    household = require_role(request, Role.VIEWER).household
    plant = selectors.get_plant(household, plant_id, Plant.objects.select_related("location__site"))
    flowerings, count = paginate(
        plant.flowerings.select_related("logged_by").order_by("-started_on", "-id"), query
    )
    today = plant_today(plant)
    return FloweringPage(items=[_flowering_out(item, today) for item in flowerings], count=count)


@router.post("/plants/{plant_id}/flowerings", response={201: FloweringOut})
def start_flowering(request: HttpRequest, plant_id: int, data: FloweringIn) -> Status[FloweringOut]:
    """It's in flower (without `ended_on`), or it was (with one). Days are where it grows."""
    membership = require_role(request, Role.GARDENER)
    plant = selectors.get_plant(
        membership.household, plant_id, Plant.objects.select_related("location__site")
    )
    flowering = services.start_flowering(plant, _flowering_data(data), membership.user)
    return Status(201, _flowering_out(flowering, plant_today(plant)))


@router.put("/flowerings/{flowering_id}", response=FloweringOut)
def update_flowering(request: HttpRequest, flowering_id: int, data: FloweringIn) -> FloweringOut:
    """Change when it was in flower, or say it has finished (with `ended_on`)."""
    household = require_role(request, Role.GARDENER).household
    flowering = services.update_flowering(
        _get_flowering(household, flowering_id), _flowering_data(data)
    )
    return _flowering_out(flowering, plant_today(flowering.plant))


@router.post("/flowerings/{flowering_id}/still-in-flower", response=FloweringOut)
def still_in_flower(request: HttpRequest, flowering_id: int) -> FloweringOut:
    """It's still in flower: the page asks again 12 weeks from today."""
    household = require_role(request, Role.GARDENER).household
    flowering = services.still_in_flower(_get_flowering(household, flowering_id))
    return _flowering_out(flowering, plant_today(flowering.plant))


@router.delete("/flowerings/{flowering_id}", response={204: None})
def delete_flowering(request: HttpRequest, flowering_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    _get_flowering(household, flowering_id).delete()
    return Status(204, None)


# --- The wishlist -----------------------------------------------------------------------------


def _wish_out(wish: Wish, lang: str) -> WishOut:
    return WishOut(
        id=wish.pk,
        name=wish.name,
        species=_taxon_out(wish.taxon, lang),
        link=wish.link,
        notes=wish.notes,
        created_at=wish.created_at,
    )


def _get_wish(household: Household, wish_id: int) -> Wish:
    wish = household.wishlist.select_related("taxon").filter(pk=wish_id).first()
    if wish is None:
        raise ApiError(404, "wish_not_found", "This isn't on the wishlist.")
    return wish


class WishPage(Schema):
    items: list[WishOut]
    count: int = Field(description="How many wishes there are, across all pages.")


@router.get("/wishlist", response=WishPage)
def list_wishlist(request: HttpRequest, query: Query[ListQuery]) -> WishPage:
    """The plants the household would like to have, by name."""
    household = require_role(request, Role.VIEWER).household
    lang = language(request)
    wishes, count = paginate(household.wishlist.select_related("taxon"), query)
    return WishPage(items=[_wish_out(wish, lang) for wish in wishes], count=count)


@router.post("/wishlist", response={201: WishOut})
def add_wish(request: HttpRequest, data: WishIn) -> Status[WishOut]:
    household = require_role(request, Role.GARDENER).household
    wish = services.save_wish(household, None, services.WishData(**data.model_dump()))
    return Status(201, _wish_out(wish, language(request)))


@router.put("/wishlist/{wish_id}", response=WishOut)
def update_wish(request: HttpRequest, wish_id: int, data: WishIn) -> WishOut:
    household = require_role(request, Role.GARDENER).household
    wish = _get_wish(household, wish_id)
    services.save_wish(household, wish, services.WishData(**data.model_dump()))
    return _wish_out(wish, language(request))


@router.delete("/wishlist/{wish_id}", response={204: None})
def delete_wish(request: HttpRequest, wish_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    _get_wish(household, wish_id).delete()
    return Status(204, None)
