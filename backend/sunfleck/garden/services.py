"""Seeds the household has, and harvests."""

from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal

from django.db import transaction

from sunfleck.accounts.models import Household, User
from sunfleck.core.errors import ServiceError
from sunfleck.garden.models import GRAMS_PER_UNIT, Harvest, HarvestUnit, SeedPacket, Sowing
from sunfleck.places.models import Location, LocationKind
from sunfleck.plants import services as plants
from sunfleck.plants.models import Plant, PropagationMethod
from sunfleck.taxonomy.models import Taxon


class GardenError(ServiceError):
    """A change was refused. `field` names the field at fault, if any."""


@dataclass(frozen=True)
class SeedData:
    name: str
    taxon_id: int | None = None
    variety: str = ""
    quantity: str = ""
    sow_by: int | None = None
    notes: str = ""


def _apply(packet: SeedPacket, data: SeedData) -> None:
    taxon = None
    if data.taxon_id is not None:
        taxon = Taxon.objects.filter(pk=data.taxon_id).first()
        if taxon is None:
            raise GardenError("species_not_found", "This species isn't in the list.", "taxon_id")
    packet.taxon = taxon
    packet.name = data.name.strip()
    packet.variety = data.variety.strip()
    packet.quantity = data.quantity.strip()
    packet.sow_by = data.sow_by
    packet.notes = data.notes.strip()


def create_seed(household: Household, data: SeedData) -> SeedPacket:
    """Add seeds.

    Raises:
        GardenError: If the species isn't in the list.
    """
    packet = SeedPacket(household=household)
    _apply(packet, data)
    packet.save()
    return packet


# How long ago seeds can have been sown, when added by hand: the sowing calendar's year.
SOWN_WITHIN = timedelta(days=365)


@dataclass(frozen=True)
class SowingData:
    sown_on: date
    indoors: bool


def _check_sown_on(sown_on: date, today: date) -> None:
    if sown_on > today:
        raise GardenError("sown_in_future", "That day hasn't come yet.", "sown_on")
    if sown_on < today - SOWN_WITHIN:
        raise GardenError("sown_too_long_ago", "That's more than a year ago.", "sown_on")


def _sown_indoors(packet: SeedPacket, plant: Plant) -> bool:
    """Where seeds were sown, when it isn't said: in the seedlings' location, or else as their
    crop is usually sown first."""
    if plant.location is not None:
        return plant.location.kind == LocationKind.INDOOR
    crop = packet.taxon.crop if packet.taxon else {}
    steps = crop.get("steps", [])
    return bool(steps) and steps[0]["action"] == "sow_indoors"


@transaction.atomic
def sown(
    packet: SeedPacket,
    location_id: int | None,
    today: date,
    sown_on: date | None = None,
    indoors: bool | None = None,
) -> Plant:
    """The seeds were sown (today, unless said): add the seedlings as a plant of their
    species, grown from seed, with its sowing.

    Raises:
        PlantsError: If the location isn't the household's.
        GardenError: If the day is in the future, or more than a year ago.
    """
    sown_on = sown_on or today
    _check_sown_on(sown_on, today)
    plant = plants.create_plant(
        packet.household,
        plants.PlantData(
            nickname=packet.display_name[:100],
            location_id=location_id,
            taxon_id=packet.taxon_id,
            acquired_on=sown_on,
        ),
    )
    plant.propagation_method = PropagationMethod.SEED
    plant.save(update_fields=["propagation_method"])
    Sowing.objects.create(
        plant=plant,
        seed=packet,
        sown_on=sown_on,
        indoors=_sown_indoors(packet, plant) if indoors is None else indoors,
    )
    return plant


def set_sowing(plant: Plant, data: SowingData, today: date) -> Sowing:
    """Say when and where a plant was sown, for one grown from seed before Sunfleck knew.

    Raises:
        GardenError: If the day is in the future, or more than a year ago, or after a step
            already logged (coming up, hardening off, planting out).
    """
    _check_sown_on(data.sown_on, today)
    sowing = Sowing.objects.filter(plant=plant).first() or Sowing(plant=plant)
    later = (sowing.came_up_on, sowing.hardening_from, sowing.planted_out_on)
    if any(day is not None and day < data.sown_on for day in later):
        raise GardenError(
            "sown_after_next_step", "It came up or went out before that day.", "sown_on"
        )
    sowing.sown_on = data.sown_on
    sowing.indoors = data.indoors
    sowing.save()
    if not plant.propagation_method:
        plant.propagation_method = PropagationMethod.SEED
        plant.save(update_fields=["propagation_method"])
    return sowing


def update_seed(packet: SeedPacket, data: SeedData) -> SeedPacket:
    """Change seeds.

    Raises:
        GardenError: If the species isn't in the list.
    """
    _apply(packet, data)
    packet.save()
    return packet


# --- Harvests ---------------------------------------------------------------------------------


@dataclass(frozen=True)
class HarvestData:
    harvested_on: date
    amount: Decimal | None = None
    unit: HarvestUnit | None = None
    notes: str = ""


@dataclass(frozen=True)
class HarvestTotals:
    """What a plant gave in a year: the weighed harvests in grams, and the counted ones."""

    year: int
    grams: float | None
    pieces: Decimal | None
    bunches: Decimal | None


def log_harvest(plant: Plant, data: HarvestData, user: User | None) -> Harvest:
    """Log a harvest of the plant.

    Raises:
        GardenError: If it has an amount without a unit.
    """
    if data.amount is not None and not data.unit:
        raise GardenError("unit_required", "Say what the amount is in.", "unit")
    return Harvest.objects.create(
        plant=plant,
        harvested_on=data.harvested_on,
        amount=data.amount,
        unit=(data.unit or "") if data.amount is not None else "",
        notes=data.notes.strip(),
        logged_by=user,
    )


def harvest_totals(plant: Plant, year: int) -> HarvestTotals:
    grams = 0.0
    pieces = bunches = Decimal(0)
    weighed = counted = bunched = False
    for harvest in plant.harvests.filter(harvested_on__year=year, amount__isnull=False):
        amount = harvest.amount or Decimal(0)
        if harvest.unit in GRAMS_PER_UNIT:
            grams += float(amount) * GRAMS_PER_UNIT[harvest.unit]
            weighed = True
        elif harvest.unit == HarvestUnit.PIECES:
            pieces += amount
            counted = True
        elif harvest.unit == HarvestUnit.BUNCHES:
            bunches += amount
            bunched = True
    return HarvestTotals(
        year=year,
        grams=round(grams, 1) if weighed else None,
        pieces=pieces if counted else None,
        bunches=bunches if bunched else None,
    )


def set_came_up(plant: Plant, came_up_on: date | None, today: date) -> Sowing:
    """Say the seedlings came up on that day, or (None) that they haven't yet.

    Raises:
        GardenError: If the plant has no sowing, or the day is before it was sown, in the
            future, or after it went out (hardening off or planted out).
    """
    sowing = Sowing.objects.filter(plant=plant).first()
    if sowing is None:
        raise GardenError("sowing_not_found", "It isn't known to be grown from seed.")
    if came_up_on is not None:
        if came_up_on > today:
            raise GardenError("came_up_in_future", "That day hasn't come yet.", "came_up_on")
        if came_up_on < sowing.sown_on:
            raise GardenError("came_up_before_sowing", "That's before it was sown.", "came_up_on")
        later = (sowing.hardening_from, sowing.planted_out_on)
        if any(day is not None and day < came_up_on for day in later):
            raise GardenError(
                "came_up_after_next_step", "It went out before that day.", "came_up_on"
            )
    sowing.came_up_on = came_up_on
    sowing.save(update_fields=["came_up_on", "updated_at"])
    return sowing


def set_hardening_from(plant: Plant, hardening_from: date | None, today: date) -> Sowing:
    """Hardening off started on that day, or (None) hasn't yet.

    Raises:
        GardenError: If the plant has no sowing, was sown outdoors, or the day is in the
            future, before it was sown or came up, or after it was planted out.
    """
    sowing = Sowing.objects.filter(plant=plant).first()
    if sowing is None:
        raise GardenError("sowing_not_found", "It isn't known to be grown from seed.")
    if not sowing.indoors:
        raise GardenError("sown_outdoors", "It was sown outdoors: there's nothing to harden off.")
    if hardening_from is not None:
        if hardening_from > today:
            raise GardenError("hardening_in_future", "That day hasn't come yet.", "hardening_from")
        earlier = (sowing.sown_on, sowing.came_up_on)
        if any(day is not None and hardening_from < day for day in earlier):
            raise GardenError(
                "hardening_too_early", "That's before it was sown or came up.", "hardening_from"
            )
        if sowing.planted_out_on and hardening_from > sowing.planted_out_on:
            raise GardenError(
                "hardening_after_planting_out", "It was planted out before that.", "hardening_from"
            )
    sowing.hardening_from = hardening_from
    sowing.save(update_fields=["hardening_from", "updated_at"])
    return sowing


@transaction.atomic
def set_planted_out(
    plant: Plant, planted_out_on: date | None, location_id: int | None, today: date
) -> Sowing:
    """It was planted out on that day, and moved to an outdoor location if one is given; or
    (None) it hasn't been yet.

    Raises:
        GardenError: If the plant has no sowing, was sown outdoors, or the day is in the future
            or before an earlier step; or the location is indoors.
        PlantsError: If the location isn't the household's.
    """
    sowing = Sowing.objects.filter(plant=plant).first()
    if sowing is None:
        raise GardenError("sowing_not_found", "It isn't known to be grown from seed.")
    if not sowing.indoors:
        raise GardenError("sown_outdoors", "It was sown outdoors: it's already out.")
    if planted_out_on is not None:
        if planted_out_on > today:
            raise GardenError(
                "planted_out_in_future", "That day hasn't come yet.", "planted_out_on"
            )
        earlier = (sowing.sown_on, sowing.came_up_on, sowing.hardening_from)
        if any(day is not None and planted_out_on < day for day in earlier):
            raise GardenError(
                "planted_out_too_early",
                "That's before it was sown, came up or started hardening off.",
                "planted_out_on",
            )
    if location_id is not None and planted_out_on is not None:
        location = Location.objects.filter(pk=location_id, site__household=plant.household).first()
        if location is not None and location.kind != LocationKind.OUTDOOR:
            raise GardenError("location_indoors", "Choose a place outdoors.", "location_id")
        # Refuses another household's location.
        plants.move_plants(plant.household, location_id, [plant.pk])
    sowing.planted_out_on = planted_out_on
    sowing.save(update_fields=["planted_out_on", "updated_at"])
    return sowing
