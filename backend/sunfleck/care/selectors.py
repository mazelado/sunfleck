"""Read queries for care data."""

import itertools
import math
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import TYPE_CHECKING, Any, Literal, TypedDict

from django.db.models import Count, Max, OuterRef, Q, QuerySet, Subquery

from sunfleck.accounts.models import Household
from sunfleck.care.models import (
    CareEvent,
    CareSchedule,
    Feedback,
    ScheduleAdjustment,
    ScheduleMode,
)
from sunfleck.places.time import household_zone_name, zone_named
from sunfleck.plants.models import Photo, Plant
from sunfleck.plants.time import plant_zone

TimelineKind = Literal["care", "photo"]
# Items are ordered newest first by (time, kind, id); at the same moment, care comes first.
KIND_RANK: dict[TimelineKind, int] = {"photo": 0, "care": 1}


@dataclass(frozen=True)
class TimelineItem:
    at: datetime
    kind: TimelineKind
    pk: int
    care_event: CareEvent | None = None
    photo: Photo | None = None

    @property
    def cursor(self) -> str:
        """Where the next page starts: just after this item."""
        return f"{self.at.isoformat()}~{self.kind}~{self.pk}"

    def sort_key(self) -> tuple[datetime, int, int]:
        return (self.at, KIND_RANK[self.kind], self.pk)


@dataclass(frozen=True)
class Cursor:
    at: datetime
    kind: TimelineKind
    pk: int


def parse_cursor(value: str) -> Cursor:
    """Read a cursor returned by `plant_timeline`.

    Raises:
        ValueError: If `value` isn't one.
    """
    at, kind, pk = value.split("~")
    if kind not in KIND_RANK:
        raise ValueError(f"Unknown kind: {kind}")
    parsed = datetime.fromisoformat(at)
    if parsed.tzinfo is None:
        raise ValueError("Cursor time has no time zone")
    return Cursor(parsed, kind, int(pk))


def _older_than(cursor: Cursor | None, kind: TimelineKind, time_field: str) -> Q:
    """Items of `kind` that come after `cursor` in the timeline's order."""
    if cursor is None:
        return Q()
    rank, cursor_rank = KIND_RANK[kind], KIND_RANK[cursor.kind]
    if rank < cursor_rank:
        return Q(**{f"{time_field}__lte": cursor.at})
    if rank > cursor_rank:
        return Q(**{f"{time_field}__lt": cursor.at})
    return Q(**{f"{time_field}__lt": cursor.at}) | Q(**{time_field: cursor.at, "pk__lt": cursor.pk})


def plant_timeline(
    plant: Plant, before: Cursor | None = None, limit: int = 30
) -> tuple[list[TimelineItem], str | None]:
    """The plant's care events and photos, newest first, and the cursor for the next page
    (None on the last page)."""
    events = (
        plant.care_events.select_related("care_type", "performed_by", "fertilizer")
        .filter(_older_than(before, "care", "performed_at"))
        .order_by("-performed_at", "-id")[: limit + 1]
    )
    photos = plant.photos.filter(_older_than(before, "photo", "taken_at")).order_by(
        "-taken_at", "-id"
    )[: limit + 1]
    items = [
        TimelineItem(event.performed_at, "care", event.pk, care_event=event) for event in events
    ]
    items += [TimelineItem(photo.taken_at, "photo", photo.pk, photo=photo) for photo in photos]
    items.sort(key=TimelineItem.sort_key, reverse=True)
    page = items[:limit]
    return page, (page[-1].cursor if len(items) > limit else None)


def care_for(schedule: CareSchedule) -> QuerySet[CareEvent]:
    """The care given for a schedule: any kind of watering for a watering schedule, as for
    predictions. Care estimated when the plant was added is left out: no one did it on a day."""
    care_type = schedule.care_type
    same_care = (
        Q(care_type__counts_as_watering=True)
        if care_type.counts_as_watering
        else Q(care_type=care_type)
    )
    return CareEvent.objects.filter(same_care, plant_id=schedule.plant_id, estimated=False)


@dataclass(frozen=True)
class HistoryEntry:
    """Care given for a schedule, next to what was predicted when it was given."""

    event: CareEvent
    done_on: date
    # The prediction in force just before the care was done: whether there was one, when it
    # said the care was due (None while resting), and how many days apart it said.
    predicted: bool
    predicted_due: date | None
    predicted_interval_days: int | None

    @property
    def days_from_due(self) -> int | None:
        """Days after the predicted due date (negative: before it); None without one."""
        if self.predicted_due is None:
            return None
        return (self.done_on - self.predicted_due).days


class _Prediction(TypedDict):
    """What `_with_prediction` adds to each care event."""

    prediction_id: int | None
    predicted_due: date | None
    predicted_interval_days: int | None


if TYPE_CHECKING:
    from django_stubs_ext import WithAnnotations

    _Predicted = WithAnnotations[CareEvent, _Prediction]


def _with_prediction(events: QuerySet[CareEvent], schedule: Any) -> "QuerySet[_Predicted]":
    """`events` with the prediction in force just before each was done, for `schedule` (one,
    or an `OuterRef` to each event's own): its id, due date and interval.

    The prediction is the latest one made before the care was done, so care logged late, or
    imported, is still compared with what Sunfleck said at the time.
    """
    before = ScheduleAdjustment.objects.filter(
        schedule=schedule, calculated_at__lt=OuterRef("performed_at")
    ).order_by("-calculated_at", "-pk")
    return events.annotate(
        prediction_id=Subquery(before.values("pk")[:1]),
        predicted_due=Subquery(before.values("next_due")[:1]),
        predicted_interval_days=Subquery(before.values("interval_days")[:1]),
    )


def _entry(event: "_Predicted", done_on: date) -> HistoryEntry:
    """A history entry from an event annotated by `_with_prediction`."""
    return HistoryEntry(
        event=event,
        done_on=done_on,
        predicted=event.prediction_id is not None,
        predicted_due=event.predicted_due,
        predicted_interval_days=event.predicted_interval_days,
    )


def schedule_history(schedule: CareSchedule, limit: int = 20) -> list[HistoryEntry]:
    """The care given for this schedule, newest first, each with the prediction in force just
    before it was done (see `_with_prediction`).

    Any kind of watering counts for a watering schedule, as for predictions. Care estimated
    when the plant was added is left out: no one did it on a day to compare.
    """
    events = _with_prediction(
        care_for(schedule).select_related("care_type", "performed_by", "fertilizer"), schedule
    ).order_by("-performed_at", "-pk")[:limit]
    zone = plant_zone(schedule.plant)
    return [_entry(event, event.performed_at.astimezone(zone).date()) for event in events]


@dataclass(frozen=True)
class ScheduledCare:
    """Care done for a schedule, next to the prediction in force just before it: the plain
    facts a report counts, without the care event itself (there can be thousands)."""

    plant_id: int
    schedule_id: int
    done_on: date
    skipped: bool
    feedback: str
    predicted_due: date | None
    predicted_interval_days: int | None

    @property
    def days_from_due(self) -> int | None:
        """Days after the predicted due date (negative: before it); None without one."""
        if self.predicted_due is None:
            return None
        return (self.done_on - self.predicted_due).days


def household_care_history(household: Household, since: date, until: date) -> list[ScheduledCare]:
    """The household's care done from `since` to `until` (days where each plant grows) that
    belongs to a schedule, oldest first, each with the prediction in force just before it.

    As for one schedule's history: any kind of watering belongs to a watering schedule, and
    estimated care is left out. Care with no schedule (a one-off pruning) isn't here. One
    query however many plants, found through the index on a schedule's predictions by time,
    and read as plain values: a year of a large household is over ten thousand rows.
    """
    # The plant's schedule for this care: the same care type, or any watering for a watering
    # schedule. A plant has one schedule per care type; with two kinds of watering scheduled
    # (rare), a watering is compared with the older schedule.
    same_care = Q(care_type=OuterRef("care_type")) | (
        Q(care_type__counts_as_watering=True)
        & Q(care_type__counts_as_watering=OuterRef("care_type__counts_as_watering"))
    )
    schedule = CareSchedule.objects.filter(same_care, plant=OuterRef("plant")).order_by("pk")
    # A day either side, for plants whose day starts before or after UTC's.
    start = datetime.combine(since - timedelta(days=1), time.min, tzinfo=UTC)
    end = datetime.combine(until + timedelta(days=2), time.min, tzinfo=UTC)
    events = (
        CareEvent.objects.filter(
            plant__household=household,
            estimated=False,
            performed_at__gte=start,
            performed_at__lt=end,
        )
        .annotate(matched_schedule=Subquery(schedule.values("pk")[:1]))
        .filter(matched_schedule__isnull=False)
    )
    rows = (
        _with_prediction(events, OuterRef("matched_schedule"))
        .order_by("performed_at", "pk")
        .values_list(
            "plant_id",
            "matched_schedule",
            "performed_at",
            "skipped",
            "feedback",
            "predicted_due",
            "predicted_interval_days",
            "plant__location__site__timezone",
        )
    )
    entries = []
    for plant_id, schedule_id, performed_at, skipped, feedback, due, interval, zone in rows:
        # A plant without a location grows in its household's zone.
        zone = zone or household_zone_name(household.pk)
        done_on = performed_at.astimezone(zone_named(zone)).date()
        if since <= done_on <= until:
            entries.append(
                ScheduledCare(plant_id, schedule_id, done_on, skipped, feedback, due, interval)
            )
    return entries


# A change of interval worth explaining: smaller ones come and go with the weather.
MIN_INTERVAL_CHANGE_DAYS = 2
# How many of a schedule's latest predictions are searched for its last change of interval.
# Predictions change most days with the weather, so this is about the last month or two; a
# change older than that has nearly always had the care logged since.
CHANGE_SEARCH = 60


@dataclass(frozen=True)
class FactorChange:
    """The factor that moved an interval most, as stored before and after the change (none
    before: it's new; none after: it no longer applies)."""

    code: str
    before: dict[str, Any] | None
    after: dict[str, Any] | None


@dataclass(frozen=True)
class IntervalChange:
    """A schedule's interval moved: from how many days to how many, on which day (at the
    plant), and mostly because of what."""

    from_days: int
    to_days: int
    changed_on: date
    factor: FactorChange | None


def interval_change(schedule: CareSchedule) -> IntervalChange | None:
    """The last change of a predicted schedule's interval, to explain on its card once: none
    if it moved by less than MIN_INTERVAL_CHANGE_DAYS, if the care has been logged since, or
    if the interval was or is paused (a resting season, which Why? explains already).

    It compares the last two predictions with different intervals (`ScheduleAdjustment`s): a
    change of the due date alone isn't one.
    """
    current = schedule.interval_days
    if schedule.mode == ScheduleMode.FIXED or current is None:
        return None
    predictions = list(
        ScheduleAdjustment.objects.filter(schedule=schedule)
        .order_by("-calculated_at", "-pk")
        .values("calculated_at", "interval_days", "factors")[:CHANGE_SEARCH]
    )
    # The newest prediction with another interval: the last one before the change.
    since = next((i for i, row in enumerate(predictions) if row["interval_days"] != current), None)
    if not since:  # none differs, or the latest isn't the current interval
        return None
    before, after = predictions[since], predictions[since - 1]
    previous = before["interval_days"]
    if previous is None or abs(current - previous) < MIN_INTERVAL_CHANGE_DAYS:
        return None
    last_done = care_for(schedule).aggregate(last=Max("performed_at"))["last"]
    if last_done is not None and last_done >= after["calculated_at"]:
        return None
    return IntervalChange(
        from_days=previous,
        to_days=current,
        changed_on=after["calculated_at"].astimezone(plant_zone(schedule.plant)).date(),
        factor=_moved_most(before["factors"], after["factors"], longer=current > previous),
    )


# "Show how Sunfleck learns": how many interval changes it lists, newest first, and how many of
# the latest predictions are searched for them.
LEARNING_CHANGES = 5
LEARNING_SEARCH = 400


def interval_changes(schedule: CareSchedule) -> list[IntervalChange]:
    """A predicted schedule's last few interval changes, newest first, each with the factor
    that moved it most. Unlike `interval_change` (the card's note), every change counts, of
    any size and whether or not the care was done since, but not a pause (a resting season)."""
    if schedule.mode == ScheduleMode.FIXED:
        return []
    predictions = list(
        ScheduleAdjustment.objects.filter(schedule=schedule)
        .order_by("-calculated_at", "-pk")
        .values("calculated_at", "interval_days", "factors")[:LEARNING_SEARCH]
    )
    zone = plant_zone(schedule.plant)
    changes: list[IntervalChange] = []
    for after, before in itertools.pairwise(predictions):
        old, new = before["interval_days"], after["interval_days"]
        if old is None or new is None or old == new:
            continue
        changes.append(
            IntervalChange(
                from_days=old,
                to_days=new,
                changed_on=after["calculated_at"].astimezone(zone).date(),
                factor=_moved_most(before["factors"], after["factors"], longer=new > old),
            )
        )
        if len(changes) == LEARNING_CHANGES:
            break
    return changes


def _effect(code: str, before: dict[str, Any] | None, after: dict[str, Any] | None) -> float:
    """How much a factor's change alone changed the interval, as a ratio (2: twice as long).
    The season's is its base days; the others', their multiplier (1 when missing)."""
    if code == "season":
        if before is None or after is None:
            return 1.0
        old = before.get("details", {}).get("days")
        new = after.get("details", {}).get("days")
        return new / old if isinstance(old, int) and isinstance(new, int) and old > 0 else 1.0
    old_multiplier = float(before.get("multiplier", 1.0)) if before else 1.0
    new_multiplier = float(after.get("multiplier", 1.0)) if after else 1.0
    return new_multiplier / old_multiplier if old_multiplier > 0 else 1.0


def _moved_most(
    before: list[dict[str, Any]], after: list[dict[str, Any]], *, longer: bool
) -> FactorChange | None:
    """The factor whose change moved the interval most in the direction it went; none if no
    factor did (e.g. a limit, or a plugin's factor that's gone)."""
    old = {factor["code"]: factor for factor in before}
    new = {factor["code"]: factor for factor in after}
    best: FactorChange | None = None
    biggest = 0.0
    for code in sorted(old.keys() | new.keys()):
        ratio = _effect(code, old.get(code), new.get(code))
        if ratio <= 0 or ratio == 1 or (ratio > 1) != longer:
            continue
        size = abs(math.log(ratio))
        if size > biggest:
            best, biggest = FactorChange(code, old.get(code), new.get(code)), size
    return best


# How far back the soil summary looks, and so how long each of its two periods is.
SOIL_PERIOD_DAYS = 90


@dataclass(frozen=True)
class SoilCounts:
    """How the soil was at the waterings from `since` to `until` (days at the plant)."""

    since: date
    until: date
    too_dry: int
    just_right: int
    still_wet: int

    @property
    def answers(self) -> int:
        return self.too_dry + self.just_right + self.still_wet


def soil_summary(schedule: CareSchedule, today: date) -> tuple[SoilCounts, SoilCounts]:
    """How often the soil was too dry, just right or still wet when watering, in the last
    `SOIL_PERIOD_DAYS` days and in the same length of time before: how well the watering
    predictions fit this plant, and whether that's getting better.

    It counts the "How was the soil?" answers, including from waterings skipped because the
    soil was still wet.
    """
    zone = plant_zone(schedule.plant)
    periods = []
    for back in (0, 1):
        until = today - timedelta(days=SOIL_PERIOD_DAYS * back)
        since = until - timedelta(days=SOIL_PERIOD_DAYS - 1)
        start = datetime.combine(since, time.min, tzinfo=zone)
        end = datetime.combine(until + timedelta(days=1), time.min, tzinfo=zone)
        counts = (
            care_for(schedule)
            .filter(performed_at__gte=start, performed_at__lt=end)
            .aggregate(
                **{
                    answer: Count("pk", filter=Q(feedback=answer))
                    for answer in (Feedback.TOO_DRY, Feedback.JUST_RIGHT, Feedback.STILL_WET)
                }
            )
        )
        periods.append(
            SoilCounts(
                since,
                until,
                too_dry=counts[Feedback.TOO_DRY],
                just_right=counts[Feedback.JUST_RIGHT],
                still_wet=counts[Feedback.STILL_WET],
            )
        )
    recent, earlier = periods
    return recent, earlier


def last_fertilizing(plant: Plant) -> CareEvent | None:
    """The last time the plant was fertilized with a fertilizer or a strength recorded, for
    what to use next time."""
    return (
        plant.care_events.filter(care_type__household=None, care_type__key="fertilize")
        .filter(skipped=False)
        .filter(Q(fertilizer__isnull=False) | ~Q(strength=""))
        .select_related("fertilizer")
        .order_by("-performed_at", "-id")
        .first()
    )
