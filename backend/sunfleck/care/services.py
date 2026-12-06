"""Business rules for care types, fertilizers and the care log.

API endpoints call these functions; they never change care data directly.
"""

from dataclasses import dataclass, replace
from datetime import UTC, date, datetime, timedelta
from uuid import UUID, uuid5

from django.db import IntegrityError, transaction
from django.db.models import Q, QuerySet
from django.utils import timezone

from sunfleck.accounts.models import Household, User
from sunfleck.care.models import (
    CareEvent,
    CareType,
    DoseUnit,
    Feedback,
    Fertilizer,
    FertilizerForm,
    Strength,
)
from sunfleck.care.selectors import last_fertilizing
from sunfleck.core.errors import ServiceError
from sunfleck.places.time import site_today
from sunfleck.plants.models import Plant
from sunfleck.plants.time import plant_local
from sunfleck.plugins.registry import registry
from sunfleck.sensors.services import keep_soil_reading

# Phones' and servers' clocks differ a little; allow for it before calling a time "future".
CLOCK_TOLERANCE = timedelta(minutes=5)
# Care from before this year is a typing mistake, not a plant's history.
EARLIEST_CARE_YEAR = 2000


class CareError(ServiceError):
    """A care rule was broken. `code` is stable and shown to API clients; `field` names the
    form field at fault, if any."""


def care_types_for(household: Household) -> QuerySet[CareType]:
    """The built-in care types, then the household's own."""
    return CareType.objects.filter(Q(household__isnull=True) | Q(household=household))


# --- Care types -------------------------------------------------------------------------------


@dataclass(frozen=True)
class CareTypeData:
    name: str
    icon: str = "sparkles"
    counts_as_watering: bool = False


def _apply_care_type(care_type: CareType, household: Household, data: CareTypeData) -> None:
    name = data.name.strip()
    taken = care_types_for(household).filter(name__iexact=name)
    if care_type.pk:
        taken = taken.exclude(pk=care_type.pk)
    if taken.exists():
        raise CareError("care_type_exists", "There's already a care type with this name.", "name")
    care_type.name = name
    care_type.icon = data.icon
    care_type.counts_as_watering = data.counts_as_watering
    try:
        # In a savepoint: a second request that got past the check above at the same moment
        # gets the same error, not a crash.
        with transaction.atomic():
            care_type.save()
    except IntegrityError as exc:
        raise CareError(
            "care_type_exists", "There's already a care type with this name.", "name"
        ) from exc


def create_care_type(household: Household, data: CareTypeData) -> CareType:
    """Add a household's own care type, e.g. "Bottom water" or "Harvest".

    Raises:
        CareError: If one with the same name exists, built-in or not.
    """
    care_type = CareType(household=household)
    _apply_care_type(care_type, household, data)
    return care_type


def update_care_type(care_type: CareType, data: CareTypeData) -> CareType:
    """Rename a household's own care type or change its icon.

    Raises:
        CareError: If it's built-in, or the new name is taken.
    """
    household = _require_custom(care_type)
    _apply_care_type(care_type, household, data)
    return care_type


def delete_care_type(care_type: CareType) -> None:
    """Delete a household's own care type that hasn't been used.

    Raises:
        CareError: If it's built-in, or care of this type has been logged.
    """
    _require_custom(care_type)
    if care_type.events.exists():
        raise CareError(
            "care_type_in_use", "Care of this type has been logged, so it can't be deleted."
        )
    care_type.delete()


def _require_custom(care_type: CareType) -> Household:
    """Return the household that owns a custom care type; built-in ones can't be changed."""
    if care_type.household is None:
        raise CareError("builtin_care_type", "Built-in care types can't be changed.")
    return care_type.household


# --- Fertilizers -------------------------------------------------------------------------------


@dataclass(frozen=True)
class FertilizerData:
    name: str
    form: FertilizerForm = FertilizerForm.LIQUID
    nitrogen: float | None = None
    phosphorus: float | None = None
    potassium: float | None = None
    dose_amount: float | None = None
    dose_unit: DoseUnit | None = None
    dose_water_litres: float | None = None
    lasts_weeks: int | None = None
    notes: str = ""
    # How much the bottle holds, in the dose's unit. None keeps it as it is (so an app that
    # doesn't know the field doesn't clear it); 0 removes it.
    bottle_amount: float | None = None


def check_fertilizer(data: FertilizerData) -> None:
    """Check that what's given fits together, as the importer also does.

    Raises:
        CareError: If it doesn't.
    """
    npk = (data.nitrogen, data.phosphorus, data.potassium)
    if any(value is None for value in npk) and any(value is not None for value in npk):
        raise CareError("npk_incomplete", "Give all three of N, P and K, or none.", "nitrogen")
    if sum(value or 0 for value in npk) > 100:
        raise CareError("npk_too_high", "N, P and K add up to more than 100%.", "nitrogen")
    dose = (data.dose_amount, data.dose_unit, data.dose_water_litres)
    if any(value is not None for value in dose):
        if data.form != FertilizerForm.LIQUID:
            raise CareError(
                "dose_not_liquid", "Only a liquid or soluble fertilizer has a dose.", "dose_amount"
            )
        if any(value is None for value in dose):
            raise CareError(
                "dose_incomplete", "Give the amount, its unit, and how much water.", "dose_amount"
            )
    if data.bottle_amount and (data.form != FertilizerForm.LIQUID or data.dose_unit is None):
        raise CareError(
            "bottle_needs_dose",
            "A bottle size is for a liquid or soluble fertilizer with its dose.",
            "bottle_amount",
        )
    if data.lasts_weeks is not None and data.form != FertilizerForm.SLOW_RELEASE:
        raise CareError(
            "lasts_not_slow_release",
            "Only a slow-release fertilizer lasts for some weeks.",
            "lasts_weeks",
        )


def _apply_fertilizer(fertilizer: Fertilizer, household: Household, data: FertilizerData) -> None:
    check_fertilizer(data)
    name = data.name.strip()
    taken = household.fertilizers.filter(name__iexact=name)
    if fertilizer.pk:
        taken = taken.exclude(pk=fertilizer.pk)
    if taken.exists():
        raise CareError("fertilizer_exists", "There's already a fertilizer with this name.", "name")
    fertilizer.name = name
    fertilizer.form = data.form
    fertilizer.nitrogen = data.nitrogen
    fertilizer.phosphorus = data.phosphorus
    fertilizer.potassium = data.potassium
    fertilizer.dose_amount = data.dose_amount
    fertilizer.dose_unit = data.dose_unit or ""
    fertilizer.dose_water_litres = data.dose_water_litres
    fertilizer.lasts_weeks = data.lasts_weeks
    fertilizer.notes = data.notes.strip()
    _apply_bottle(fertilizer, household, data)
    try:
        # In a savepoint, as for care types: a second request at the same moment gets the
        # same error, not a crash.
        with transaction.atomic():
            fertilizer.save()
    except IntegrityError as exc:
        raise CareError(
            "fertilizer_exists", "There's already a fertilizer with this name.", "name"
        ) from exc


def _apply_bottle(fertilizer: Fertilizer, household: Household, data: FertilizerData) -> None:
    """The bottle: kept when not given, removed with 0 or when there's no dose to measure it
    in, and opened today when it's first given."""
    if not fertilizer.dose_unit or data.bottle_amount == 0:
        fertilizer.bottle_amount = None
        fertilizer.bottle_opened_on = None
    elif data.bottle_amount is not None:
        fertilizer.bottle_amount = data.bottle_amount
        if fertilizer.bottle_opened_on is None:
            fertilizer.bottle_opened_on = household_today(household)


def household_today(household: Household) -> date:
    """Today at the household's first place (the server's time zone without one)."""
    return site_today(household.sites.order_by("pk").first())


def new_bottle(fertilizer: Fertilizer) -> Fertilizer:
    """A new bottle of the same size was opened today.

    Raises:
        CareError: If the fertilizer has no bottle size.
    """
    if fertilizer.bottle_amount is None:
        raise CareError("no_bottle", "Give the bottle's size first.", "bottle_amount")
    fertilizer.bottle_opened_on = household_today(fertilizer.household)
    fertilizer.save(update_fields=["bottle_opened_on", "updated_at"])
    return fertilizer


def create_fertilizer(household: Household, data: FertilizerData) -> Fertilizer:
    """Add a fertilizer to the household's.

    Raises:
        CareError: If one has this name already, or what's given doesn't fit its form.
    """
    fertilizer = Fertilizer(household=household)
    _apply_fertilizer(fertilizer, household, data)
    return fertilizer


def update_fertilizer(fertilizer: Fertilizer, data: FertilizerData) -> Fertilizer:
    """Change a fertilizer.

    Raises:
        CareError: If another has this name, or what's given doesn't fit its form.
    """
    _apply_fertilizer(fertilizer, fertilizer.household, data)
    return fertilizer


# --- The care log -----------------------------------------------------------------------------


@dataclass(frozen=True)
class Pot:
    """The pot a plant was repotted into, which replaces what's known of its old one."""

    diameter_cm: int | None = None
    height_cm: int | None = None
    material: str = ""
    soil_type: str = ""


@dataclass(frozen=True)
class CareEventData:
    care_type_id: int
    performed_at: datetime | None = None
    notes: str = ""
    feedback: Feedback | None = None
    amount_ml: int | None = None
    skipped: bool = False
    estimated: bool = False
    # Fertilizing only: which fertilizer, and how strong.
    fertilizer_id: int | None = None
    strength: Strength | None = None
    # Neither was given (e.g. care logged in one tap): new care uses what was used last time
    # for this plant, and corrected care keeps what it had.
    fertilizer_not_given: bool = False
    # Logged by a plant sitter through their link: their name (see sunfleck.sitters).
    sitter_name: str = ""
    # New repotting only (since 2.3): the new pot, saved on the plant with the care.
    pot: Pot | None = None
    # New care from the app only (since 2.8): the id it made for it (see CareEvent.client_id).
    client_id: UUID | None = None


def _fertilizer_for(
    event: CareEvent, household: Household, care_type: CareType, data: CareEventData
) -> tuple[Fertilizer | None, str]:
    """The fertilizer and strength to record with the event."""
    fertilizing = care_type.is_builtin and care_type.key == "fertilize" and not data.skipped
    if data.fertilizer_not_given:
        if not fertilizing:
            return None, ""
        if event.pk and event.care_type_id == care_type.pk:
            return event.fertilizer, event.strength
        last = last_fertilizing(event.plant)
        if last is None:
            return None, ""
        mixed = last.fertilizer is None or last.fertilizer.form == FertilizerForm.LIQUID
        return last.fertilizer, last.strength if mixed else ""
    fertilizer = None
    if data.fertilizer_id is not None:
        fertilizer = household.fertilizers.filter(pk=data.fertilizer_id).first()
        if fertilizer is None:
            raise CareError(
                "fertilizer_not_found", "This fertilizer doesn't exist.", "fertilizer_id"
            )
    if (fertilizer or data.strength) and not fertilizing:
        field = "fertilizer_id" if fertilizer else "strength"
        if data.skipped:
            raise CareError("fertilizer_when_skipped", "Skipped care has no fertilizer.", field)
        raise CareError(
            "fertilizer_only_for_fertilizing", "A fertilizer is only for fertilizing.", field
        )
    if data.strength and fertilizer and fertilizer.form != FertilizerForm.LIQUID:
        raise CareError(
            "strength_only_for_liquid",
            "Only a liquid or soluble fertilizer is mixed at a strength.",
            "strength",
        )
    return fertilizer, data.strength or ""


def _check_amount(care_type: CareType, fertilizer: Fertilizer | None, data: CareEventData) -> None:
    """An amount of water is for watering, or for fertilizing with a fertilizer mixed in
    water (liquid or soluble, or one that isn't named): how much was mixed."""
    if data.skipped:
        raise CareError("amount_when_skipped", "Skipped care has no amount of water.", "amount_ml")
    if care_type.counts_as_watering:
        return
    fertilizing = care_type.is_builtin and care_type.key == "fertilize"
    if not fertilizing:
        raise CareError(
            "amount_only_for_watering",
            "An amount of water is only for watering or fertilizing.",
            "amount_ml",
        )
    if fertilizer is not None and fertilizer.form != FertilizerForm.LIQUID:
        raise CareError(
            "amount_only_for_liquid",
            "Only a liquid or soluble fertilizer is mixed in water.",
            "amount_ml",
        )


def _apply_event(event: CareEvent, household: Household, data: CareEventData) -> None:
    care_type = care_types_for(household).filter(pk=data.care_type_id).first()
    if care_type is None:
        raise CareError("care_type_not_found", "This care type doesn't exist.", "care_type_id")
    if data.performed_at and data.performed_at.year < EARLIEST_CARE_YEAR:
        # Checked before converting time zones, which fails in the year 1.
        raise CareError(
            "care_too_long_ago",
            f"Care can't be logged before {EARLIEST_CARE_YEAR}.",
            "performed_at",
        )
    performed_at = (
        plant_local(event.plant, data.performed_at) if data.performed_at else timezone.now()
    )
    if performed_at > timezone.now() + CLOCK_TOLERANCE:
        raise CareError("care_in_future", "Care can't be logged in the future.", "performed_at")
    if data.feedback and not care_type.counts_as_watering:
        raise CareError(
            "feedback_only_for_watering", "Soil feedback is only for watering.", "feedback"
        )
    event.fertilizer, event.strength = _fertilizer_for(event, household, care_type, data)
    if data.amount_ml is not None:
        _check_amount(care_type, event.fertilizer, data)
    event.care_type = care_type
    event.performed_at = performed_at.astimezone(UTC)
    event.notes = data.notes.strip()
    event.feedback = data.feedback or ""
    event.amount_ml = data.amount_ml
    event.skipped = data.skipped
    event.estimated = data.estimated
    event.save()


def _logged_as(plant: Plant, client_id: UUID) -> CareEvent | None:
    """The plant's care that the app logged with this id, if it was logged already."""
    return (
        plant.care_events.filter(client_id=client_id)
        .select_related("care_type", "performed_by", "fertilizer")
        .first()
    )


def log_care(plant: Plant, data: CareEventData, user: User | None) -> CareEvent:
    """Record care given to a plant, by default just now. With a "How was the soil?" answer,
    the plant's soil moisture reading from the hour before is kept with it. With a new pot
    (repotting only), the plant's pot is changed too, which updates its predictions.

    With an id made by the app (`client_id`), care already logged with it for this plant is
    returned as it is instead, so sending the same care again never logs it twice.

    Raises:
        CareError: If the care type isn't one of the household's, the time is in the future,
            soil feedback is given for anything but watering, an amount of water for anything
            but watering or fertilizing with a liquid or soluble fertilizer, a
            fertilizer or strength for anything but fertilizing, a strength for a fertilizer
            that isn't mixed, a pot for anything but repotting, or any of these for skipped
            care.
    """
    if data.client_id is not None and (logged := _logged_as(plant, data.client_id)):
        return logged
    event = CareEvent(
        plant=plant, performed_by=user, sitter_name=data.sitter_name, client_id=data.client_id
    )
    try:
        with transaction.atomic():
            _apply_event(event, plant.household, data)
            if data.pot is not None:
                _repot(event, data.pot)
    except IntegrityError:
        # The same care, sent twice at the same moment: the other request logged it.
        if data.client_id is not None and (logged := _logged_as(plant, data.client_id)):
            return logged
        raise
    if event.feedback:
        keep_soil_reading(event)
    registry.call("on_care_event_logged", plant.household, event=event)
    return event


@transaction.atomic
def log_care_for_plants(
    household: Household, plant_ids: list[int], data: CareEventData, user: User | None
) -> list[CareEvent]:
    """Record the same care for several plants at once (e.g. watering a whole room), all or
    none. With an id made by the app (`client_id`), each plant's care is kept with an id made
    from it and the plant's, so sending the same care again returns what was logged.

    Raises:
        CareError: If a plant isn't the household's, or as for `log_care`.
    """
    plants = Plant.objects.filter(household=household, pk__in=plant_ids).select_related(
        "location__site"
    )
    by_id = {plant.pk: plant for plant in plants}
    if set(plant_ids) - set(by_id):
        raise CareError("plant_not_found", "Some of these plants don't exist.", "plant_ids")
    return [
        log_care(by_id[plant_id], _for_plant(data, plant_id), user)
        for plant_id in dict.fromkeys(plant_ids)
    ]


def _for_plant(data: CareEventData, plant_id: int) -> CareEventData:
    """The care for one plant of several: its own id, made from the one the app sent."""
    if data.client_id is None:
        return data
    return replace(data, client_id=uuid5(data.client_id, str(plant_id)))


def _repot(event: CareEvent, pot: Pot) -> None:
    """Give the plant its new pot, for repotting that was done (not skipped)."""
    care_type = event.care_type
    if not (care_type.is_builtin and care_type.key == "repot"):
        raise CareError("pot_only_for_repotting", "A new pot is only for repotting.", "pot")
    if event.skipped:
        raise CareError("pot_when_skipped", "Skipped repotting has no new pot.", "pot")
    plant = event.plant
    plant.container_diameter_cm = pot.diameter_cm
    plant.container_height_cm = pot.height_cm
    plant.container_material = pot.material
    plant.soil_type = pot.soil_type
    # Saving the plant marks its schedules out of date (care/signals.py).
    plant.save(
        update_fields=[
            "container_diameter_cm",
            "container_height_cm",
            "container_material",
            "soil_type",
            "updated_at",
        ]
    )


def update_care_event(event: CareEvent, data: CareEventData) -> CareEvent:
    """Correct a logged event (type, time, notes, feedback, amount, fertilizer, skipped).
    A repot's pot isn't corrected here, but on the plant, and the app's id (`client_id`) is
    kept as it was.

    Raises:
        CareError: As for `log_care`, or for a new pot.
    """
    if data.pot is not None:
        raise CareError(
            "pot_only_when_logging", "Change the plant's pot on the plant instead.", "pot"
        )
    _apply_event(event, event.plant.household, data)
    keep_soil_reading(event)
    return event


def log_last_care(
    plant: Plant,
    user: User | None,
    watered_days_ago: int | None,
    fertilized_days_ago: int | None,
) -> list[CareEvent]:
    """When a plant is added: record roughly when it was last watered and fertilized, as the
    person remembers it, so its first due dates (and care bars) start from there. None: not
    known, so nothing is recorded."""
    events = []
    for key, days_ago in (("water", watered_days_ago), ("fertilize", fertilized_days_ago)):
        if days_ago is None:
            continue
        care_type = care_types_for(plant.household).get(household=None, key=key)
        when = timezone.now() - timedelta(days=days_ago)
        events.append(
            log_care(plant, CareEventData(care_type.pk, performed_at=when, estimated=True), user)
        )
    return events
