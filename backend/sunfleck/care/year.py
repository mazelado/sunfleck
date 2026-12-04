"""A plant's year: how often it was watered, month by month, next to what was predicted, and
when it was in flower.

The months are the last 12, ending with this one, in the plant's time zone: useful in any
month, not only in December (see the Sunflower plan, decision 1).
"""

import statistics
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sunfleck.care.models import CareSchedule, Feedback
from sunfleck.care.selectors import care_for
from sunfleck.plants.models import Plant
from sunfleck.plants.time import plant_zone

YEAR_MONTHS = 12


@dataclass(frozen=True)
class MonthOfCare:
    """One month of a schedule's year."""

    month: date  # its first day
    waterings: int  # days watered (skipped waterings aren't)
    # The typical (median) days between waterings, for the gaps that ended this month, the
    # first one counted from the last watering before it. None without a gap.
    typical_days: float | None
    # The interval Sunfleck predicted, averaged over the month's days (up to today) that had
    # one. None if none did: before the first prediction, or while resting.
    predicted_days: float | None
    too_dry: int
    just_right: int
    still_wet: int
    # Days of the month it was in flower, up to today (the Xerochrysum plan).
    in_flower_days: int = 0


def year_months(today: date) -> list[date]:
    """The first days of the last 12 months, oldest first, this month last."""
    now = today.year * 12 + today.month - 1
    return [date(month // 12, month % 12 + 1, 1) for month in range(now - YEAR_MONTHS + 1, now + 1)]


def schedule_year(schedule: CareSchedule, today: date) -> list[MonthOfCare]:
    """The schedule's last 12 months, oldest first. In a few queries, however much care.

    As in its history, any kind of watering counts for a watering schedule and estimated care
    is left out; the soil answers count those given when skipping, as in the soil summary.
    """
    zone = plant_zone(schedule.plant)
    months = year_months(today)
    start = datetime.combine(months[0], time.min, tzinfo=zone)
    end = datetime.combine(today + timedelta(days=1), time.min, tzinfo=zone)
    care = care_for(schedule)
    done = [
        (performed_at.astimezone(zone).date(), skipped, feedback)
        for performed_at, skipped, feedback in care.filter(
            performed_at__gte=start, performed_at__lt=end
        ).values_list("performed_at", "skipped", "feedback")
    ]
    last_before = (
        care.filter(performed_at__lt=start, skipped=False)
        .order_by("-performed_at")
        .values_list("performed_at", flat=True)
        .first()
    )

    def index(day: date) -> int:
        return (day.year - months[0].year) * 12 + day.month - months[0].month

    gaps: defaultdict[int, list[int]] = defaultdict(list)
    previous = last_before.astimezone(zone).date() if last_before else None
    watered = sorted({day for day, skipped, _ in done if not skipped})
    for day in watered:
        if previous is not None:
            gaps[index(day)].append((day - previous).days)
        previous = day
    answers = Counter((index(day), feedback) for day, _, feedback in done if feedback)
    predicted = _predicted_by_month(schedule, months[0], today, zone, index)
    in_flower = in_flower_by_month(schedule.plant, months, today)
    return [
        MonthOfCare(
            month=month,
            waterings=sum(1 for day in watered if index(day) == at),
            typical_days=float(statistics.median(gaps[at])) if gaps[at] else None,
            predicted_days=predicted.get(at),
            too_dry=answers[(at, Feedback.TOO_DRY)],
            just_right=answers[(at, Feedback.JUST_RIGHT)],
            still_wet=answers[(at, Feedback.STILL_WET)],
            in_flower_days=in_flower[at],
        )
        for at, month in enumerate(months)
    ]


def in_flower_by_month(plant: Plant, months: list[date], today: date) -> list[int]:
    """How many days of each month the plant was in flower, up to today: one still in flower
    is counted to today. In one query."""
    first = months[0]
    counts = [0] * len(months)
    periods = plant.flowerings.filter(started_on__lte=today).exclude(ended_on__lt=first)
    for started_on, ended_on in periods.values_list("started_on", "ended_on"):
        day = max(started_on, first)
        last = min(ended_on or today, today)
        while day <= last:
            counts[(day.year - first.year) * 12 + day.month - first.month] += 1
            day += timedelta(days=1)
    return counts


def _predicted_by_month(
    schedule: CareSchedule, first: date, today: date, zone: ZoneInfo, index: Callable[[date], int]
) -> dict[int, float]:
    """The predicted interval averaged over each month's days, as it was at the end of each
    day. Predictions are only stored when they change, so the one in force on the first day
    may be older than the year."""
    start = datetime.combine(first, time.min, tzinfo=zone)
    in_force = (
        schedule.adjustments.filter(calculated_at__lt=start)
        .order_by("-calculated_at", "-pk")
        .values_list("interval_days", flat=True)
        .first()
    )
    changes = list(
        schedule.adjustments.filter(calculated_at__gte=start)
        .order_by("calculated_at", "pk")
        .values_list("calculated_at", "interval_days")
    )
    totals: defaultdict[int, list[int]] = defaultdict(list)
    upcoming = 0
    day = first
    while day <= today:
        day_end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=zone)
        while upcoming < len(changes) and changes[upcoming][0] < day_end:
            in_force = changes[upcoming][1]
            upcoming += 1
        if in_force is not None:
            totals[index(day)].append(in_force)
        day += timedelta(days=1)
    return {at: round(sum(days) / len(days), 1) for at, days in totals.items()}
