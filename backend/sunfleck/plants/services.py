"""Business rules for plants and their photos.

API endpoints call these functions; they never change plant data directly.
"""

import uuid
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import IO, ClassVar

from django.core.files.base import ContentFile
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext as _

from sunfleck.accounts.models import Household, User
from sunfleck.core import images
from sunfleck.core.errors import ServiceError
from sunfleck.places.models import Location
from sunfleck.places.time import household_today, site_today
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
from sunfleck.plants.time import plant_local, plant_today, plant_zone
from sunfleck.plugins.registry import registry
from sunfleck.taxonomy.models import CareArchetype, Taxon

MAX_CAPTION_LENGTH = 200


class PlantsError(ServiceError):
    """A plants rule was broken. `code` is stable and shown to API clients; `field` names the
    form field at fault, if any."""


class PlantNotFoundError(PlantsError):
    """The plant isn't the household's (or doesn't exist): 404."""

    statuses: ClassVar[dict[str, int]] = {"plant_not_found": 404}

    def __init__(self) -> None:
        super().__init__("plant_not_found", "This plant doesn't exist.")


# --- Plants -----------------------------------------------------------------------------------


@dataclass(frozen=True)
class PlantLightData:
    light_source_id: int
    distance_cm: int | None = None


@dataclass(frozen=True)
class PlantData:
    nickname: str
    location_id: int | None = None
    status: PlantStatus = PlantStatus.ACTIVE
    container_diameter_cm: int | None = None
    container_height_cm: int | None = None
    container_material: ContainerMaterial | None = None
    soil_type: SoilType | None = None
    acquired_on: date | None = None
    # The day the status changed. None: today when the status changes, else as it is.
    status_since: date | None = None
    notes: str = ""
    light_sources: list[PlantLightData] = field(default_factory=list)
    # None keeps it as it is, so an app that doesn't know the field doesn't clear it.
    sitter_note: str | None = None
    taxon_id: int | None = None
    care_profile_key: str | None = None


def _location(household: Household, location_id: int | None) -> Location | None:
    if location_id is None:
        return None
    location = Location.objects.filter(pk=location_id, site__household=household).first()
    if location is None:
        raise PlantsError("location_not_found", "This location doesn't exist.", "location_id")
    return location


def _light_links(
    plant: Plant, location: Location | None, lights: list[PlantLightData]
) -> list[PlantLight]:
    """Check that every light reaching the plant belongs to its location."""
    ids = [light.light_source_id for light in lights]
    if len(set(ids)) != len(ids):
        raise PlantsError(
            "duplicate_light_source", "Each light source can be added once.", "light_sources"
        )
    found = {
        light.pk: light for light in (location.light_sources.filter(pk__in=ids) if location else [])
    }
    if len(found) != len(ids):
        raise PlantsError(
            "light_source_not_in_location",
            "Choose windows and grow lights from the plant's location.",
            "light_sources",
        )
    return [
        PlantLight(
            plant=plant,
            light_source=found[light.light_source_id],
            distance_cm=light.distance_cm,
        )
        for light in lights
    ]


def _taxon(taxon_id: int | None) -> Taxon | None:
    if taxon_id is None:
        return None
    taxon = Taxon.objects.filter(pk=taxon_id).first()
    if taxon is None:
        raise PlantsError("species_not_found", "This species isn't in the list.", "taxon_id")
    return taxon


def _care_profile(key: str | None) -> CareArchetype | None:
    if not key:
        return None
    profile = CareArchetype.objects.filter(key=key).first()
    if profile is None:
        raise PlantsError(
            "care_profile_not_found", "This care profile doesn't exist.", "care_profile_key"
        )
    return profile


def _apply_status(plant: Plant, data: PlantData) -> None:
    """Set the status, and the day it changed: the one given, or today where the plant grows
    when it changes without one. A new plant has no day unless one is given."""
    changed = plant.pk is not None and plant.status != data.status
    since_before = plant.status_since
    if data.status_since is not None:
        if data.status_since > plant_today(plant):
            raise PlantsError("status_since_in_future", "This day hasn't come yet.", "status_since")
        plant.status_since = data.status_since
    elif changed:
        plant.status_since = plant_today(plant)
    _apply_took(plant, data.status, changed=changed, took_was_latest=plant.took_on == since_before)
    plant.status = data.status
    if plant.status != PlantStatus.DECEASED:
        plant.loss_cause = ""


# Taking is going from Propagating to one of these.
TAKEN = (PlantStatus.ACTIVE, PlantStatus.DORMANT)


def _apply_took(plant: Plant, status: PlantStatus, *, changed: bool, took_was_latest: bool) -> None:
    """Remember the day a plant took: the day it goes from Propagating to Active or Dormant.
    Propagating again forgets it, until it takes again. While taking is still its latest
    change, correcting the day under Since corrects it too."""
    if status == PlantStatus.PROPAGATING:
        plant.took_on = None
        return
    takes = changed and plant.status == PlantStatus.PROPAGATING and status in TAKEN
    corrected = not changed and plant.took_on is not None and took_was_latest
    if takes or corrected:
        plant.took_on = plant.status_since


def _other_pot(plant: Plant, data: PlantData) -> bool:
    """Whether `data` puts the plant in another pot, or another bed if it has no pot. Filling
    in what wasn't known says more about the same pot."""
    changes = [
        (plant.container_diameter_cm, data.container_diameter_cm),
        (plant.container_height_cm, data.container_height_cm),
        (plant.container_material, data.container_material or ""),
    ]
    if not plant.container_diameter_cm or plant.container_material == ContainerMaterial.IN_GROUND:
        changes.append((plant.location_id, data.location_id))
    return any(before and before != after for before, after in changes)


def _apply_plant(plant: Plant, data: PlantData) -> None:
    """Copy `data` onto `plant`, save it, and set which light sources reach it."""
    location = _location(plant.household, data.location_id)
    if _other_pot(plant, data):
        plant.pot_changed_at = timezone.now()
    plant.location = location
    plant.nickname = data.nickname.strip()
    _apply_status(plant, data)
    plant.container_diameter_cm = data.container_diameter_cm
    plant.container_height_cm = data.container_height_cm
    plant.container_material = data.container_material or ""
    plant.soil_type = data.soil_type or ""
    plant.acquired_on = data.acquired_on
    plant.notes = data.notes.strip()
    if data.sitter_note is not None:
        plant.sitter_note = data.sitter_note.strip()
    plant.taxon = _taxon(data.taxon_id)
    plant.care_profile = _care_profile(data.care_profile_key)
    plant.save()
    links = _light_links(plant, location, data.light_sources)
    plant.light_links.all().delete()
    PlantLight.objects.bulk_create(links)


# How long a new plant gets the first-weeks tips, from the day it arrived.
FIRST_WEEKS_DAYS = 28


def arrived_on(plant: Plant) -> date:
    """The day the plant arrived: when it was acquired, else the day it was added."""
    return plant.acquired_on or plant.created_at.astimezone(plant_zone(plant)).date()


def _first_weeks(plant: Plant) -> bool:
    """Whether a plant just added gets the first-weeks tips: it arrived in the last
    FIRST_WEEKS_DAYS days (not in the future), and wasn't grown from another plant."""
    if plant.status != PlantStatus.ACTIVE or plant.parent_id or plant.propagation_method:
        return False
    days = (plant_today(plant) - arrived_on(plant)).days
    return 0 <= days < FIRST_WEEKS_DAYS


def first_weeks_day(plant: Plant) -> int | None:
    """How many days ago the plant arrived (0 on the day), while its first-weeks tips are
    shown; None when they aren't, or after FIRST_WEEKS_DAYS."""
    if not plant.first_weeks_tips:
        return None
    days = (plant_today(plant) - arrived_on(plant)).days
    return days if 0 <= days < FIRST_WEEKS_DAYS else None


@transaction.atomic
def create_plant(household: Household, data: PlantData, *, new_arrival: bool = False) -> Plant:
    """Add a plant. A `new_arrival` (added from the app's form, rather than sown, grown from
    another plant or made by a script) gets the first-weeks tips if it arrived lately.

    Raises:
        PlantsError: If the location isn't the household's, or a light source isn't in the
            plant's location.
    """
    plant = Plant(household=household)
    _apply_plant(plant, data)
    if new_arrival and _first_weeks(plant):
        plant.first_weeks_tips = True
        plant.save(update_fields=["first_weeks_tips"])
    registry.call("on_plant_created", household, plant=plant)
    return plant


@transaction.atomic
def update_plant(plant: Plant, data: PlantData) -> Plant:
    """Update a plant. Moving it to another location requires choosing that location's lights.

    Raises:
        PlantsError: As for `create_plant`.
    """
    _apply_plant(plant, data)
    return plant


def set_loss_cause(plant: Plant, cause: LossCause | None) -> Plant:
    """Note what the household thinks a plant that died died of, or clear it.

    Raises:
        PlantsError: If the plant didn't die.
    """
    if plant.status != PlantStatus.DECEASED:
        raise PlantsError("not_died", "Only a plant that died can have this.")
    plant.loss_cause = cause or ""
    plant.save(update_fields=["loss_cause", "updated_at"])
    return plant


def close_first_weeks(plant: Plant) -> Plant:
    """Don't show the first-weeks tips for this plant again."""
    plant.first_weeks_tips = False
    plant.save(update_fields=["first_weeks_tips", "updated_at"])
    return plant


def reopen_first_weeks(plant: Plant) -> Plant:
    """Undo closing the first-weeks tips, for a plant that still gets them."""
    plant.first_weeks_tips = _first_weeks(plant)
    plant.save(update_fields=["first_weeks_tips", "updated_at"])
    return plant


# How many plants one propagation can add at once (a tray of cuttings, not a nursery).
MAX_PROPAGATED = 50


@dataclass(frozen=True)
class PropagationData:
    method: PropagationMethod
    count: int = 1
    # Their name; by default, the parent's with how they were grown, e.g. "Monty (cutting)".
    nickname: str = ""
    # Where they are; by default, where the parent is.
    location_id: int | None = None
    started_on: date | None = None


def _offspring_name(parent: Plant, data: PropagationData, number: int) -> str:
    """The name given, numbered when there are several; by default the parent's, with how it
    was grown: "Monty (cutting)", or "Monty (cutting 2)"."""
    given = data.nickname.strip()
    if given:
        return given if data.count == 1 else f"{given} {number}"
    method = data.method.label.lower()  # for the middle of a name
    if data.count == 1:
        return _("%(name)s (%(method)s)") % {"name": parent.nickname, "method": method}
    return _("%(name)s (%(method)s %(number)d)") % {
        "name": parent.nickname,
        "method": method,
        "number": number,
    }


@transaction.atomic
def propagate(parent: Plant, data: PropagationData) -> list[Plant]:
    """Add the plants grown from `parent`: its species and care profile, in its location
    unless another is given (with the same lights when they're in the parent's location),
    marked as propagating until they've taken. Several are numbered: "Monty (cutting 2)".

    Raises:
        PlantsError: If the location isn't the household's, or the count is out of range.
    """
    if not 1 <= data.count <= MAX_PROPAGATED:
        raise PlantsError("invalid_count", f"Add between 1 and {MAX_PROPAGATED} at once.", "count")
    household = parent.household
    location = (
        parent.location if data.location_id is None else _location(household, data.location_id)
    )
    same_spot = location is not None and location == parent.location
    parent_lights = list(parent.light_links.all()) if same_spot else []
    # Today where the new plants grow, as `plant_today` will say for them.
    today = site_today(location.site) if location else household_today(household.pk)
    plants = []
    for number in range(1, data.count + 1):
        plant = Plant.objects.create(
            household=household,
            location=location,
            nickname=_offspring_name(parent, data, number)[:100],
            taxon=parent.taxon,
            care_profile=parent.care_profile,
            status=PlantStatus.PROPAGATING,
            acquired_on=data.started_on or today,
            parent=parent,
            propagation_method=data.method,
        )
        PlantLight.objects.bulk_create(
            PlantLight(
                plant=plant, light_source_id=link.light_source_id, distance_cm=link.distance_cm
            )
            for link in parent_lights
        )
        registry.call("on_plant_created", household, plant=plant)
        plants.append(plant)
    return plants


@transaction.atomic
def move_plants(household: Household, location_id: int, plant_ids: list[int]) -> list[Plant]:
    """Move plants into a location, keeping everything else about them.

    The windows and grow lights that reached them belong to their old location, so they're
    removed: the person chooses the new location's on each plant's page. Saving each plant
    recalculates its schedules (see sunfleck.care.signals).

    Raises:
        PlantsError: If the location, or any of the plants, isn't the household's.
    """
    location = _location(household, location_id)
    plants = list(household.plants.filter(pk__in=plant_ids))
    if len(plants) != len(set(plant_ids)):
        raise PlantsError("plant_not_found", "One of these plants doesn't exist.", "plant_ids")
    moved = [plant for plant in plants if plant.location_id != location_id]
    for plant in moved:
        plant.location = location
        plant.save(update_fields=["location", "updated_at"])
        plant.light_links.all().delete()
    return moved


# --- Photos -----------------------------------------------------------------------------------


def _taken_at(plant: Plant, taken_at: datetime | None) -> datetime:
    if taken_at is None or not images.is_plausible_date(taken_at):
        return timezone.now()
    # Cameras usually record local time without a time zone: the plant's site's.
    return plant_local(plant, taken_at)


def add_photo(
    plant: Plant,
    file: IO[bytes],
    size: int,
    caption: str = "",
    taken_at: datetime | None = None,
) -> Photo:
    """Resize and store a photo of `plant`. Its first photo becomes its cover photo.

    `taken_at` is used when the file itself doesn't say when it was taken: browsers lose that
    when they shrink a photo before uploading it, so they send it separately.

    Raises:
        PlantsError: If the file is too large or isn't a usable image.
    """
    if len(caption) > MAX_CAPTION_LENGTH:
        raise PlantsError("caption_too_long", "Captions can be up to 200 characters.", "caption")
    if size > images.MAX_UPLOAD_BYTES:
        limit = images.MAX_UPLOAD_BYTES // (1024 * 1024)
        raise PlantsError("photo_too_large", f"Photos can be up to {limit} MB.", "file")
    try:
        processed = images.process_photo(file)
    except images.ImageError as exc:
        raise PlantsError(exc.code, str(exc), "file") from exc

    photo = Photo(
        plant=plant,
        width=processed.width,
        height=processed.height,
        taken_at=_taken_at(plant, processed.taken_at or taken_at),
        caption=caption.strip(),
    )
    name = uuid.uuid4().hex
    photo.image.save(f"{name}.webp", ContentFile(processed.image), save=False)
    photo.thumbnail.save(f"{name}-thumbnail.webp", ContentFile(processed.thumbnail), save=False)
    try:
        with transaction.atomic():
            photo.save()
            if plant.cover_photo_id is None:
                plant.cover_photo = photo
                plant.save(update_fields=["cover_photo", "updated_at"])
    except Exception:
        # Don't leave files behind that no photo refers to.
        for file_field in (photo.image, photo.thumbnail):
            if file_field.name:
                file_field.storage.delete(file_field.name)
        raise
    return photo


def crop_photo(photo: Photo, crop: images.Crop | None) -> Photo:
    """Choose the part of the photo its thumbnail and the plant's cover show (None: all of it).
    The photo itself is kept whole, so the crop can be changed again.

    Raises:
        PlantsError: `invalid_crop` if the crop isn't inside the photo or is too small.
    """
    try:
        with photo.image.open("rb") as file:
            data = images.thumbnail(file, crop)
    except images.ImageError as exc:
        raise PlantsError(exc.code, str(exc), "crop") from exc
    old = photo.thumbnail.name
    # A new name, so browsers that keep thumbnails for good fetch the new one.
    photo.thumbnail.save(f"{uuid.uuid4().hex}-thumbnail.webp", ContentFile(data), save=False)
    photo.crop_x, photo.crop_y = (crop.x, crop.y) if crop else (None, None)
    photo.crop_width, photo.crop_height = (crop.width, crop.height) if crop else (None, None)
    photo.save(update_fields=["thumbnail", "crop_x", "crop_y", "crop_width", "crop_height"])
    if old:
        photo.thumbnail.storage.delete(old)
    return photo


def update_photo(photo: Photo, caption: str) -> Photo:
    photo.caption = caption.strip()
    photo.save(update_fields=["caption"])
    return photo


@transaction.atomic
def delete_photo(photo: Photo) -> None:
    """Delete a photo. If it was the cover photo, the newest remaining photo takes its place."""
    plant = photo.plant
    if plant.cover_photo_id == photo.pk:
        plant.cover_photo = plant.photos.exclude(pk=photo.pk).first()
        plant.save(update_fields=["cover_photo", "updated_at"])
    photo.delete()


def set_cover_photo(plant: Plant, photo_id: int) -> Plant:
    """Show one of the plant's photos on its card.

    Raises:
        PlantsError: If the photo isn't one of the plant's.
    """
    photo = plant.photos.filter(pk=photo_id).first()
    if photo is None:
        raise PlantsError("photo_not_found", "This photo doesn't exist.", "photo_id")
    plant.cover_photo = photo
    plant.save(update_fields=["cover_photo", "updated_at"])
    return plant


# --- Flowering -------------------------------------------------------------------------------

# How long a plant can be in flower before its page asks whether it still is.
ASK_STILL_IN_FLOWER_AFTER = timedelta(weeks=12)


@dataclass(frozen=True)
class FloweringData:
    started_on: date
    # Empty while it's still in flower.
    ended_on: date | None = None
    notes: str = ""


def _check_flowering(plant: Plant, data: FloweringData, flowering: Flowering | None) -> None:
    today = plant_today(plant)
    if data.started_on > today:
        raise PlantsError("flowering_in_future", "This day hasn't come yet.", "started_on")
    if data.ended_on is not None and data.ended_on > today:
        raise PlantsError("flowering_in_future", "This day hasn't come yet.", "ended_on")
    if data.ended_on is not None and data.ended_on < data.started_on:
        raise PlantsError(
            "flowering_ends_before_it_starts",
            "It can't finish flowering before it started.",
            "ended_on",
        )
    others = plant.flowerings.all()
    if flowering is not None:
        others = others.exclude(pk=flowering.pk)
    if data.ended_on is None and others.filter(ended_on__isnull=True).exists():
        raise PlantsError("already_in_flower", "It's already in flower.", "started_on")
    # Two periods can't overlap: one that's still open goes on to today.
    ends = data.ended_on or date.max
    if (
        others.filter(started_on__lte=ends)
        .filter(Q(ended_on__isnull=True) | Q(ended_on__gte=data.started_on))
        .exists()
    ):
        raise PlantsError(
            "flowering_overlaps",
            "It was already in flower then. Change that time instead.",
            "started_on",
        )


def start_flowering(plant: Plant, data: FloweringData, user: User | None) -> Flowering:
    """Record that the plant is in flower, or was (with an end).

    Raises:
        PlantsError: If the plant isn't looked after any more, a day is in the future, it ends
            before it starts, or it overlaps another time it was in flower (only one can be open).
    """
    if plant.status not in CARED_FOR:
        raise PlantsError("plant_not_cared_for", "Only a plant still looked after can flower.")
    _check_flowering(plant, data, None)
    return Flowering.objects.create(
        plant=plant,
        started_on=data.started_on,
        ended_on=data.ended_on,
        notes=data.notes.strip(),
        logged_by=user,
    )


def update_flowering(flowering: Flowering, data: FloweringData) -> Flowering:
    """Change when the plant was in flower, or say it's finished.

    Raises:
        PlantsError: As for `start_flowering`.
    """
    _check_flowering(flowering.plant, data, flowering)
    flowering.started_on = data.started_on
    flowering.ended_on = data.ended_on
    flowering.notes = data.notes.strip()
    flowering.save()
    return flowering


def still_in_flower(flowering: Flowering) -> Flowering:
    """It's still in flower: ask again only 12 weeks from today.

    Raises:
        PlantsError: If it has already finished flowering.
    """
    if flowering.ended_on is not None:
        raise PlantsError("flowering_finished", "It has already finished flowering.")
    flowering.confirmed_on = plant_today(flowering.plant)
    flowering.save(update_fields=["confirmed_on"])
    return flowering


def asks_if_still_in_flower(flowering: Flowering, today: date) -> bool:
    """Whether the plant's page asks if it's still in flower: 12 weeks after it started, or
    after someone last said it was. Never closed for them (decision 4)."""
    if flowering.ended_on is not None:
        return False
    since = max(flowering.started_on, flowering.confirmed_on or flowering.started_on)
    return today - since >= ASK_STILL_IN_FLOWER_AFTER


# --- The wishlist -----------------------------------------------------------------------------


@dataclass(frozen=True)
class WishData:
    name: str
    taxon_id: int | None = None
    link: str = ""
    notes: str = ""


def save_wish(household: Household, wish: Wish | None, data: WishData) -> Wish:
    """Add a plant to the wishlist, or change one on it.

    Raises:
        PlantsError: If the species isn't in the list.
    """
    wish = wish or Wish(household=household)
    wish.name = data.name.strip()
    wish.taxon = _taxon(data.taxon_id)
    wish.link = data.link.strip()
    wish.notes = data.notes.strip()
    wish.save()
    return wish
