"""Looking back: the household's care over the last 12 months, as plain facts.

No streaks, scores or badges, and nothing per person (see the Sunflower plan, decisions 2 and
4, and the earlier plan's decision 4). Worked out on each visit, in a few queries however many
plants the household has.
"""

from collections import Counter, defaultdict
from dataclasses import dataclass, field, replace
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone

from sunfleck.accounts.models import Household
from sunfleck.care.models import CareEvent, Feedback
from sunfleck.care.punctuality import punctuality
from sunfleck.care.selectors import SOIL_PERIOD_DAYS, household_care_history
from sunfleck.care.usage import Usage, household_usage
from sunfleck.care.year import year_months
from sunfleck.places.time import household_zone_name, zone_named
from sunfleck.plants.models import CARED_FOR, Plant
from sunfleck.plants.selectors import PlantYears, plants_by_year

# Care logged for at least this long before there's anything to look back on.
FIRST_DAYS = 28
# How many plants to name as predicted best, and worst, and how many answers each needs.
RANKED = 3
MIN_ANSWERS = 4
# A plant "keeps getting" an answer when it's at least this many of its last few.
RECENT_ANSWERS = 5
KEEPS_GETTING = 3
# How many of those plants to name; the count says how many there are in all.
MAX_TROUBLE = 10


@dataclass(frozen=True)
class MonthOnTime:
    month: date
    on_time: int
    late: int
    skipped: int


@dataclass(frozen=True)
class PlantAnswers:
    """A plant's "How was the soil?" answers when watering, in the last 90 days."""

    plant_id: int
    nickname: str
    too_dry: int
    just_right: int
    still_wet: int

    @property
    def answers(self) -> int:
        return self.too_dry + self.just_right + self.still_wet

    @property
    def share(self) -> float:
        return self.just_right / self.answers if self.answers else 0.0


@dataclass(frozen=True)
class SoilTrouble:
    """A plant whose last answers keep saying the same thing, and how many of them did."""

    plant_id: int
    nickname: str
    answer: str  # too_dry or still_wet
    times: int
    of: int


@dataclass(frozen=True)
class Report:
    today: date
    first_care_on: date | None
    months: list[MonthOnTime]
    best: list[PlantAnswers] = field(default_factory=list)
    worst: list[PlantAnswers] = field(default_factory=list)
    trouble: list[SoilTrouble] = field(default_factory=list)
    trouble_count: int = 0
    plants: PlantYears = field(default_factory=lambda: PlantYears([], 0, 0))
    usage: Usage = field(default_factory=lambda: Usage([], []))

    @property
    def ready(self) -> bool:
        """Whether care has been logged for long enough to look back on."""
        if self.first_care_on is None:
            return False
        return (self.today - self.first_care_on).days >= FIRST_DAYS


def household_report(household: Household) -> Report:
    """The household's last 12 months: care on time, late or skipped by month; the plants
    Sunfleck predicts best and worst; the plants that keep getting "too dry" or "still
    wet"; and the plants added, given away and lost, by year. Days are where each plant
    grows; the months end with this one at the first site."""
    zone = zone_named(household_zone_name(household.pk))
    today = timezone.now().astimezone(zone).date()
    first = (
        CareEvent.objects.filter(plant__household=household, estimated=False)
        .order_by("performed_at")
        .values_list("performed_at", flat=True)
        .first()
    )
    months = year_months(today)
    counts: defaultdict[int, Counter[str]] = defaultdict(Counter)
    for care in household_care_history(household, months[0], today):
        result = punctuality(care)
        if result is not None:
            at = (care.done_on.year - months[0].year) * 12 + care.done_on.month - months[0].month
            counts[at][result] += 1
    report = Report(
        today=today,
        first_care_on=first.astimezone(zone).date() if first else None,
        months=[
            MonthOnTime(month, counts[at]["on_time"], counts[at]["late"], counts[at]["skipped"])
            for at, month in enumerate(months)
        ],
    )
    report = replace(
        report,
        plants=plants_by_year(household, zone),
        usage=household_usage(household, months, today),
    )
    return _with_answers(household, report, zone)


def _with_answers(household: Household, report: Report, zone: ZoneInfo) -> Report:
    """The report with the plants' soil answers: best and worst, and the ones in trouble.
    Only plants still looked after are named."""
    # The last 90 days, today included, as the soil summary counts them.
    since = datetime.combine(
        report.today - timedelta(days=SOIL_PERIOD_DAYS - 1), time.min, tzinfo=zone
    )
    rows = (
        CareEvent.objects.filter(
            plant__household=household,
            plant__status__in=CARED_FOR,
            care_type__counts_as_watering=True,
            estimated=False,
            performed_at__gte=since,
        )
        .exclude(feedback="")
        .order_by("-performed_at", "-pk")
        .values_list("plant_id", "feedback")
    )
    answers: defaultdict[int, list[str]] = defaultdict(list)
    for plant_id, feedback in rows:
        answers[plant_id].append(feedback)
    names = dict(
        Plant.objects.filter(pk__in=answers.keys()).values_list("pk", "nickname").order_by()
    )
    counted = [
        PlantAnswers(
            plant_id,
            names[plant_id],
            given.count(Feedback.TOO_DRY),
            given.count(Feedback.JUST_RIGHT),
            given.count(Feedback.STILL_WET),
        )
        for plant_id, given in answers.items()
    ]
    ranked = sorted(
        (plant for plant in counted if plant.answers >= MIN_ANSWERS),
        key=lambda plant: (-plant.share, -plant.answers, plant.nickname.casefold(), plant.plant_id),
    )
    best = ranked[:RANKED]
    worst = [plant for plant in reversed(ranked) if plant not in best and plant.share < 1]
    trouble = []
    for plant_id, given in answers.items():
        recent = given[:RECENT_ANSWERS]
        for answer in (Feedback.TOO_DRY, Feedback.STILL_WET):
            if recent.count(answer) >= KEEPS_GETTING:
                trouble.append(
                    SoilTrouble(
                        plant_id, names[plant_id], answer, recent.count(answer), len(recent)
                    )
                )
    trouble.sort(key=lambda plant: (plant.nickname.casefold(), plant.plant_id))
    return replace(
        report,
        best=best,
        worst=worst[:RANKED],
        trouble=trouble[:MAX_TROUBLE],
        trouble_count=len(trouble),
    )
