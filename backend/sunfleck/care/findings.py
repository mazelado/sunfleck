"""What a plant's data shows, and one thing to try (the Zinnia plan, decision 3).

Most findings are what Sunfleck already works out elsewhere, gathered in one place: the symptom
guide's signals (light, feeding), the "keeps drying out" warning, the routine suggestion and a
soil sensor's watering point. They use the same rules, so the plant's page and the symptom guide
never disagree. Two are new:

- **At the limit:** the soil answers have moved the watering interval as far as they can
  (`FEEDBACK_LIMITS`), and the last answers still say the same. Timing can't fix it any more:
  something else is going on (the pot, the soil, the light).
- **Watered early, soil still wet:** two of the symptom guide's signals, true together.

Each finding has a code and the facts behind it (`details`), never words: the app words them,
with one thing to try. Most important first; good news last. Worked out on each visit, never
stored. About the plant's data, never about who did the care.
"""

from collections import defaultdict
from collections.abc import Sequence
from dataclasses import dataclass, field, replace
from datetime import date, datetime
from typing import Any
from zoneinfo import ZoneInfo

from django.db.models import Max

from sunfleck.accounts.models import Household
from sunfleck.care import tried, warnings
from sunfleck.care.glance import light_glance
from sunfleck.care.learning import routine_suggestion
from sunfleck.care.models import CareEvent, CareSchedule, Feedback, ScheduleMode
from sunfleck.care.schedules import household_schedules, recalculate
from sunfleck.care.selectors import care_for
from sunfleck.care.symptoms import RECENT_DAYS, light_signal, not_fed, plant_signals
from sunfleck.care.tried import Tried
from sunfleck.plants.models import CARED_FOR, Plant
from sunfleck.plants.time import plant_today, plant_zone
from sunfleck.prediction.engine import FEEDBACK_LIMITS
from sunfleck.sensors import kinds
from sunfleck.sensors.models import PlantSensor
from sunfleck.sensors.selectors import calibration

# At the limit: of the last few soil answers, at least this many the same (the latest from the
# last RECENT_DAYS, as for the symptom guide). A proposal, not from a source (see the plan).
LIMIT_ANSWERS = 5
LIMIT_MATCHING = 4
# The stored multiplier is rounded to 3 places.
AT_LIMIT_WITHIN = 0.001

# The order they're shown in: most important first, good news last.
ORDER = (
    "at_limit",
    "early_still_wet",
    "routine",
    "drying_out",
    "low_light",
    "high_light",
    "not_fed",
    "fed_often",
    "watering_point",
)
GOOD_NEWS = frozenset({"watering_point"})


@dataclass(frozen=True)
class Finding:
    """A finding: its code and the facts behind it; when it was tried, if it was (or the plant
    was repotted since); and whether it's still true (a finding tried lately is shown either
    way, so the person sees whether it helped)."""

    code: str
    details: dict[str, Any] = field(default_factory=dict)
    tried: Tried | None = None
    still_true: bool = True

    @property
    def good(self) -> bool:
        return self.code in GOOD_NEWS


@dataclass(frozen=True)
class Findings:
    """The plant's findings, in `ORDER`, and how many soil answers its watering has learned
    from (so the app can tell "nothing to change" from "not enough answers yet")."""

    findings: list[Finding]
    soil_answers: int


def plant_findings(plant: Plant) -> Findings:
    """What the plant's data shows now. Nothing for a plant no longer looked after."""
    if plant.status not in CARED_FOR:
        return Findings([], 0)
    today = plant_today(plant)
    water = (
        CareSchedule.objects.filter(plant=plant, enabled=True, care_type__counts_as_watering=True)
        .select_related("care_type")
        .first()
    )
    if water is not None and water.calculated_on is None:
        water.plant = plant
        recalculate(water, today)
    found: list[Finding] = []
    checked = plant_signals(plant)
    signals = checked.true
    limit = _at_limit(water, today) if water else None
    if limit:
        found.append(limit)
    if "watered_often" in signals and "soil_still_wet" in signals:
        details = {**signals["watered_often"].details, **signals["soil_still_wet"].details}
        found.append(Finding("early_still_wet", details))
    suggestion = routine_suggestion(water, today) if water else None
    if water is not None and suggestion is not None:
        found.append(
            Finding(
                "routine",
                {
                    "schedule_id": water.pk,
                    "schedule_days": suggestion.schedule_days,
                    "your_days": suggestion.your_days,
                },
            )
        )
    # At the limit with "too dry" already says it, and says more.
    if not (limit and limit.details["answer"] == Feedback.TOO_DRY) and (
        water is not None and warnings.keeps_drying_out(plant, today)
    ):
        found.append(Finding("drying_out", _pot(plant)))
    found.extend(
        Finding(code, signals[code].details)
        for code in ("low_light", "high_light", "not_fed", "fed_often")
        if code in signals
    )
    point = _watering_point(plant)
    if point:
        found.append(point)
    done = tried.responses(
        plant,
        {finding.code: finding.details.get("answer") for finding in found},
        water,
        _checkable(water, checked.unchecked),
    )
    found = [
        replace(finding, tried=done.tried.get(finding.code))
        for finding in found
        if finding.code not in done.put_aside
    ]
    found.extend(
        Finding(code, tried=result, still_true=False) for code, result in done.no_longer.items()
    )
    found.sort(key=lambda finding: ORDER.index(finding.code))
    return Findings(found, soil_answers(water))


def _checkable(water: CareSchedule | None, unchecked: list[str]) -> set[str]:
    """The findings that could be worked out now, true or not: those about watering need a
    watering schedule (one Sunfleck predicts, for timing that can't fix it); light and feeding,
    what the symptom guide could check."""
    codes = {"low_light", "high_light", "not_fed", "fed_often"} - set(unchecked)
    if water is not None:
        codes |= {"early_still_wet", "drying_out"}
        if water.mode == ScheduleMode.PREDICTED:
            codes.add("at_limit")
    return codes


def stored_feedback(schedule: CareSchedule) -> dict[str, Any] | None:
    """The soil feedback factor of the prediction in force, as stored (none without answers,
    or for a fixed schedule)."""
    return next((f for f in schedule.factors if f.get("code") == "feedback"), None)


def soil_answers(schedule: CareSchedule | None) -> int:
    """How many soil answers its watering has learned from (of the last `FEEDBACK_MEMORY`)."""
    factor = stored_feedback(schedule) if schedule else None
    if factor is None:
        return 0
    return sum(int(factor["details"].get(answer, 0)) for answer in Feedback.values)


def _at_limit(schedule: CareSchedule, today: date) -> Finding | None:
    limit = _limit(schedule)
    if limit is None:
        return None
    events = list(
        care_for(schedule)
        .exclude(feedback="")
        .order_by("-performed_at", "-pk")
        .only("performed_at", "feedback")[:LIMIT_ANSWERS]
    )
    return _limit_finding(limit, events, plant_zone(schedule.plant), today)


def _limit(schedule: CareSchedule) -> tuple[str, float] | None:
    """The answer that put the soil feedback at its limit, and the limit, if it's there."""
    if schedule.mode != ScheduleMode.PREDICTED:
        return None
    factor = stored_feedback(schedule)
    if factor is None:
        return None
    multiplier = float(factor["multiplier"])
    low, high = FEEDBACK_LIMITS
    if multiplier <= low + AT_LIMIT_WITHIN:
        return Feedback.TOO_DRY, low
    if multiplier >= high - AT_LIMIT_WITHIN:
        return Feedback.STILL_WET, high
    return None


def _limit_finding(
    limit: tuple[str, float], events: Sequence[CareEvent], zone: ZoneInfo, today: date
) -> Finding | None:
    """At the limit, from the last `LIMIT_ANSWERS` soil answers, newest first."""
    if not events:
        return None
    answer, value = limit
    latest = events[0].performed_at.astimezone(zone).date()
    matching = sum(1 for event in events if event.feedback == answer)
    if (today - latest).days > RECENT_DAYS or matching < LIMIT_MATCHING:
        return None
    return Finding(
        "at_limit",
        {"answer": str(answer), "count": matching, "of": len(events), "limit": value},
    )


def _pot(plant: Plant) -> dict[str, Any]:
    """What's known about its pot, for "keeps drying out"."""
    return {
        "pot_diameter_cm": plant.container_diameter_cm,
        "pot_material": plant.container_material or None,
    }


def _watering_point(plant: Plant) -> Finding | None:
    """Good news: its soil sensor has a watering point the answers agree on."""
    sensor = PlantSensor.objects.filter(plant=plant, kind=kinds.SOIL_MOISTURE).first()
    if sensor is None:
        return None
    found = calibration(sensor)
    if found is None or not found.ready or not found.agrees:
        return None
    return Finding(
        "watering_point",
        {"value": found.watering_point, "answers": found.answers, "sensor": sensor.name},
    )


# --- Worth a look -------------------------------------------------------------------------------

# How many plants Looking back names; the count says how many there are in all.
WORTH_A_LOOK = 10
# The findings that can be worked out for every plant at once. The others need each plant's
# history, and are on its page.
HOUSEHOLD_CODES = frozenset({"at_limit", "drying_out", "low_light", "high_light", "not_fed"})


@dataclass(frozen=True)
class PlantWorthALook:
    plant: Plant
    codes: list[str]


def worth_a_look(household: Household) -> list[PlantWorthALook]:
    """The household's plants with something to change, the most important first, then by
    name. Only `HOUSEHOLD_CODES`, with the same rules as on a plant's page, in a few queries
    however many plants there are."""
    schedules, todays = household_schedules(household)
    plants: dict[int, Plant] = {}
    water: dict[int, CareSchedule] = {}
    feed: dict[int, CareSchedule] = {}
    for schedule in schedules:
        plants.setdefault(schedule.plant_id, schedule.plant)
        if schedule.care_type.counts_as_watering:
            water.setdefault(schedule.plant_id, schedule)
        elif schedule.care_type.key == "fertilize":
            feed.setdefault(schedule.plant_id, schedule)
    limits = {
        plant_id: limit
        for plant_id, schedule in water.items()
        if (limit := _limit(schedule)) is not None
    }
    answers = _last_answers(list(limits))
    drying = warnings.drying_out({pid: plants[pid] for pid in water}, todays)
    last_fed = _last_fed(feed)
    aside = tried.put_aside(plants, todays)
    found = []
    for plant_id, plant in plants.items():
        today = todays[plant_id]
        codes = []
        limit = limits.get(plant_id)
        at_limit = limit and _limit_finding(
            limit, answers.get(plant_id, []), plant_zone(plant), today
        )
        if at_limit:
            codes.append("at_limit")
        if plant_id in drying and not (at_limit and limit and limit[0] == Feedback.TOO_DRY):
            codes.append("drying_out")
        light = light_glance(plant, today)
        signal = light_signal(plant, light) if light else None
        if signal:
            codes.append(signal.code)
        feeding = feed.get(plant_id)
        if feeding is not None and feeding.interval_days:
            since = last_fed.get(plant_id, plant.created_at)
            days = (today - since.astimezone(plant_zone(plant)).date()).days
            if not_fed(days, feeding.interval_days):
                codes.append("not_fed")
        codes = [code for code in codes if (plant_id, code) not in aside]
        if codes:
            codes.sort(key=ORDER.index)
            found.append(PlantWorthALook(plant, codes))
    found.sort(
        key=lambda item: (ORDER.index(item.codes[0]), item.plant.nickname.casefold(), item.plant.pk)
    )
    return found


def _last_answers(plant_ids: list[int]) -> dict[int, list[CareEvent]]:
    """Each plant's last `LIMIT_ANSWERS` soil answers when watering, newest first, as
    `care_for` counts them, in one query."""
    if not plant_ids:
        return {}
    events = (
        CareEvent.objects.filter(
            plant_id__in=plant_ids, care_type__counts_as_watering=True, estimated=False
        )
        .exclude(feedback="")
        .only("plant_id", "performed_at", "feedback")
        .order_by("plant_id", "-performed_at", "-pk")
    )
    by_plant: dict[int, list[CareEvent]] = defaultdict(list)
    for event in events:
        if len(by_plant[event.plant_id]) < LIMIT_ANSWERS:
            by_plant[event.plant_id].append(event)
    return by_plant


def _last_fed(feed: dict[int, CareSchedule]) -> dict[int, datetime]:
    """When each plant was last fertilized, as the symptom guide counts it, in one query."""
    if not feed:
        return {}
    return dict(
        CareEvent.objects.filter(
            plant_id__in=list(feed),
            care_type_id__in={schedule.care_type_id for schedule in feed.values()},
            estimated=False,
            skipped=False,
        )
        .values("plant_id")
        .annotate(last=Max("performed_at"))
        .values_list("plant_id", "last")
    )
