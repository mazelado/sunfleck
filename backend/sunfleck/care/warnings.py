"""Early warnings: small notes on Today about a plant, from patterns in its care (the Uvularia
plan, C4). Worked out when they're read, never stored; one can be put aside for a while.

- **Keeps drying out:** its last soil answers were all "too dry", the latest recently.
  Sunfleck already waters it sooner; the note asks whether it has outgrown its pot.
- **Still with you?** Nothing logged for it in three times its watering interval (at least a
  month): is it still there, or should its status change? Keeps the plant list true.
- **Too cold, too hot,** for a plant outside: a day in the forecast below its care profile's
  lowest temperature, or (in a pot) above its highest (the plan's decision 5: each plant against
  its own profile, rather than one temperature for every plant). Not put aside: they go when the
  day has passed.

Only for Gardeners and Admins, who can act on them. The words are in the content review
(docs/care-review-2026-12-uvularia.md#early-warnings).
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Literal

from django.db.models import Max
from django.utils import timezone

from sunfleck.accounts.models import Household
from sunfleck.care.models import CareEvent, CareSchedule, WarningDismissal, WarningKind
from sunfleck.places.models import LocationKind
from sunfleck.places.time import site_today
from sunfleck.plants.models import CARED_FOR, ContainerMaterial, Plant
from sunfleck.plants.time import plant_zone
from sunfleck.plugins.types import SiteConditions

# Keeps drying out: this many answers in a row, the latest in the last few days, from answers
# in the last few months (older ones are about a different season or pot).
DRYING_ANSWERS = 3
DRYING_LATEST_DAYS = 30
DRYING_ANSWERS_DAYS = 120
# Still with you: nothing logged for this many watering intervals, and at least this long.
STILL_HERE_INTERVALS = 3
STILL_HERE_MIN_DAYS = 30
# A warning put aside comes back after this long, if it's still true.
PUT_ASIDE_DAYS = 30
# Too hot: the forecast's days looked at, from today. Too cold: the nights, from tonight, as for
# frost warnings.
WEATHER_DAYS = 3


# The kinds of warning: the first two can be put aside (`WarningKind`).
Kind = Literal["drying_out", "still_here", "cold", "hot"]


@dataclass(frozen=True)
class EarlyWarning:
    """An early warning about a plant. `days`: for "still with you", the days since anything
    was logged for it (or since it was added). For too cold or too hot: the day (`on`; a low
    usually comes before its dawn, so it's the night before), the forecast low or high
    (`temperature_c`), and its profile's lowest or highest (`limit_c`)."""

    kind: Kind
    plant: Plant
    days: int | None = None
    on: date | None = None
    temperature_c: float | None = None
    limit_c: float | None = None


def pattern_warnings(schedules: list[CareSchedule], todays: dict[int, date]) -> list[EarlyWarning]:
    """The warnings from patterns in care, for the plants whose schedules these are (as
    `schedules.household_schedules` gives them), by plant name. Leaves out what was put aside.

    Three queries, however many plants.
    """
    watering = {
        schedule.plant_id: schedule
        for schedule in schedules
        if schedule.enabled and schedule.care_type.counts_as_watering
    }
    if not watering:
        return []
    plant_ids = list(watering)
    aside = _put_aside(plant_ids, todays)
    answers = _recent_answers(plant_ids)
    last_care = dict(
        CareEvent.objects.filter(plant_id__in=plant_ids, estimated=False)
        .values("plant_id")
        .annotate(last=Max("performed_at"))
        .values_list("plant_id", "last")
    )
    warnings = []
    for plant_id, schedule in watering.items():
        plant, today = schedule.plant, todays[plant_id]
        if (plant_id, WarningKind.DRYING_OUT) not in aside and _keeps_drying_out(
            plant, answers.get(plant_id, []), today
        ):
            warnings.append(EarlyWarning("drying_out", plant))
        days = _days_without_care(plant, last_care.get(plant_id), today)
        if (
            (plant_id, WarningKind.STILL_HERE) not in aside
            and schedule.interval_days is not None
            and days >= max(STILL_HERE_MIN_DAYS, STILL_HERE_INTERVALS * schedule.interval_days)
        ):
            warnings.append(EarlyWarning("still_here", plant, days=days))
    return sorted(warnings, key=lambda w: (w.plant.nickname.lower(), w.plant.pk, w.kind))


def _put_aside(plant_ids: list[int], todays: dict[int, date]) -> set[tuple[int, str]]:
    """The warnings put aside in the last `PUT_ASIDE_DAYS` days, by plant and kind."""
    return {
        (dismissal.plant_id, dismissal.kind)
        for dismissal in WarningDismissal.objects.filter(plant_id__in=plant_ids)
        if todays[dismissal.plant_id] < dismissal.dismissed_on + timedelta(days=PUT_ASIDE_DAYS)
    }


def _recent_answers(plant_ids: list[int]) -> dict[int, list[CareEvent]]:
    """Each plant's latest "How was the soil?" answers when watering, newest first."""
    since = timezone.now() - timedelta(days=DRYING_ANSWERS_DAYS)
    by_plant: dict[int, list[CareEvent]] = defaultdict(list)
    events = (
        CareEvent.objects.filter(
            plant_id__in=plant_ids,
            care_type__counts_as_watering=True,
            estimated=False,
            performed_at__gte=since,
        )
        .exclude(feedback="")
        .only("plant_id", "performed_at", "feedback")
        .order_by("plant_id", "-performed_at", "-id")
    )
    for event in events:
        if len(by_plant[event.plant_id]) < DRYING_ANSWERS:
            by_plant[event.plant_id].append(event)
    return by_plant


def keeps_drying_out(plant: Plant, today: date) -> bool:
    """Whether one plant's last soil answers were all "too dry", the latest recently (as for
    the warning, without what was put aside)."""
    return plant.pk in drying_out({plant.pk: plant}, {plant.pk: today})


def drying_out(plants: dict[int, Plant], todays: dict[int, date]) -> set[int]:
    """The plants (by id) whose last soil answers were all "too dry", the latest recently, in
    one query however many there are. Without what was put aside."""
    answers = _recent_answers(list(plants))
    return {
        plant_id
        for plant_id, plant in plants.items()
        if _keeps_drying_out(plant, answers.get(plant_id, []), todays[plant_id])
    }


def _keeps_drying_out(plant: Plant, answers: list[CareEvent], today: date) -> bool:
    if len(answers) < DRYING_ANSWERS or any(a.feedback != "too_dry" for a in answers):
        return False
    latest = answers[0].performed_at.astimezone(plant_zone(plant)).date()
    return (today - latest).days < DRYING_LATEST_DAYS


def _days_without_care(plant: Plant, last: datetime | None, today: date) -> int:
    """Days since care was last logged for the plant, or since it was added."""
    since = (last or plant.created_at).astimezone(plant_zone(plant)).date()
    return (today - since).days


def weather_warnings(
    household: Household, conditions: dict[int, SiteConditions]
) -> list[EarlyWarning]:
    """Too cold or too hot in the next few days, for the household's plants outside, from the
    forecast at each site (`conditions`, by site id), by day and then plant name. One query."""
    if not any(answer.days for answer in conditions.values()):
        return []
    plants = (
        Plant.objects.filter(
            household=household,
            status__in=CARED_FOR,
            location__kind=LocationKind.OUTDOOR,
            location__site_id__in=list(conditions),
        )
        .select_related("location__site", "care_profile", "taxon__archetype", "cover_photo")
        .order_by("nickname", "pk")
    )
    warnings = []
    for plant in plants:
        if plant.location is not None:
            warnings += plant_weather(plant, conditions[plant.location.site_id])
    return sorted(warnings, key=lambda w: (w.on or date.min, w.kind))


def plant_weather(plant: Plant, conditions: SiteConditions) -> list[EarlyWarning]:
    """Too cold or too hot for this plant outside, on its first such day in the next few, from
    its site's forecast. Nothing for a plant without a profile's temperatures."""
    profile = plant.effective_care_profile
    temperature = profile.profile.get("temperature_c") if profile else None
    if not temperature or plant.location is None:
        return []
    today = site_today(plant.location.site)
    days = [
        day for day in conditions.days if today <= day.date < today + timedelta(days=WEATHER_DAYS)
    ]
    # A date's low usually comes before dawn: tonight's is tomorrow's, and today's has passed.
    nights = [
        day for day in conditions.days if today < day.date <= today + timedelta(days=WEATHER_DAYS)
    ]
    warnings = []
    low, high = temperature.get("min"), temperature.get("max")
    cold = next(
        (d for d in nights if low is not None and d.min_c is not None and d.min_c < low), None
    )
    if cold is not None:
        warnings.append(
            EarlyWarning("cold", plant, on=cold.date, temperature_c=cold.min_c, limit_c=low)
        )
    # In the ground, roots stay cooler and moister: the heat warning is for pots.
    if plant.container_material != ContainerMaterial.IN_GROUND:
        hot = next(
            (d for d in days if high is not None and d.max_c is not None and d.max_c > high), None
        )
        if hot is not None:
            warnings.append(
                EarlyWarning("hot", plant, on=hot.date, temperature_c=hot.max_c, limit_c=high)
            )
    return warnings


def put_aside(plant: Plant, kind: WarningKind, today: date) -> WarningDismissal:
    """Don't show this warning about the plant for `PUT_ASIDE_DAYS` days."""
    dismissal, _ = WarningDismissal.objects.update_or_create(
        plant=plant, kind=kind, defaults={"dismissed_on": today}
    )
    return dismissal
