"""Going away: for the days the household is away, which plants will be fine, which to water
well before leaving, and which need someone (see docs/tulip-plan-2026-12.md, decisions 1, 2).

Each plant's watering decides. "Fine" means what it means on Looking back: watering it on the
day you're back is still on time (`punctuality.late_after_days`). Other care due while away can
wait until then. Worked out from the predictions as they are today, so it's an estimate.
"""

from dataclasses import dataclass, field
from datetime import date, timedelta
from enum import StrEnum

from django.utils.translation import gettext as _

from sunfleck.accounts.models import Household
from sunfleck.care import schedules
from sunfleck.care.models import CareSchedule
from sunfleck.care.punctuality import late_after_days
from sunfleck.care.services import CareError, household_today
from sunfleck.plants.models import CARED_FOR, Plant

# The longest time away, first and last day included: as long as a plant sitter link.
MAX_DAYS = 60


class Group(StrEnum):
    FINE = "fine"
    WATER_BEFORE = "water_before"
    NEEDS_SOMEONE = "needs_someone"
    # No watering schedule in use: Sunfleck can't say.
    UNKNOWN = "unknown"


@dataclass
class AwayPlant:
    plant: Plant
    group: Group
    # The watering schedule that decided the group, if it has one (a plant has one at most).
    watering: CareSchedule | None = None
    # Other care due by the last day away, which can wait until the household is back.
    can_wait: list[CareSchedule] = field(default_factory=list)


@dataclass(frozen=True)
class Away:
    first_day: date
    last_day: date
    # The day before the first day away, or today if that's already past: the last chance to
    # water before leaving.
    last_day_home: date
    plants: list[AwayPlant]

    @property
    def back_on(self) -> date:
        return self.last_day + timedelta(days=1)


def check_days(household: Household, first_day: date, last_day: date) -> None:
    """Raises CareError unless the days are today or later, in order, and at most MAX_DAYS."""
    if first_day < household_today(household):
        raise CareError("starts_in_the_past", _("The first day can't be in the past."), "first_day")
    if last_day < first_day:
        raise CareError(
            "ends_before_start", _("The last day can't be before the first."), "last_day"
        )
    if last_day - first_day >= timedelta(days=MAX_DAYS):
        raise CareError(
            "too_long",
            _("Sunfleck can look up to %(days)d days ahead.") % {"days": MAX_DAYS},
            "last_day",
        )


def away(household: Household, first_day: date, last_day: date) -> Away:
    """Every plant that's looked after, in its group for these days, by name.

    Raises:
        CareError: As for `check_days`.
    """
    check_days(household, first_day, last_day)
    last_day_home = max(first_day - timedelta(days=1), household_today(household))
    back_on = last_day + timedelta(days=1)
    found = {
        plant.pk: AwayPlant(plant, Group.UNKNOWN)
        for plant in Plant.objects.filter(household=household, status__in=CARED_FOR)
        .select_related("cover_photo", "location__site")
        .order_by("nickname", "pk")
    }
    in_use, _todays = schedules.household_schedules(household)
    for schedule in in_use:
        item = found[schedule.plant_id]
        due_on = schedule.due_on
        if schedule.care_type.counts_as_watering:
            item.watering = schedule
        elif due_on is not None and due_on <= last_day:
            item.can_wait.append(schedule)
    for item in found.values():
        if item.watering is not None:
            item.group = group_for(item.watering, last_day_home, back_on)
    return Away(first_day, last_day, last_day_home, list(found.values()))


def group_for(watering: CareSchedule, last_day_home: date, back_on: date) -> Group:
    """Fine if watering it on the day you're back is on time; water before leaving if that
    makes it so; otherwise it needs someone."""
    due_on = watering.due_on
    if due_on is None:
        return Group.FINE  # nothing due: a resting season with no known end, or paused
    interval = watering.interval_days
    margin = late_after_days(interval) if interval else 0
    if (back_on - due_on).days <= margin:
        return Group.FINE
    if interval and (back_on - (last_day_home + timedelta(days=interval))).days <= margin:
        return Group.WATER_BEFORE
    return Group.NEEDS_SOMEONE
