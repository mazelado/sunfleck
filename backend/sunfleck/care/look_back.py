"""A gentle look back at a plant that died (the Uvularia plan, C3): the facts from its history
next to what Sunfleck suggested, never a verdict. Offered, never shown unasked; the words are in
the content review (docs/care-review-2026-12-uvularia.md#a-look-back-when-a-plant-dies).

Nothing new is worked out here: it's the plant's watering history next to the predictions in
force at the time (as on the plant's year), its soil answers, and its light at a glance.
"""

import itertools
import statistics
from dataclasses import dataclass
from datetime import date, timedelta

from django.db.models import Count, Q

from sunfleck.care.glance import LightLevel, light_glance
from sunfleck.care.models import CareEvent, CareSchedule, Feedback
from sunfleck.care.selectors import SoilCounts, care_for, schedule_history
from sunfleck.plants.models import Plant
from sunfleck.plants.time import plant_today, plant_zone

# Watering is looked at over the last months it was looked after, as care changes with time.
WATERING_DAYS = 183
# At least this many waterings to say how often it was watered.
MIN_WATERINGS = 3
# Enough history for any plant.
HISTORY_LIMIT = 500


@dataclass(frozen=True)
class Watering:
    """How often it was watered (median days between waterings) in its last `days` days, next to
    how often Sunfleck suggested (median of the intervals predicted at the time, if any)."""

    days: int
    waterings: int
    every_days: float
    suggested_days: float | None


@dataclass(frozen=True)
class LookBack:
    arrived_on: date
    # The day it died, if it was given; else the last day it's known to have been alive.
    died_on: date | None
    watering: Watering | None
    soil: SoilCounts | None
    light: LightLevel | None
    last_care: CareEvent | None


def look_back(plant: Plant) -> LookBack:
    """The facts about a plant, for looking back once it died."""
    zone = plant_zone(plant)
    arrived = plant.acquired_on or plant.created_at.astimezone(zone).date()
    end = plant.status_since or plant_today(plant)
    water = (
        CareSchedule.objects.filter(plant=plant, care_type__counts_as_watering=True)
        .select_related("care_type", "plant__location__site")
        .order_by("pk")
        .first()
    )
    last_care = (
        plant.care_events.filter(estimated=False, skipped=False)
        .select_related("care_type")
        .order_by("-performed_at", "-pk")
        .first()
    )
    return LookBack(
        arrived_on=arrived,
        died_on=plant.status_since,
        watering=_watering(water, end) if water else None,
        soil=_soil(water, arrived, end) if water else None,
        light=light_glance(plant, end),
        last_care=last_care,
    )


def _watering(schedule: CareSchedule, end: date) -> Watering | None:
    since = end - timedelta(days=WATERING_DAYS)
    entries = [
        entry
        for entry in schedule_history(schedule, limit=HISTORY_LIMIT)
        if not entry.event.skipped and since <= entry.done_on <= end
    ]
    days = sorted({entry.done_on for entry in entries})
    if len(days) < MIN_WATERINGS:
        return None
    gaps = [(later - earlier).days for earlier, later in itertools.pairwise(days)]
    predicted = [
        entry.predicted_interval_days for entry in entries if entry.predicted_interval_days
    ]
    return Watering(
        days=WATERING_DAYS,
        waterings=len(entries),
        every_days=round(statistics.median(gaps), 1),
        suggested_days=round(statistics.median(predicted), 1) if predicted else None,
    )


def _soil(schedule: CareSchedule, arrived: date, end: date) -> SoilCounts | None:
    counts = care_for(schedule).aggregate(
        **{
            answer: Count("pk", filter=Q(feedback=answer))
            for answer in (Feedback.TOO_DRY, Feedback.JUST_RIGHT, Feedback.STILL_WET)
        }
    )
    soil = SoilCounts(
        arrived,
        end,
        too_dry=counts[Feedback.TOO_DRY],
        just_right=counts[Feedback.JUST_RIGHT],
        still_wet=counts[Feedback.STILL_WET],
    )
    return soil if soil.answers else None
