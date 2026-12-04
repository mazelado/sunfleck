"""Gentle milestones: moments that celebrate time and skill, never activity (the Wisteria plan).

- **A year with a plant,** and each year after, counted from the day it arrived. Only years
  reached since it was added to Sunfleck, so a plant added with an old arrival day doesn't
  bring years of milestones at once.
- **A plant grown from another took:** on the day it went from Propagating to Active or
  Dormant (`Plant.took_on`).
- **Watering learned together:** the first time the soil was "just right" `LEARNED_IN_A_ROW`
  times in a row, after it was "too dry" or "still wet" at least once.

Only for plants still looked after: an anniversary of a plant that died isn't a celebration.
Worked out on each visit from what's stored, in a few queries however many plants there are,
so a corrected date or a deleted care event corrects the milestone too.
"""

from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, timedelta
from enum import StrEnum

from sunfleck.accounts.models import Household
from sunfleck.care.models import CareEvent, CareSchedule, Feedback
from sunfleck.plants.models import CARED_FOR, Plant
from sunfleck.plants.services import arrived_on
from sunfleck.plants.time import plant_today, plant_zone

# How many "just right" answers in a row, after a miss, make watering learned.
LEARNED_IN_A_ROW = 5


class MilestoneKind(StrEnum):
    YEAR = "year"
    TOOK = "took"
    LEARNED = "learned"


@dataclass(frozen=True)
class Milestone:
    kind: MilestoneKind
    plant: Plant
    reached_on: date
    # How many years, for a year with a plant.
    years: int | None = None


def _anniversary(arrived: date, years: int) -> date:
    """The day `years` after `arrived`; 28 February for 29 February in other years."""
    try:
        return arrived.replace(year=arrived.year + years)
    except ValueError:
        return arrived.replace(year=arrived.year + years, day=28)


def _years(plant: Plant, today: date) -> list[Milestone]:
    arrived = arrived_on(plant)
    added = plant.created_at.astimezone(plant_zone(plant)).date()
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


def _newest_first(milestone: Milestone) -> tuple[int, str, int]:
    return (-milestone.reached_on.toordinal(), milestone.kind.value, milestone.plant.pk)


def milestones(plants: Iterable[Plant]) -> list[Milestone]:
    """The milestones the plants have reached, up to today where each grows, newest first.

    The plants need their location's site loaded, for the day where they grow, and their
    parent, for where a plant that took was grown from.
    """
    looked_after = [plant for plant in plants if plant.status in CARED_FOR]
    found = []
    for plant in looked_after:
        today = plant_today(plant)
        found += _years(plant, today) + _took(plant, today)
    found += _learned(looked_after)
    return sorted(found, key=_newest_first)


def household_milestones(household: Household, days: int) -> list[Milestone]:
    """The household's milestones reached in the last `days` days (today included, where each
    plant grows), newest first."""
    plants = Plant.objects.filter(household=household, status__in=CARED_FOR).select_related(
        "location__site", "parent"
    )
    return [
        milestone
        for milestone in milestones(plants)
        if milestone.reached_on > plant_today(milestone.plant) - timedelta(days=days)
    ]
