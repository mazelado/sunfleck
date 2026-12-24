"""The plants API's request and response schemas, and the conversions from models to them (split
from api.py to keep it readable; the endpoints are there)."""

from dataclasses import asdict
from datetime import date, datetime
from pathlib import PurePosixPath

from django.urls import reverse
from ninja import Schema
from pydantic import Field

from sunfleck.care.glance import glance
from sunfleck.places.api import (
    LightSourceOut,
    light_source_out,
)
from sunfleck.places.models import LocationKind
from sunfleck.plants import services
from sunfleck.plants.models import (
    CARED_FOR,
    ContainerMaterial,
    Flowering,
    LossCause,
    Photo,
    Plant,
    PlantStatus,
    PropagationMethod,
    SoilType,
    Wish,
)
from sunfleck.taxonomy.api import (
    HarmfulKindsOut,
    HarmToPeopleOut,
    ToxicityOut,
    care_profile_ref,
    harm_to_people_out,
    harmful_kinds_out,
    toxicity_out,
)
from sunfleck.taxonomy.models import Taxon, translated_names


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
    harmful_kinds: HarmfulKindsOut | None = Field(
        default=None, description="Only when reading one plant, not in lists."
    )


class ProfilePlantsOut(Schema):
    """The plants a household looks after that share a care profile."""

    care_profile: str = Field(description="The care profile's key.")
    nicknames: list[str]
    cover_thumbnail_url: str | None = Field(description="The first of their cover photos.")


class LocationPlantsOut(Schema):
    """The plants a household looks after in one location."""

    location_id: int
    count: int
    cover_thumbnail_urls: list[str] = Field(
        description="Up to four of their cover photos, by the plants' names."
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


def summary_out(plant: Plant, lang: str) -> PlantSummaryOut:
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


def plant_out(plant: Plant, lang: str) -> PlantOut:
    species = _species_out(plant, lang)
    if species and plant.taxon:
        species.harmful_kinds = harmful_kinds_out(plant.taxon, lang)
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
        species=species,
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


def plant_data(data: PlantIn) -> services.PlantData:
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


class LossCauseIn(Schema):
    cause: LossCause | None = Field(description="Null to clear it.")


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


def flowering_out(flowering: Flowering, today: date) -> FloweringOut:
    return FloweringOut(
        id=flowering.pk,
        started_on=flowering.started_on,
        ended_on=flowering.ended_on,
        notes=flowering.notes,
        logged_by=flowering.logged_by.get_full_name() if flowering.logged_by else None,
        ask_if_still_in_flower=services.asks_if_still_in_flower(flowering, today),
    )


def flowering_data(data: FloweringIn) -> services.FloweringData:
    return services.FloweringData(**data.model_dump())


def wish_out(wish: Wish, lang: str) -> WishOut:
    return WishOut(
        id=wish.pk,
        name=wish.name,
        species=_taxon_out(wish.taxon, lang),
        link=wish.link,
        notes=wish.notes,
        created_at=wish.created_at,
    )


class WishPage(Schema):
    items: list[WishOut]
    count: int = Field(description="How many wishes there are, across all pages.")
