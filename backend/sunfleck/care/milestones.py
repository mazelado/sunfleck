"""Gentle milestones: moments that celebrate time and skill, never activity (the Wisteria plan).

- **A year with a plant,** and each year after, counted from the day it arrived. Only years
  reached since it was added to Sunfleck, so a plant added with an old arrival day doesn't
  bring years of milestones at once.
- **A plant grown from another took:** on the day it went from Propagating to Active or
  Dormant (`Plant.took_on`).
- **Watering learned together:** the first time the soil was "just right" `LEARNED_IN_A_ROW`
  times in a row, after it was "too dry" or "still wet" at least once.

And from the Xerochrysum plan, once per plant:

- **First flowers:** the day the first time it was in flower started, of those that started
  since it was added to Sunfleck.
- **Flowered again:** the day the first time in flower started that's at least
  `AGAIN_AFTER_DAYS` after the first time it ever flowered, since it was added.
- **First harvest:** the day of its first harvest, only while the household has Garden on (the
  harvests themselves are shown only then).

Only for plants still looked after: an anniversary of a plant that died isn't a celebration.
Worked out on each visit from what's stored, in a few queries however many plants there are,
so a corrected date or a deleted care event corrects the milestone too.
"""

from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, timedelta
from enum import StrEnum

from django.db.models import Min

from sunfleck.accounts.models import Household
from sunfleck.care.models import CareEvent, CareSchedule, Feedback
from sunfleck.garden.models import Harvest
from sunfleck.plants.models import CARED_FOR, Flowering, Plant
from sunfleck.plants.services import arrived_on
from sunfleck.plants.time import plant_today, plant_zone

# How many "just right" answers in a row, after a miss, make watering learned.
LEARNED_IN_A_ROW = 5
# How long after it first flowered a plant must start flowering to have flowered again: half a
# year, so one that flowers twice a year has it at its third flowering, still a real "again".
AGAIN_AFTER_DAYS = 183


class MilestoneKind(StrEnum):
    YEAR = "year"
    TOOK = "took"
    LEARNED = "learned"
    FLOWERED = "flowered"
    FLOWERED_AGAIN = "flowered_again"
    HARVEST = "harvest"


@dataclass(frozen=True)
class Milestone:
    kind: MilestoneKind
    plant: Plant
    reached_on: date
    # How many years, for a year with a plant.
    years: int | None = None
    # When it first flowered, for flowered again.
    first_flowered_on: date | None = None


def _anniversary(arrived: date, years: int) -> date:
    """The day `years` after `arrived`; 28 February for 29 February in other years."""
    try:
        return arrived.replace(year=arrived.year + years)
    except ValueError:
        return arrived.replace(year=arrived.year + years, day=28)


def _years(plant: Plant, today: date) -> list[Milestone]:
    arrived = arrived_on(plant)
    if arrived > today:
        # Also keeps a mistyped year (e.g. 9999) from counting past the last date there is.
        return []
    added = _added_on(plant)
    found = []
    years = 1
    while (day := _anniversary(arrived, years)) <= today:
        if day >= added:
            found.append(Milestone(MilestoneKind.YEAR, plant, day, years=years))
        years += 1
    return found


def _took(plant: Plant, today: date) -> list[Milestone]:
    if plant.took_on is None or plant.took_on > today:
        return []
    return [Milestone(MilestoneKind.TOOK, plant, plant.took_on)]


def _learned(plants: list[Plant]) -> list[Milestone]:
    """For each plant with a watering schedule, the day its watering was learned, if it was.

    Every kind of watering counts, skipped ones included, as in the soil summary; care
    estimated when the plant was added doesn't.
    """
    by_id = {plant.pk: plant for plant in plants}
    watered = set(
        CareSchedule.objects.filter(
            plant_id__in=by_id, care_type__counts_as_watering=True
        ).values_list("plant_id", flat=True)
    )
    answers: dict[int, list[tuple[str, date]]] = defaultdict(list)
    for plant_id, performed_at, feedback in (
        CareEvent.objects.filter(
            plant_id__in=watered, care_type__counts_as_watering=True, estimated=False
        )
        .exclude(feedback="")
        .order_by("plant_id", "performed_at", "pk")
        .values_list("plant_id", "performed_at", "feedback")
    ):
        plant = by_id[plant_id]
        answers[plant_id].append((feedback, performed_at.astimezone(plant_zone(plant)).date()))
    found = []
    for plant_id, given in answers.items():
        missed, in_a_row = False, 0
        for feedback, day in given:
            if feedback != Feedback.JUST_RIGHT:
                missed, in_a_row = True, 0
                continue
            in_a_row += 1
            if missed and in_a_row == LEARNED_IN_A_ROW:
                found.append(Milestone(MilestoneKind.LEARNED, by_id[plant_id], day))
                break
    return found


def _added_on(plant: Plant) -> date:
    return plant.created_at.astimezone(plant_zone(plant)).date()


def _flowered(plants: list[Plant]) -> list[Milestone]:
    """First flowers and flowered again, from the days each time in flower started (in one
    query), up to today where each plant grows."""
    by_id = {plant.pk: plant for plant in plants}
    started: dict[int, list[date]] = defaultdict(list)
    for plant_id, started_on in (
        Flowering.objects.filter(plant_id__in=by_id)
        .order_by("plant_id", "started_on", "pk")
        .values_list("plant_id", "started_on")
    ):
        started[plant_id].append(started_on)
    found = []
    for plant_id, days in started.items():
        plant = by_id[plant_id]
        added, today = _added_on(plant), plant_today(plant)
        since_added = [day for day in days if added <= day <= today]
        if since_added:
            found.append(Milestone(MilestoneKind.FLOWERED, plant, since_added[0]))
        again = [day for day in since_added if (day - days[0]).days >= AGAIN_AFTER_DAYS]
        if again:
            found.append(
                Milestone(MilestoneKind.FLOWERED_AGAIN, plant, again[0], first_flowered_on=days[0])
            )
    return found


def _harvested(plants: list[Plant]) -> list[Milestone]:
    """The first harvest of each plant whose household has Garden on, in one query."""
    by_id = {plant.pk: plant for plant in plants if plant.household.garden}
    found = []
    for plant_id, harvested_on in (
        Harvest.objects.filter(plant_id__in=by_id)
        .values("plant_id")
        .annotate(first=Min("harvested_on"))
        .values_list("plant_id", "first")
    ):
        plant = by_id[plant_id]
        if harvested_on <= plant_today(plant):
            found.append(Milestone(MilestoneKind.HARVEST, plant, harvested_on))
    return found


def _newest_first(milestone: Milestone) -> tuple[int, str, int]:
    return (-milestone.reached_on.toordinal(), milestone.kind.value, milestone.plant.pk)


def milestones(plants: Iterable[Plant]) -> list[Milestone]:
    """The milestones the plants have reached, up to today where each grows, newest first.

    The plants need their location's site loaded, for the day where they grow, their parent,
    for where a plant that took was grown from, and their household, for whether Garden is on.
    """
    looked_after = [plant for plant in plants if plant.status in CARED_FOR]
    found = []
    for plant in looked_after:
        today = plant_today(plant)
        found += _years(plant, today) + _took(plant, today)
    found += _learned(looked_after) + _flowered(looked_after) + _harvested(looked_after)
    return sorted(found, key=_newest_first)


def household_milestones(household: Household, days: int) -> list[Milestone]:
    """The household's milestones reached in the last `days` days (today included, where each
    plant grows), newest first."""
    plants = Plant.objects.filter(household=household, status__in=CARED_FOR).select_related(
        "location__site", "parent", "household"
    )
    return [
        milestone
        for milestone in milestones(plants)
        if milestone.reached_on > plant_today(milestone.plant) - timedelta(days=days)
    ]
