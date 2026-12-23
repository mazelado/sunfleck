"""Finding a household's plants (see docs/STYLE_GUIDE.md: selectors read, services change)."""

from collections import Counter
from dataclasses import dataclass
from zoneinfo import ZoneInfo

from django.db.models import QuerySet

from sunfleck.accounts.models import Household
from sunfleck.plants.models import Plant, PlantStatus
from sunfleck.plants.services import PlantNotFoundError


def get_plant(household: Household, plant_id: int, plants: QuerySet[Plant] | None = None) -> Plant:
    """The household's plant with this id, from `plants` if given (to load what the caller
    needs with it).

    Raises:
        PlantNotFoundError: If the household has no such plant (the API answers 404, without
            saying whether it exists elsewhere).
    """
    # Through the household, so the plant has it loaded already.
    queryset = plants if plants is not None else household.plants.all()
    plant = queryset.filter(pk=plant_id, household=household).first()
    if plant is None:
        raise PlantNotFoundError
    return plant


@dataclass(frozen=True)
class YearOfPlants:
    """How many plants the household added, gave away and lost in a year."""

    year: int
    added: int
    given_away: int
    lost: int


@dataclass(frozen=True)
class PlantYears:
    """The household's plants by year, newest first, and the plants given away or lost on a
    day not known: their status changed before 2.2, which didn't keep the day."""

    years: list[YearOfPlants]
    unknown_given_away: int
    unknown_lost: int


def plants_by_year(household: Household, zone: ZoneInfo) -> PlantYears:
    """Plants added (on the day they were acquired, else the day they were added to Sunfleck),
    given away and lost, each year there were any. In one query."""
    added: Counter[int] = Counter()
    given_away: Counter[int] = Counter()
    lost: Counter[int] = Counter()
    unknown: Counter[str] = Counter()
    ended_in = {PlantStatus.GIFTED: given_away, PlantStatus.DECEASED: lost}
    rows = Plant.objects.filter(household=household).values_list(
        "status", "status_since", "acquired_on", "created_at"
    )
    for status, since, acquired_on, created_at in rows:
        added[(acquired_on or created_at.astimezone(zone).date()).year] += 1
        ended = ended_in.get(PlantStatus(status))
        if ended is None:
            continue
        if since is None:
            unknown[status] += 1
        else:
            ended[since.year] += 1
    years = sorted(set(added) | set(given_away) | set(lost), reverse=True)
    return PlantYears(
        years=[YearOfPlants(year, added[year], given_away[year], lost[year]) for year in years],
        unknown_given_away=unknown[PlantStatus.GIFTED],
        unknown_lost=unknown[PlantStatus.DECEASED],
    )
