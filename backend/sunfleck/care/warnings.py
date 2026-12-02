"""Early warnings: small notes on Today about a plant, from patterns in its care (the Uvularia
plan, C4). Worked out when they're read, never stored; one can be put aside for a while.

- **Keeps drying out:** its last soil answers were all "too dry", the latest recently.
  Sunfleck already waters it sooner; the note asks whether it has outgrown its pot.
- **Still with you?** Nothing logged for it in three times its watering interval (at least a
  month): is it still there, or should its status change? Keeps the plant list true.

Only for Gardeners and Admins, who can act on them. The words are in the content review
(docs/care-review-2026-12-uvularia.md#early-warnings).
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Literal

from django.db.models import Max
from django.utils import timezone

from sunfleck.care.models import CareEvent, CareSchedule, WarningDismissal, WarningKind
from sunfleck.plants.models import Plant
from sunfleck.plants.time import plant_zone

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


# The kinds of warning: the first two can be put aside (`WarningKind`).
Kind = Literal["drying_out", "still_here", "cold", "hot"]


@dataclass(frozen=True)
class EarlyWarning:
    """An early warning about a plant. `days`: for "still with you", the days since anything
    was logged for it (or since it was added)."""

    kind: Kind
    plant: Plant
    days: int | None = None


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


def _keeps_drying_out(plant: Plant, answers: list[CareEvent], today: date) -> bool:
    if len(answers) < DRYING_ANSWERS or any(a.feedback != "too_dry" for a in answers):
        return False
    latest = answers[0].performed_at.astimezone(plant_zone(plant)).date()
    return (today - latest).days < DRYING_LATEST_DAYS


def _days_without_care(plant: Plant, last: datetime | None, today: date) -> int:
    """Days since care was last logged for the plant, or since it was added."""
    since = (last or plant.created_at).astimezone(plant_zone(plant)).date()
    return (today - since).days


def put_aside(plant: Plant, kind: WarningKind, today: date) -> WarningDismissal:
    """Don't show this warning about the plant for `PUT_ASIDE_DAYS` days."""
    dismissal, _ = WarningDismissal.objects.update_or_create(
        plant=plant, kind=kind, defaults={"dismissed_on": today}
    )
    return dismissal
