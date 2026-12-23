"""Trying what a finding suggests, or putting it aside (the Zinnia plan, decision 5).

- **Put aside:** the finding isn't shown for `PUT_ASIDE_DAYS`, then comes back if it's still
  true, as early warnings do.
- **Tried:** for `FOLLOW_UP_DAYS` the finding shows when it was tried, and for the findings about
  watering, the soil answers since next to the ones before: whether the change helped, in facts,
  never a verdict. It's shown even once the finding is no longer true, so that's seen too.
- **Repotted:** a repotting counts as trying the findings about the pot (keeps drying out, and
  timing that can't fix "too dry"), without asking, from when it was logged. When the answers
  before it kept saying "too dry" and the finding has gone since, it's shown as no longer true,
  as after "I tried this". Worked out when read, never stored. A move to another spot can't be:
  Sunfleck doesn't keep when a plant moved.

"Since" starts when the response was made (or the repotting done), so an answer from earlier that
day counts as before. A finding that can't be checked any more (its schedule was removed, say)
isn't shown as no longer true: nothing says it was fixed.

The latest response for a finding counts; every one is kept (and exported).
"""

from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.db.models import OuterRef, Q, QuerySet, Subquery

from sunfleck.care.models import (
    CareEvent,
    CareSchedule,
    Feedback,
    FindingCode,
    FindingResponse,
    FindingResponseKind,
)
from sunfleck.care.selectors import care_for
from sunfleck.care.warnings import DRYING_ANSWERS
from sunfleck.plants.models import Plant
from sunfleck.plants.time import plant_today, plant_zone

PUT_ASIDE_DAYS = 30
FOLLOW_UP_DAYS = 60
# How many soil answers are compared, before and since.
ANSWERS_COMPARED = 5
# The findings whose outcome shows in the soil answers when watering.
ABOUT_WATERING = frozenset(
    {FindingCode.AT_LIMIT, FindingCode.EARLY_STILL_WET, FindingCode.DRYING_OUT}
)
# The findings a repotting answers. Timing that can't fix "still wet" isn't one: a bigger pot
# holds more water.
ABOUT_THE_POT = frozenset({FindingCode.DRYING_OUT, FindingCode.AT_LIMIT})


@dataclass(frozen=True)
class Answers:
    too_dry: int = 0
    just_right: int = 0
    still_wet: int = 0


@dataclass(frozen=True)
class Tried:
    """When a finding was tried, and for one about watering, the soil answers before and since
    (the last `ANSWERS_COMPARED` of each)."""

    on: date
    note: str = ""
    repotted: bool = False
    before: Answers | None = None
    since: Answers | None = None


@dataclass(frozen=True)
class Responses:
    """What was done about a plant's findings: the codes put aside, the findings tried that
    are still true, and those tried that no longer are (by code)."""

    put_aside: set[str] = field(default_factory=set)
    tried: dict[str, Tried] = field(default_factory=dict)
    no_longer: dict[str, Tried] = field(default_factory=dict)


def responses(
    plant: Plant,
    found: dict[str, str | None],
    water: CareSchedule | None,
    checkable: Iterable[str],
) -> Responses:
    """What was done about the plant's findings. `found`: the codes true now, each with the soil
    answer it's about, if any (for "at the limit"). `checkable`: the codes that could be worked
    out now, true or not; only those can be "no longer" true."""
    today = plant_today(plant)
    zone = plant_zone(plant)
    checkable = set(checkable)
    latest = {response.code: response for response in _latest(Q(plant=plant))}
    put_aside = {
        code
        for code, response in latest.items()
        if response.kind == FindingResponseKind.PUT_ASIDE
        and today < response.on + timedelta(days=PUT_ASIDE_DAYS)
    }
    repotted = _repotted_at(plant, today)
    tried: dict[str, Tried] = {}
    no_longer: dict[str, Tried] = {}
    for code, response in latest.items():
        if response.kind != FindingResponseKind.TRIED:
            continue
        if today >= response.on + timedelta(days=FOLLOW_UP_DAYS):
            continue
        if code not in found and code not in checkable:
            continue
        start = _start(response, zone)
        result = _tried(code, response.on, start, water, note=response.note)
        (tried if code in found else no_longer)[code] = result
    if repotted is None:
        return Responses(put_aside, tried, no_longer)
    repotted_on = repotted.astimezone(zone).date()
    for code in ABOUT_THE_POT:
        answer = found.get(code)
        explicit = latest.get(code)
        if code in tried or code in no_longer or code in put_aside:
            continue
        if explicit is not None and explicit.on >= repotted_on:
            continue
        if code in found and answer != Feedback.STILL_WET:
            tried[code] = _tried(code, repotted_on, repotted, water, repotted=True)
        elif code == FindingCode.DRYING_OUT and code in checkable and code not in found:
            # The repotting worked: the answers before it kept saying "too dry".
            before = _answers_before(water, repotted) if water else []
            if len(before) == DRYING_ANSWERS and set(before) == {Feedback.TOO_DRY}:
                no_longer[code] = _tried(code, repotted_on, repotted, water, repotted=True)
    return Responses(put_aside, tried, no_longer)


def put_aside(plant_ids: Iterable[int], todays: dict[int, date]) -> set[tuple[int, str]]:
    """The findings put aside now, by plant and code, for many plants in one query."""
    latest = _latest(Q(plant_id__in=list(plant_ids))).defer("note")
    return {
        (response.plant_id, response.code)
        for response in latest
        if response.kind == FindingResponseKind.PUT_ASIDE
        and todays[response.plant_id] < response.on + timedelta(days=PUT_ASIDE_DAYS)
    }


def respond(plant: Plant, code: str, kind: str, note: str = "") -> FindingResponse:
    """Try what a finding suggests, or put it aside, today (at the plant)."""
    return FindingResponse.objects.create(
        plant=plant, code=code, kind=kind, on=plant_today(plant), note=note
    )


def bring_back(plant: Plant, code: str) -> None:
    """Undo putting a finding aside: what was done about it before counts again."""
    latest = _latest(Q(plant=plant, code=code)).first()
    if latest is not None and latest.kind == FindingResponseKind.PUT_ASIDE:
        latest.delete()


def _latest(plants: Q) -> QuerySet[FindingResponse]:
    """The latest response for each of these plants' findings, by plant and code: only those
    rows, found with the index on (plant, code, -on), however many were made over the years."""
    newer = FindingResponse.objects.filter(plant=OuterRef("plant"), code=OuterRef("code")).order_by(
        "-on", "-pk"
    )
    return FindingResponse.objects.filter(plants).filter(pk=Subquery(newer.values("pk")[:1]))


def _repotted_at(plant: Plant, today: date) -> datetime | None:
    """When it was last repotted, if that's in the last `FOLLOW_UP_DAYS`."""
    last = (
        CareEvent.objects.filter(
            plant=plant, care_type__key="repot", skipped=False, estimated=False
        )
        .order_by("-performed_at")
        .values_list("performed_at", flat=True)
        .first()
    )
    if last is None:
        return None
    day = last.astimezone(plant_zone(plant)).date()
    return last if today - day < timedelta(days=FOLLOW_UP_DAYS) else None


def _start(response: FindingResponse, zone: ZoneInfo) -> datetime:
    """When "since" starts for a response: when it was made, if that was on its day (in the
    app, today); otherwise, as for one imported, the start of its day."""
    made = response.created_at.astimezone(zone)
    if made.date() == response.on:
        return made
    return datetime.combine(response.on, time.min, tzinfo=zone)


def _answers_before(water: CareSchedule, start: datetime) -> list[str]:
    """The last few soil answers before `start`, newest first."""
    return list(
        care_for(water)
        .exclude(feedback="")
        .filter(performed_at__lt=start)
        .order_by("-performed_at", "-pk")
        .values_list("feedback", flat=True)[:DRYING_ANSWERS]
    )


def _tried(
    code: str,
    on: date,
    start: datetime,
    water: CareSchedule | None,
    *,
    note: str = "",
    repotted: bool = False,
) -> Tried:
    if water is None or code not in ABOUT_WATERING:
        return Tried(on, note, repotted)
    answers = care_for(water).exclude(feedback="").order_by("-performed_at", "-pk")
    before = answers.filter(performed_at__lt=start).values_list("feedback", flat=True)
    since = answers.filter(performed_at__gte=start).values_list("feedback", flat=True)
    return Tried(
        on,
        note,
        repotted,
        before=_count(before[:ANSWERS_COMPARED]),
        since=_count(since[:ANSWERS_COMPARED]),
    )


def _count(feedback: Iterable[str]) -> Answers:
    given = list(feedback)
    return Answers(
        given.count(Feedback.TOO_DRY),
        given.count(Feedback.JUST_RIGHT),
        given.count(Feedback.STILL_WET),
    )
