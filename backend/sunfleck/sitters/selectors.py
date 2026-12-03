"""What a plant sitter sees through their link: the household's care for today and tomorrow,
and nothing else (see docs/quince-plan-2026-11.md, decision 5b)."""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Literal

from django.db.models import Max

from sunfleck.care import schedules
from sunfleck.care.models import CareEvent, CareSchedule
from sunfleck.plants.models import CARED_FOR, Photo
from sunfleck.plants.time import plant_zone
from sunfleck.sitters.models import SitterLink
from sunfleck.sitters.services import hash_token

# How long a sitter can take back care they logged: a mistaken tap, not a change of mind later.
UNDO_MINUTES = 10


def link_for(token: str) -> SitterLink | None:
    """The link with this token, open or not; None if there's none."""
    return (
        SitterLink.objects.select_related("household").filter(token_hash=hash_token(token)).first()
    )


@dataclass(frozen=True)
class SitterTask:
    """Care that's due today (or overdue) or tomorrow, as a sitter sees it."""

    task: schedules.Task
    day: Literal["today", "tomorrow"]
    # Watering a pot: about how much, in ml, if the pot's size is known.
    water_ml: int | None
    # When this care was last done, at the plant, so the sitter knows if it was yesterday.
    last_done_on: date | None


def sitter_tasks(link: SitterLink) -> list[SitterTask]:
    """The household's care due today, overdue, or due tomorrow, soonest first."""
    tasks = schedules.due_tasks(link.household, days_ahead=1)
    last_done = _last_done(link)
    return [
        SitterTask(
            task=task,
            day="tomorrow" if task.days_until > 0 else "today",
            water_ml=_water_ml(task.schedule),
            last_done_on=_last_on(task.schedule, last_done),
        )
        for task in tasks
    ]


def _water_ml(schedule: CareSchedule) -> int | None:
    for factor in schedule.factors:
        litres = factor.get("details", {}).get("litres")
        if factor.get("code") == "water_amount" and isinstance(litres, int | float):
            return round(litres * 1000)
    return None


# The latest care of each kind for each plant: (plant id, care type id) or (plant id, "water").
LastDone = dict[tuple[int, int | str], datetime]


def _last_done(link: SitterLink) -> LastDone:
    rows = (
        CareEvent.objects.filter(plant__household=link.household, estimated=False, skipped=False)
        .values("plant_id", "care_type_id", "care_type__counts_as_watering")
        .annotate(last=Max("performed_at"))
    )
    latest: LastDone = {}
    for row in rows:
        keys: list[tuple[int, int | str]] = [(row["plant_id"], row["care_type_id"])]
        if row["care_type__counts_as_watering"]:
            # Any kind of watering counts for a watering schedule, as for predictions.
            keys.append((row["plant_id"], "water"))
        for key in keys:
            if key not in latest or row["last"] > latest[key]:
                latest[key] = row["last"]
    return latest


def _last_on(schedule: CareSchedule, last_done: LastDone) -> date | None:
    kind: int | str = "water" if schedule.care_type.counts_as_watering else schedule.care_type_id
    when = last_done.get((schedule.plant_id, kind))
    return when.astimezone(plant_zone(schedule.plant)).date() if when else None


def schedule_for(link: SitterLink, schedule_id: int) -> CareSchedule | None:
    """One of the household's schedules a sitter can log care for: in use, for a plant that's
    looked after."""
    return (
        CareSchedule.objects.select_related("plant__household", "care_type")
        .filter(
            pk=schedule_id,
            plant__household=link.household,
            plant__status__in=CARED_FOR,
            enabled=True,
        )
        .first()
    )


def undoable_event(link: SitterLink, event_id: int, now: datetime) -> CareEvent | None:
    """Care this sitter logged in the last UNDO_MINUTES, which they can take back."""
    if not link.sitter_name:
        # A link made before names were required: care with no member and no sitter's name is
        # a removed member's, not theirs.
        return None
    return CareEvent.objects.filter(
        pk=event_id,
        plant__household=link.household,
        performed_by=None,
        sitter_name=link.sitter_name,
        created_at__gte=now - timedelta(minutes=UNDO_MINUTES),
    ).first()


def cover_photo(link: SitterLink, photo_id: int) -> Photo | None:
    """A plant's cover photo, the only photos a sitter sees."""
    return Photo.objects.filter(
        pk=photo_id,
        plant__household=link.household,
        plant__status__in=CARED_FOR,
        plant__cover_photo=photo_id,
    ).first()
