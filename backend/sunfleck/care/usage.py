"""What you use: water given and fertilizer used, month by month (see the Sunflower plan,
decision 5).

Amounts logged are "measured". Waterings without one use the amount the plant's watering
schedule suggests now, and fertilizer mixed in water without one is worked out from that
amount and the label's dose: those are "estimated", and always shown as about. Slow-release
and other fertilizers, which aren't mixed, are counted in feeds.
"""

from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from typing import Any

from django.db.models import Q

from sunfleck.accounts.models import Household
from sunfleck.care.models import (
    STRENGTH_FRACTION,
    CareEvent,
    CareSchedule,
    Fertilizer,
    FertilizerForm,
    Strength,
)
from sunfleck.places.time import zone_named
from sunfleck.plants.models import Plant


@dataclass
class WaterMonth:
    month: date
    measured_ml: int = 0
    estimated_ml: int = 0
    # Waterings with no amount logged and none suggested (no pot size, say).
    without_amount: int = 0


@dataclass
class FertilizerMonth:
    month: date
    # In the fertilizer's dose unit (ml or g); 0 for one that isn't mixed.
    measured: float = 0.0
    estimated: float = 0.0
    feeds: int = 0


@dataclass
class FertilizerUse:
    fertilizer_id: int
    name: str
    unit: str  # its dose unit, ml or g; "" if it isn't mixed, or its dose isn't known
    months: list[FertilizerMonth] = field(default_factory=list)


@dataclass(frozen=True)
class Usage:
    water: list[WaterMonth]
    fertilizers: list[FertilizerUse]  # those used in the year, by name


def suggested_litres(factors: list[dict[str, Any]]) -> float | None:
    """The water a watering schedule suggests giving each time, in litres, if it says: for a
    pot, or for a bed whose area is known."""
    for factor in factors:
        if factor.get("code") != "water_amount":
            continue
        details = factor.get("details") or {}
        if "litres" in details:
            return float(details["litres"])
        if "depth_mm" in details and details.get("bed_area_m2"):
            # A millimetre of water over a square metre is a litre.
            return float(details["depth_mm"]) * float(details["bed_area_m2"])
    return None


def household_usage(household: Household, months: list[date], today: date) -> Usage:
    """The household's water and fertilizer, in each of `months` (first days) up to `today`."""
    return _usage(household, Q(plant__household=household), months, today)


def plant_usage(plant: Plant, months: list[date], today: date) -> Usage:
    """One plant's water and fertilizer, in each of `months` up to `today`."""
    return _usage(plant.household, Q(plant=plant), months, today)


def _usage(household: Household, plants: Q, months: list[date], today: date) -> Usage:
    """In three queries: the care, the suggested amounts, and the fertilizers."""
    # A day either side, for plants whose day starts before or after UTC's.
    start = datetime.combine(months[0] - timedelta(days=1), time.min, tzinfo=UTC)
    end = datetime.combine(today + timedelta(days=2), time.min, tzinfo=UTC)
    fertilizing = Q(care_type__household=None, care_type__key="fertilize")
    rows = (
        CareEvent.objects.filter(plants, estimated=False, skipped=False)
        .filter(Q(care_type__counts_as_watering=True) | fertilizing)
        .filter(performed_at__gte=start, performed_at__lt=end)
        .values_list(
            "plant_id",
            "care_type__counts_as_watering",
            "performed_at",
            "amount_ml",
            "fertilizer_id",
            "strength",
            "plant__location__site__timezone",
        )
    )
    # Each plant's suggested amount, from its built-in watering schedule if it has one.
    suggested: dict[int, float | None] = {}
    for plant_id, custom, factors in (
        CareSchedule.objects.filter(plants, care_type__counts_as_watering=True)
        .order_by("pk")
        .values_list("plant_id", "care_type__household_id", "factors")
    ):
        if plant_id not in suggested or custom is None:
            suggested[plant_id] = suggested_litres(factors)
    fertilizers = {
        fertilizer.pk: fertilizer for fertilizer in Fertilizer.objects.filter(household=household)
    }
    water = [WaterMonth(month) for month in months]
    used: dict[int, FertilizerUse] = {}
    first = months[0]
    for plant_id, watering, at, amount, fertilizer_id, strength, zone in rows:
        day = at.astimezone(zone_named(zone)).date()
        index = (day.year - first.year) * 12 + day.month - first.month
        if not first <= day <= today or not 0 <= index < len(months):
            continue
        litres = suggested.get(plant_id)
        if watering:
            if amount:
                water[index].measured_ml += amount
            elif litres:
                water[index].estimated_ml += round(litres * 1000)
            else:
                water[index].without_amount += 1
        fertilizer = fertilizers.get(fertilizer_id) if fertilizer_id else None
        if fertilizer is not None:
            use = used.setdefault(fertilizer.pk, _use(fertilizer, months))
            _add_feed(use.months[index], fertilizer, amount, litres, strength)
    return Usage(
        water=water,
        fertilizers=sorted(used.values(), key=lambda use: (use.name.casefold(), use.fertilizer_id)),
    )


def _use(fertilizer: Fertilizer, months: list[date]) -> FertilizerUse:
    mixed = fertilizer.form == FertilizerForm.LIQUID and fertilizer.dose_amount is not None
    return FertilizerUse(
        fertilizer.pk,
        fertilizer.name,
        fertilizer.dose_unit if mixed else "",
        [FertilizerMonth(month) for month in months],
    )


def _add_feed(
    month: FertilizerMonth,
    fertilizer: Fertilizer,
    amount_ml: int | None,
    suggested_litres: float | None,
    strength: str,
) -> None:
    """Count a feed, and for a fertilizer mixed in water, how much of it: the label's dose for
    the water it was mixed with, at the strength it was mixed (full when not said)."""
    month.feeds += 1
    dose, per_litres = fertilizer.dose_amount, fertilizer.dose_water_litres
    if fertilizer.form != FertilizerForm.LIQUID or dose is None or not per_litres:
        return
    share = STRENGTH_FRACTION.get(Strength(strength), 1.0) if strength else 1.0
    if amount_ml:
        month.measured += amount_ml / 1000 / per_litres * dose * share
    elif suggested_litres:
        month.estimated += suggested_litres / per_litres * dose * share
