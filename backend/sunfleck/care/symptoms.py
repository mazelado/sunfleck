"""The symptom guide's signals: facts worked out from a plant's own data, each true or not, that
point to the causes of what's seen on it (the Uvularia content review, "The signals").

Each signal that's true comes with the facts behind it (`details`), so the page can show them:
"2 of the last 3 soil answers were still wet", never just "yes". A signal that can't be worked
out (no soil answers, no light estimate) is left out, and named in `unchecked`.

The thresholds (2 of 3 answers, 60 days, twice the interval) aren't from sources: they're how
Sunfleck decides a pattern is a pattern, as the review says.
"""

import itertools
import statistics
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any

from django.utils import timezone

from sunfleck.care.glance import LightLevel, light_glance
from sunfleck.care.models import CareSchedule, Feedback
from sunfleck.care.punctuality import late_after_days
from sunfleck.care.selectors import HistoryEntry, care_for, schedule_history
from sunfleck.care.warnings import plant_weather
from sunfleck.places.models import LocationKind
from sunfleck.plants.models import Plant, PlantStatus
from sunfleck.plants.time import plant_today, plant_zone
from sunfleck.plugins.types import SiteConditions
from sunfleck.prediction.light import light_verdict
from sunfleck.prediction.seasons import season_of

# Soil answers: at least this many of the last few, the latest this recent.
SOIL_ANSWERS = 3
SOIL_MATCHING = 2
RECENT_DAYS = 60
# Watering earlier or later than suggested: of the waterings in the last RECENT_DAYS, at least
# this many, and more than half of them.
MIN_WATERINGS = 3
NEW_PLANT_DAYS = 28
# Not fed: nothing fertilized for more than this many of its intervals.
NOT_FED_INTERVALS = 2
# Fed often: of the last few fertilizings in the last half year, at least this many early.
FED_LOOKED_AT = 3
FED_EARLY = 2
FED_DAYS = 183
# Humidity from driest to most humid, for the plant's location and its profile.
HUMIDITY_RANK = {"low": 0, "medium": 1, "medium_high": 2, "high": 3}


@dataclass(frozen=True)
class Signal:
    code: str
    details: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class Signals:
    """The plant's true signals, by code, and those that couldn't be worked out."""

    true: dict[str, Signal]
    unchecked: list[str]


def plant_signals(plant: Plant, forecast: SiteConditions | None = None) -> Signals:
    """What the plant's data says now. `forecast`: its site's, if a plugin gives one."""
    today = plant_today(plant)
    found: dict[str, Signal] = {}
    unchecked: list[str] = []
    schedules = list(
        CareSchedule.objects.filter(plant=plant, enabled=True).select_related("care_type")
    )
    water = next((s for s in schedules if s.care_type.counts_as_watering), None)
    feed = next((s for s in schedules if s.care_type.is_fertilizing), None)

    def add(signal: Signal | None, *codes: str, known: bool = True) -> None:
        if not known:
            unchecked.extend(codes)
        elif signal is not None:
            found[signal.code] = signal

    answers = _recent_answers(water, today) if water else []
    for code, answer in (
        ("soil_still_wet", Feedback.STILL_WET),
        ("soil_too_dry", Feedback.TOO_DRY),
    ):
        add(_soil(code, answer, answers), code, known=bool(answers))
    timing = _waterings(water, today) if water else None
    for code in ("watered_often", "watered_late"):
        add(_timing(code, timing), code, known=timing is not None)
    _light(plant, today, add)
    _air(plant, add)
    _temperature(plant, forecast, add)
    add(_new_plant(plant, today), "new_plant")
    _feeding(plant, feed, today, add)
    add(_resting(plant, today), "resting")
    return Signals(found, unchecked)


def _recent_answers(schedule: CareSchedule, today: date) -> list[str]:
    """The last few soil answers when watering, newest first, if the latest is recent."""
    events = list(
        care_for(schedule)
        .exclude(feedback="")
        .order_by("-performed_at", "-pk")
        .only("performed_at", "feedback")[:SOIL_ANSWERS]
    )
    if not events:
        return []
    latest = events[0].performed_at.astimezone(plant_zone(schedule.plant)).date()
    if (today - latest).days > RECENT_DAYS:
        return []
    return [event.feedback for event in events]


def _soil(code: str, answer: str, answers: list[str]) -> Signal | None:
    matching = answers.count(answer)
    if matching < SOIL_MATCHING:
        return None
    return Signal(code, {"count": matching, "of": len(answers)})


@dataclass(frozen=True)
class _Timing:
    every_days: float
    suggested_days: float
    early: int
    late: int
    waterings: int


def _waterings(schedule: CareSchedule, today: date) -> _Timing | None:
    since = today - timedelta(days=RECENT_DAYS)
    entries: list[HistoryEntry] = [
        entry
        for entry in schedule_history(schedule, limit=100)
        if not entry.event.skipped and entry.done_on >= since
    ]
    timed = [e for e in entries if e.predicted_interval_days and e.days_from_due is not None]
    days = sorted({entry.done_on for entry in entries})
    if len(timed) < MIN_WATERINGS or len(days) < 2:
        return None
    gaps = [(later - earlier).days for earlier, later in itertools.pairwise(days)]
    margin = {e.event.pk: late_after_days(e.predicted_interval_days or 1) for e in timed}
    return _Timing(
        every_days=round(statistics.median(gaps), 1),
        suggested_days=round(statistics.median(e.predicted_interval_days or 0 for e in timed), 1),
        early=sum(1 for e in timed if (e.days_from_due or 0) < -margin[e.event.pk]),
        late=sum(1 for e in timed if (e.days_from_due or 0) > margin[e.event.pk]),
        waterings=len(timed),
    )


def _timing(code: str, timing: _Timing | None) -> Signal | None:
    if timing is None:
        return None
    count = timing.early if code == "watered_often" else timing.late
    if count * 2 <= timing.waterings:
        return None
    return Signal(code, {"every_days": timing.every_days, "suggested_days": timing.suggested_days})


def _light(plant: Plant, today: date, add: Any) -> None:
    light = light_glance(plant, today)
    if light is None or plant.effective_care_profile is None:
        add(None, "low_light", "high_light", known=False)
        return
    add(light_signal(plant, light))


def light_signal(plant: Plant, light: LightLevel) -> Signal | None:
    """Less (or more) light at its spot than its care profile likes, from its light at a
    glance. Needs a care profile; the findings use it for many plants at once.

    The profile's range is for spring and autumn, so it moves with the season as its ideal does:
    else a plant could have "enough light" for winter in its Light card, and "too little" here."""
    profile = plant.effective_care_profile
    if profile is None:
        return None
    values = profile.profile["light"]
    details = {"dli": light.dli, "location": plant.location.name if plant.location else ""}
    season = light.ideal / values["dli_ideal"]
    low, high = round(values["dli_min"] * season, 1), round(values["dli_max"] * season, 1)
    verdict = light_verdict(light.dli, light.ideal)
    if light.dli < low and verdict in ("low", "a_bit_low"):
        return Signal("low_light", {**details, "limit": low})
    if light.dli > high and verdict == "bright":
        return Signal("high_light", {**details, "limit": high})
    return None


def _air(plant: Plant, add: Any) -> None:
    profile = plant.effective_care_profile
    location = plant.location
    likes = profile.profile.get("humidity") if profile else None
    if (
        location is None
        or location.kind != LocationKind.INDOOR
        or not location.humidity
        or not likes
    ):
        add(None, "dry_air", known=False)
        return
    if HUMIDITY_RANK[location.humidity] < HUMIDITY_RANK[likes]:
        add(Signal("dry_air", {"location": location.name}))


def _temperature(plant: Plant, forecast: SiteConditions | None, add: Any) -> None:
    """Outside, from the forecast; inside, from the room's lowest and highest temperatures, if
    they were entered."""
    profile = plant.effective_care_profile
    location = plant.location
    temperature = profile.profile.get("temperature_c") if profile else None
    if location is None or not temperature:
        add(None, "cold", "hot", known=False)
        return
    if location.kind == LocationKind.OUTDOOR:
        if forecast is None:
            add(None, "cold", "hot", known=False)
            return
        for warning in plant_weather(plant, forecast):
            add(
                Signal(
                    warning.kind,
                    {
                        "on": warning.on.isoformat() if warning.on else None,
                        "temperature_c": warning.temperature_c,
                        "limit_c": warning.limit_c,
                    },
                )
            )
        return
    low, high = location.temperature_min_c, location.temperature_max_c
    if low is None and high is None:
        add(None, "cold", "hot", known=False)
        return
    if low is not None and low < temperature["min"]:
        add(
            Signal(
                "cold",
                {"temperature_c": low, "limit_c": temperature["min"], "location": location.name},
            )
        )
    if high is not None and high > temperature["max"]:
        add(
            Signal(
                "hot",
                {"temperature_c": high, "limit_c": temperature["max"], "location": location.name},
            )
        )


def _new_plant(plant: Plant, today: date) -> Signal | None:
    if plant.parent_id is not None or plant.propagation_method:
        return None
    arrived = plant.acquired_on or plant.created_at.astimezone(plant_zone(plant)).date()
    days = (today - arrived).days
    return Signal("new_plant", {"days": days}) if 0 <= days < NEW_PLANT_DAYS else None


def _feeding(plant: Plant, feed: CareSchedule | None, today: date, add: Any) -> None:
    if feed is None:
        add(None, "not_fed", "fed_often", known=False)
        return
    events = list(
        care_for(feed).filter(skipped=False).order_by("-performed_at", "-pk")[:FED_LOOKED_AT]
    )
    interval = feed.interval_days
    if interval is not None:
        zone = plant_zone(plant)
        last = events[0].performed_at if events else plant.created_at
        add(not_fed((today - last.astimezone(zone).date()).days, interval))
    since = timezone.now() - timedelta(days=FED_DAYS)
    recent = {event.pk for event in events if event.performed_at >= since}
    history = [e for e in schedule_history(feed, limit=FED_LOOKED_AT) if e.event.pk in recent]
    early = [
        e
        for e in history
        if e.predicted_interval_days
        and e.days_from_due is not None
        and e.days_from_due < -late_after_days(e.predicted_interval_days)
    ]
    if len(early) >= FED_EARLY:
        add(Signal("fed_often", {"count": len(early), "of": len(history)}))


def not_fed(days: int, interval: int) -> Signal | None:
    """Nothing fertilized for more than `NOT_FED_INTERVALS` of its intervals: `days` since it
    last was (or since the plant was added)."""
    if days > NOT_FED_INTERVALS * interval:
        return Signal("not_fed", {"days": days, "suggested_days": interval})
    return None


def _resting(plant: Plant, today: date) -> Signal | None:
    if plant.status == PlantStatus.DORMANT:
        return Signal("resting", {"dormant": True})
    latitude = plant.location.site.latitude if plant.location else None
    if season_of(today, latitude) == "winter":
        return Signal("resting", {"dormant": False})
    return None
