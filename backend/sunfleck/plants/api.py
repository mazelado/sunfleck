"""Plants API: plants, the light that reaches them, their photos, and when they flowered.

Everyone in the household can see plants; Gardeners and Admins can change them.
"""

import io
import logging
from datetime import datetime

from django.db import transaction
from django.db.models import (
    Case,
    Count,
    IntegerField,
    OuterRef,
    Prefetch,
    Q,
    QuerySet,
    Subquery,
    When,
)
from django.db.models.functions import Coalesce
from django.http import FileResponse, HttpRequest
from ninja import File, Form, Query, Router, Status
from ninja.files import UploadedFile
from ninja.security import django_auth

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.permissions import require_role
from sunfleck.ai import diagnosis
from sunfleck.care import services as care_services
from sunfleck.care.models import CareEvent, CareSchedule
from sunfleck.care.schedules import local_today
from sunfleck.core import images, limits
from sunfleck.core.errors import ApiError
from sunfleck.core.pagination import ListQuery, paginate
from sunfleck.places.api import (
    PlantLightReportOut,
    SeasonLightOut,
    source_light_out,
)
from sunfleck.places.light_report import plant_light_report
from sunfleck.plants import selectors, services
from sunfleck.plants.models import (
    CARED_FOR,
    Flowering,
    Photo,
    Plant,
    PlantLight,
    Wish,
)
from sunfleck.plants.schemas import (
    CauseOut,
    CoverIn,
    DiagnosisOut,
    FloweringIn,
    FloweringOut,
    FloweringPage,
    LocationPlantsOut,
    LossCauseIn,
    MovePlantsIn,
    PageQuery,
    PhotoCropIn,
    PhotoIn,
    PhotoOut,
    PhotoPage,
    PlantCreateIn,
    PlantFilters,
    PlantIn,
    PlantOut,
    PlantPage,
    PlantSummaryOut,
    ProfilePlantsOut,
    PropagateIn,
    WishIn,
    WishOut,
    WishPage,
    flowering_data,
    flowering_out,
    photo_out,
    plant_data,
    plant_out,
    summary_out,
    thumbnail_url,
    wish_out,
)
from sunfleck.plants.time import plant_today
from sunfleck.taxonomy.api import (
    language,
)
from sunfleck.taxonomy.models import fold

logger = logging.getLogger(__name__)

router = Router(tags=["plants"], auth=django_auth)

# Photos never change (only their caption does), so browsers may keep them.
PHOTO_CACHE_CONTROL = "private, max-age=31536000, immutable"

# --- Lookups (always within the user's household) ---------------------------------------------


def _last_done(**care_type: str | bool) -> Subquery:
    """When care of the types these filters choose was last done for the plant. Skipped care
    doesn't count.

    A subquery per plant, which uses the index on care events by plant and time, rather than an
    aggregate over a join, which groups every care event (second review after 2.4, V2)."""
    events = CareEvent.objects.filter(plant=OuterRef("pk"), skipped=False, **care_type)
    return Subquery(events.order_by("-performed_at").values("performed_at")[:1])


def _plants(household: Household) -> QuerySet[Plant]:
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
            # From the care log (sunfleck.care): care of any type that counts as watering.
            last_watered_at=_last_done(care_type__counts_as_watering=True),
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
    """The plant, with what its page shows: for answering with it. To only find or change it,
    `selectors.get_plant` is much lighter."""
    plants = (
        _plants(household)
        .select_related("cover_photo", "parent")
        # The built-in type only (a household's own types have no key).
        .annotate(last_repotted_at=_last_done(care_type__key="repot"))
    )
    return selectors.get_plant(household, plant_id, plants)


def _get_plant_with_profile(household: Household, plant_id: int) -> Plant:
    """The plant, with where it grows and its care profile."""
    plants = household.plants.select_related("location__site", "taxon__archetype", "care_profile")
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
    """The household's plants, by name, a page at a time: those it looks after first, then those
    that were given away or died."""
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
    plants = plants.order_by(Case(When(status__in=CARED_FOR, then=0), default=1), "nickname", "id")
    page = plants[filters.offset : filters.offset + filters.limit]
    lang = language(request)
    return PlantPage(items=[summary_out(plant, lang) for plant in page], count=plants.count())


@router.get("/plants/care-profiles", response=list[ProfilePlantsOut])
def list_plants_by_care_profile(request: HttpRequest) -> list[ProfilePlantsOut]:
    """The care profiles used by the plants the household looks after, with those plants' names.
    At most one item per care profile, so it isn't paginated."""
    household = require_role(request, Role.VIEWER).household
    plants = (
        household.plants.filter(status__in=CARED_FOR)
        .select_related("taxon__archetype", "care_profile", "cover_photo")
        .order_by("nickname", "id")
    )
    found: dict[str, ProfilePlantsOut] = {}
    for plant in plants:
        profile = plant.effective_care_profile
        if profile is None:
            continue
        group = found.setdefault(
            profile.key,
            ProfilePlantsOut(care_profile=profile.key, nicknames=[], cover_thumbnail_url=None),
        )
        group.nicknames.append(plant.nickname)
        if group.cover_thumbnail_url is None and plant.cover_photo:
            group.cover_thumbnail_url = thumbnail_url(plant.cover_photo)
    return list(found.values())


# How many photos stand for a location's plants.
LOCATION_PHOTOS = 4


@router.get("/plants/by-location", response=list[LocationPlantsOut])
def list_plants_by_location(request: HttpRequest) -> list[LocationPlantsOut]:
    """How many plants the household looks after in each location, with a few of their photos.
    At most one item per location, none for those without plants, so it isn't paginated."""
    household = require_role(request, Role.VIEWER).household
    plants = (
        household.plants.filter(status__in=CARED_FOR, location__isnull=False)
        .select_related("cover_photo")
        .order_by("nickname", "id")
    )
    found: dict[int, LocationPlantsOut] = {}
    for plant in plants:
        if plant.location_id is None:  # for mypy: filtered above
            continue
        here = found.setdefault(
            plant.location_id,
            LocationPlantsOut(location_id=plant.location_id, count=0, cover_thumbnail_urls=[]),
        )
        here.count += 1
        if plant.cover_photo and len(here.cover_thumbnail_urls) < LOCATION_PHOTOS:
            here.cover_thumbnail_urls.append(thumbnail_url(plant.cover_photo))
    return list(found.values())


@router.post("/plants", response={201: PlantOut})
def create_plant(request: HttpRequest, data: PlantCreateIn) -> Status[PlantOut]:
    """Add a plant. When it was last watered and fertilized, if known, is recorded as care
    (marked as estimated), so its first due dates start from there."""
    membership = require_role(request, Role.GARDENER)
    household = membership.household
    with transaction.atomic():
        plant = services.create_plant(household, plant_data(data), new_arrival=True)
        care_services.log_last_care(
            plant,
            membership.user,
            data.last_watered_days_ago,
            data.last_fertilized_days_ago,
        )
        if data.from_wish_id is not None:
            # Got it: off the wishlist (if someone hasn't taken it off already).
            household.wishlist.filter(pk=data.from_wish_id).delete()
    return Status(201, plant_out(_get_plant(household, plant.pk), language(request)))


@router.delete("/plants/{plant_id}/first-weeks", response=PlantOut)
def close_first_weeks(request: HttpRequest, plant_id: int) -> PlantOut:
    """Close the plant's tips for its first weeks for good."""
    household = require_role(request, Role.GARDENER).household
    services.close_first_weeks(selectors.get_plant(household, plant_id))
    return plant_out(_get_plant(household, plant_id), language(request))


@router.post("/plants/{plant_id}/first-weeks", response=PlantOut)
def reopen_first_weeks(request: HttpRequest, plant_id: int) -> PlantOut:
    """Undo closing the plant's tips for its first weeks."""
    household = require_role(request, Role.GARDENER).household
    services.reopen_first_weeks(selectors.get_plant(household, plant_id))
    return plant_out(_get_plant(household, plant_id), language(request))


@router.put("/plants/{plant_id}/loss-cause", response=PlantOut)
def set_loss_cause(request: HttpRequest, plant_id: int, data: LossCauseIn) -> PlantOut:
    """For a plant that died: note what the household thinks happened, for themselves."""
    household = require_role(request, Role.GARDENER).household
    services.set_loss_cause(selectors.get_plant(household, plant_id), data.cause)
    return plant_out(_get_plant(household, plant_id), language(request))


@router.post("/plants/move", response=list[PlantSummaryOut])
def move_plants(request: HttpRequest, data: MovePlantsIn) -> list[PlantSummaryOut]:
    """Move plants into a location. Returns the plants that moved (those already there don't).
    The lights that reached them are removed, as they belong to their old location."""
    household = require_role(request, Role.GARDENER).household
    moved = services.move_plants(household, data.location_id, data.plant_ids)
    plants = _plants(household).filter(pk__in=[plant.pk for plant in moved])
    lang = language(request)
    return [summary_out(plant, lang) for plant in plants]


@router.get("/plants/{plant_id}", response=PlantOut)
def get_plant(request: HttpRequest, plant_id: int) -> PlantOut:
    household = require_role(request, Role.VIEWER).household
    return plant_out(_get_plant(household, plant_id), language(request))


@router.get("/plants/{plant_id}/light", response=PlantLightReportOut | None)
def plant_light(request: HttpRequest, plant_id: int) -> PlantLightReportOut | None:
    """Is the plant's spot bright enough? Its light in each season compared with what it likes,
    and what each window or grow light gives. None if the plant has no location or care
    profile, or nothing is known about the light there."""
    household = require_role(request, Role.VIEWER).household
    plant = _get_plant_with_profile(household, plant_id)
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
    plant = selectors.get_plant(household, plant_id)
    services.update_plant(plant, plant_data(data))
    return plant_out(_get_plant(household, plant_id), language(request))


@router.post("/plants/{plant_id}/propagate", response={201: list[PlantSummaryOut]})
def propagate_plant(
    request: HttpRequest, plant_id: int, data: PropagateIn
) -> Status[list[PlantSummaryOut]]:
    """Add plants grown from this one (cuttings, divisions, offsets, seedlings), marked as
    propagating. They get its species, care profile and, by default, its location and
    lights."""
    household = require_role(request, Role.GARDENER).household
    parent = _get_plant_with_profile(household, plant_id)
    added = services.propagate(parent, services.PropagationData(**data.model_dump()))
    plants = _plants(household).filter(pk__in=[plant.pk for plant in added]).order_by("id")
    lang = language(request)
    return Status(201, [summary_out(plant, lang) for plant in plants])


@router.delete("/plants/{plant_id}", response={204: None})
def delete_plant(request: HttpRequest, plant_id: int) -> Status[None]:
    """Delete a plant and its photos."""
    household = require_role(request, Role.GARDENER).household
    selectors.get_plant(household, plant_id).delete()
    return Status(204, None)


@router.put("/plants/{plant_id}/cover", response=PlantOut)
def set_cover_photo(request: HttpRequest, plant_id: int, data: CoverIn) -> PlantOut:
    """Choose which photo shows on the plant's card."""
    household = require_role(request, Role.GARDENER).household
    plant = selectors.get_plant(household, plant_id)
    services.set_cover_photo(plant, data.photo_id)
    return plant_out(_get_plant(household, plant_id), language(request))


# --- Photos -----------------------------------------------------------------------------------


@router.get("/plants/{plant_id}/photos", response=PhotoPage)
def list_photos(request: HttpRequest, plant_id: int, page: Query[PageQuery]) -> PhotoPage:
    """The plant's photos, newest first."""
    household = require_role(request, Role.VIEWER).household
    photos = selectors.get_plant(household, plant_id).photos.all()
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
    plant = selectors.get_plant(
        household, plant_id, household.plants.select_related("location__site")
    )
    photo = services.add_photo(plant, file, file.size or 0, caption, taken_at)
    return Status(201, photo_out(photo))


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
    plant = _get_plant_with_profile(household, plant_id)
    limits.per_member(request, "ai", limits.AI_PER_MINUTE)
    size = file.size or 0
    if size > images.MAX_UPLOAD_BYTES:
        limit = images.MAX_UPLOAD_BYTES // (1024 * 1024)
        raise ApiError(
            422, "photo_too_large", f"Photos can be up to {limit} MB.", {"field": "file"}
        )
    data = file.read()
    found = diagnosis.diagnose(plant, io.BytesIO(data), description, language(request))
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


def _get_flowering(household: Household, flowering_id: int) -> Flowering:
    flowering = (
        Flowering.objects.select_related("plant__location__site", "logged_by")
        .filter(pk=flowering_id, plant__household=household)
        .first()
    )
    if flowering is None:
        raise ApiError(404, "flowering_not_found", "This time in flower doesn't exist.")
    return flowering


@router.get("/plants/{plant_id}/flowerings", response=FloweringPage)
def list_flowerings(request: HttpRequest, plant_id: int, query: Query[ListQuery]) -> FloweringPage:
    """The times the plant was in flower, the latest first."""
    household = require_role(request, Role.VIEWER).household
    plant = selectors.get_plant(household, plant_id, Plant.objects.select_related("location__site"))
    flowerings, count = paginate(
        plant.flowerings.select_related("logged_by").order_by("-started_on", "-id"), query
    )
    today = plant_today(plant)
    return FloweringPage(items=[flowering_out(item, today) for item in flowerings], count=count)


@router.post("/plants/{plant_id}/flowerings", response={201: FloweringOut})
def start_flowering(request: HttpRequest, plant_id: int, data: FloweringIn) -> Status[FloweringOut]:
    """It's in flower (without `ended_on`), or it was (with one). Days are where it grows."""
    membership = require_role(request, Role.GARDENER)
    plant = selectors.get_plant(
        membership.household, plant_id, Plant.objects.select_related("location__site")
    )
    flowering = services.start_flowering(plant, flowering_data(data), membership.user)
    return Status(201, flowering_out(flowering, plant_today(plant)))


@router.put("/flowerings/{flowering_id}", response=FloweringOut)
def update_flowering(request: HttpRequest, flowering_id: int, data: FloweringIn) -> FloweringOut:
    """Change when it was in flower, or say it has finished (with `ended_on`)."""
    household = require_role(request, Role.GARDENER).household
    flowering = services.update_flowering(
        _get_flowering(household, flowering_id), flowering_data(data)
    )
    return flowering_out(flowering, plant_today(flowering.plant))


@router.post("/flowerings/{flowering_id}/still-in-flower", response=FloweringOut)
def still_in_flower(request: HttpRequest, flowering_id: int) -> FloweringOut:
    """It's still in flower: the page asks again 12 weeks from today."""
    household = require_role(request, Role.GARDENER).household
    flowering = services.still_in_flower(_get_flowering(household, flowering_id))
    return flowering_out(flowering, plant_today(flowering.plant))


@router.delete("/flowerings/{flowering_id}", response={204: None})
def delete_flowering(request: HttpRequest, flowering_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    _get_flowering(household, flowering_id).delete()
    return Status(204, None)


# --- The wishlist -----------------------------------------------------------------------------


def _get_wish(household: Household, wish_id: int) -> Wish:
    wish = household.wishlist.select_related("taxon").filter(pk=wish_id).first()
    if wish is None:
        raise ApiError(404, "wish_not_found", "This isn't on the wishlist.")
    return wish


@router.get("/wishlist", response=WishPage)
def list_wishlist(request: HttpRequest, query: Query[ListQuery]) -> WishPage:
    """The plants the household would like to have, by name."""
    household = require_role(request, Role.VIEWER).household
    lang = language(request)
    wishes, count = paginate(household.wishlist.select_related("taxon"), query)
    return WishPage(items=[wish_out(wish, lang) for wish in wishes], count=count)


@router.post("/wishlist", response={201: WishOut})
def add_wish(request: HttpRequest, data: WishIn) -> Status[WishOut]:
    household = require_role(request, Role.GARDENER).household
    wish = services.save_wish(household, None, services.WishData(**data.model_dump()))
    return Status(201, wish_out(wish, language(request)))


@router.put("/wishlist/{wish_id}", response=WishOut)
def update_wish(request: HttpRequest, wish_id: int, data: WishIn) -> WishOut:
    household = require_role(request, Role.GARDENER).household
    wish = _get_wish(household, wish_id)
    services.save_wish(household, wish, services.WishData(**data.model_dump()))
    return wish_out(wish, language(request))


@router.delete("/wishlist/{wish_id}", response={204: None})
def delete_wish(request: HttpRequest, wish_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    _get_wish(household, wish_id).delete()
    return Status(204, None)
