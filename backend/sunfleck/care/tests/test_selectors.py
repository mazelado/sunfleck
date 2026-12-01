import io
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest

from sunfleck.care import selectors
from sunfleck.care.models import CareSchedule, CareType, ScheduleAdjustment, ScheduleMode
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants import services as plant_services
from sunfleck.plants.models import Photo, Plant
from sunfleck.plants.tests.factories import PlantFactory, image_bytes

START = datetime(2026, 5, 1, 9, tzinfo=UTC)


def _photo(plant: Plant, at: datetime) -> Photo:
    data = image_bytes()
    return plant_services.add_photo(plant, io.BytesIO(data), len(data), taken_at=at)


def _all_pages(plant: Plant, limit: int) -> list[tuple[str, int]]:
    seen: list[tuple[str, int]] = []
    cursor = None
    while True:
        items, next_cursor = selectors.plant_timeline(plant, cursor, limit)
        seen += [(item.kind, item.pk) for item in items]
        if next_cursor is None:
            return seen
        cursor = selectors.parse_cursor(next_cursor)


@pytest.mark.django_db
def test_timeline_mixes_care_and_photos_newest_first() -> None:
    plant = PlantFactory.create()
    watered = CareEventFactory.create(plant=plant, performed_at=START)
    photo = _photo(plant, START + timedelta(days=1))
    fertilized = CareEventFactory.create(plant=plant, performed_at=START + timedelta(days=2))

    items, next_cursor = selectors.plant_timeline(plant)

    assert [(item.kind, item.pk) for item in items] == [
        ("care", fertilized.pk),
        ("photo", photo.pk),
        ("care", watered.pk),
    ]
    assert next_cursor is None


@pytest.mark.django_db
@pytest.mark.parametrize("limit", [1, 2, 3, 5])
def test_paging_neither_skips_nor_repeats_items_at_the_same_moment(limit: int) -> None:
    plant = PlantFactory.create()
    # Several items share timestamps, the hardest case for paging by time.
    events = [CareEventFactory.create(plant=plant, performed_at=START) for _ in range(3)]
    photos = [_photo(plant, START) for _ in range(2)]
    older = CareEventFactory.create(plant=plant, performed_at=START - timedelta(hours=1))

    seen = _all_pages(plant, limit)

    expected = [("care", e.pk) for e in reversed(events)] + [
        ("photo", p.pk) for p in reversed(photos)
    ]
    assert seen == [*expected, ("care", older.pk)]


@pytest.mark.parametrize("value", ["nonsense", "2026-05-01T09:00:00~note~1", "2026-05-01~care~1"])
def test_invalid_cursors_are_refused(value: str) -> None:
    with pytest.raises(ValueError, match=r".+"):
        selectors.parse_cursor(value)


# --- A schedule's history, next to what was predicted ------------------------------------------


def _day(day: int, hour: int = 12) -> datetime:
    return datetime(2026, 4, day, hour, tzinfo=UTC)


def _watering_schedule(plant: Plant) -> CareSchedule:
    """A watering schedule with no recorded predictions: the tests add their own."""
    return CareSchedule.objects.create(
        plant=plant, care_type=builtin("water"), started_on=date(2026, 4, 1)
    )


def _predicted(schedule: CareSchedule, at: datetime, due: date | None, days: int | None) -> None:
    ScheduleAdjustment.objects.create(
        schedule=schedule, calculated_at=at, next_due=due, interval_days=days
    )


def _history(schedule: CareSchedule, limit: int = 20) -> list[tuple[date, date | None, int | None]]:
    return [
        (entry.done_on, entry.predicted_due, entry.days_from_due)
        for entry in selectors.schedule_history(schedule, limit)
    ]


@pytest.mark.django_db
def test_care_is_compared_with_the_prediction_made_before_it() -> None:
    plant = PlantFactory.create()
    schedule = _watering_schedule(plant)
    _predicted(schedule, _day(1), date(2026, 4, 8), 7)
    _predicted(schedule, _day(5), date(2026, 4, 9), 8)  # the weather changed
    CareEventFactory.create(plant=plant, performed_at=_day(3))  # early, before the change
    _predicted(schedule, _day(10, 13), date(2026, 4, 18), 8)  # made by logging the next one
    CareEventFactory.create(plant=plant, performed_at=_day(10))

    assert _history(schedule) == [
        (date(2026, 4, 10), date(2026, 4, 9), 1),
        (date(2026, 4, 3), date(2026, 4, 8), -5),
    ]


@pytest.mark.django_db
def test_care_with_no_prediction_before_it_has_nothing_to_compare() -> None:
    plant = PlantFactory.create()
    schedule = _watering_schedule(plant)
    CareEventFactory.create(plant=plant, performed_at=_day(2))
    _predicted(schedule, _day(2, 13), date(2026, 4, 9), 7)

    (entry,) = selectors.schedule_history(schedule)

    assert (entry.predicted, entry.predicted_due, entry.days_from_due) == (False, None, None)


@pytest.mark.django_db
def test_care_while_resting_had_a_prediction_but_no_due_date() -> None:
    plant = PlantFactory.create()
    schedule = _watering_schedule(plant)
    _predicted(schedule, _day(1), None, None)
    CareEventFactory.create(plant=plant, performed_at=_day(3))

    (entry,) = selectors.schedule_history(schedule)

    assert (entry.predicted, entry.predicted_due, entry.days_from_due) == (True, None, None)


@pytest.mark.django_db
def test_history_has_every_kind_of_watering_but_not_estimated_or_other_care() -> None:
    plant = PlantFactory.create()
    schedule = _watering_schedule(plant)
    soak = CareType.objects.create(household=plant.household, name="Soak", counts_as_watering=True)
    CareEventFactory.create(plant=plant, performed_at=_day(1), estimated=True)
    CareEventFactory.create(plant=plant, performed_at=_day(2), care_type=builtin("fertilize"))
    watered = CareEventFactory.create(plant=plant, performed_at=_day(3))
    soaked = CareEventFactory.create(plant=plant, performed_at=_day(4), care_type=soak)
    skipped = CareEventFactory.create(plant=plant, performed_at=_day(5), skipped=True)

    entries = selectors.schedule_history(schedule)

    assert [entry.event for entry in entries] == [skipped, soaked, watered]


@pytest.mark.django_db
def test_history_is_newest_first_up_to_the_limit() -> None:
    plant = PlantFactory.create()
    schedule = _watering_schedule(plant)
    for day in (1, 3, 5, 7):
        CareEventFactory.create(plant=plant, performed_at=_day(day))

    assert [done for done, _, _ in _history(schedule, limit=2)] == [
        date(2026, 4, 7),
        date(2026, 4, 5),
    ]


@pytest.mark.django_db
def test_the_day_care_was_done_is_the_day_where_the_plant_grows() -> None:
    plant = PlantFactory.create(location=LocationFactory.create())  # in Amsterdam
    schedule = _watering_schedule(plant)
    _predicted(schedule, _day(1), date(2026, 4, 4), 3)
    CareEventFactory.create(plant=plant, performed_at=_day(3, 23))  # 01:00 on the 4th there

    assert _history(schedule) == [(date(2026, 4, 4), date(2026, 4, 4), 0)]


# --- How often the soil was just right ----------------------------------------------------------

TODAY = date(2026, 6, 30)


def _answer(plant: Plant, on: date, feedback: str, **fields: object) -> None:
    CareEventFactory.create(
        plant=plant,
        performed_at=datetime.combine(on, datetime.min.time(), tzinfo=UTC) + timedelta(hours=12),
        feedback=feedback,
        **fields,
    )


def _counts(counts: selectors.SoilCounts) -> tuple[date, date, int, int, int]:
    return (counts.since, counts.until, counts.too_dry, counts.just_right, counts.still_wet)


@pytest.mark.django_db
def test_the_soil_summary_counts_answers_in_the_last_90_days_and_the_90_before() -> None:
    plant = PlantFactory.create()
    schedule = _watering_schedule(plant)
    _answer(plant, TODAY, "just_right")
    _answer(plant, TODAY - timedelta(days=89), "too_dry")  # the first day of the last 90
    _answer(plant, TODAY - timedelta(days=90), "still_wet")  # the last day of the 90 before
    _answer(plant, TODAY - timedelta(days=179), "just_right")
    _answer(plant, TODAY - timedelta(days=180), "too_dry")  # too long ago
    CareEventFactory.create(plant=plant, performed_at=_day(20))  # no answer

    recent, earlier = selectors.soil_summary(schedule, TODAY)

    assert _counts(recent) == (date(2026, 4, 2), TODAY, 1, 1, 0)
    assert _counts(earlier) == (date(2026, 1, 2), date(2026, 4, 1), 0, 1, 1)
    assert (recent.answers, earlier.answers) == (2, 2)


@pytest.mark.django_db
def test_the_soil_summary_counts_skipped_waterings_but_not_estimated_or_other_care() -> None:
    plant = PlantFactory.create()
    schedule = _watering_schedule(plant)
    _answer(plant, TODAY, "still_wet", skipped=True)  # checked, and it didn't need water
    _answer(plant, TODAY, "too_dry", estimated=True)
    _answer(plant, TODAY, "too_dry", care_type=builtin("fertilize"))

    recent, _ = selectors.soil_summary(schedule, TODAY)

    assert (recent.too_dry, recent.just_right, recent.still_wet) == (0, 0, 1)


# --- Why a schedule changed ----------------------------------------------------------------------


def _season(season: str, days: int) -> dict[str, Any]:
    return {"code": "season", "multiplier": 1.0, "details": {"season": season, "days": days}}


def _factor(code: str, multiplier: float) -> dict[str, Any]:
    return {"code": code, "multiplier": multiplier, "details": {}}


def _changing(
    plant: Plant, *predictions: tuple[int, int | None, list[dict[str, Any]]]
) -> CareSchedule:
    """A watering schedule whose predictions were made on these April days, with these
    intervals and factors; its interval is the last one's."""
    schedule = _watering_schedule(plant)
    for day, days, factors in predictions:
        ScheduleAdjustment.objects.create(
            schedule=schedule, calculated_at=_day(day), interval_days=days, factors=factors
        )
    schedule.interval_days = predictions[-1][1]
    schedule.save(update_fields=["interval_days"])
    return schedule


@pytest.mark.django_db
def test_a_change_of_interval_says_which_factor_moved_it_most() -> None:
    plant = PlantFactory.create()
    spring = [_season("spring", 7), _factor("light", 1.1)]
    summer = [_season("summer", 5), _factor("light", 1.0)]
    schedule = _changing(plant, (1, 8, spring), (10, 5, summer), (12, 5, summer))

    change = selectors.interval_change(schedule)

    assert change == selectors.IntervalChange(
        from_days=8,
        to_days=5,
        changed_on=date(2026, 4, 10),
        # Summer's base days moved it more (7 → 5) than the light did (1.1 → 1).
        factor=selectors.FactorChange("season", spring[0], summer[0]),
    )


@pytest.mark.django_db
def test_a_factor_that_no_longer_applies_can_be_what_moved_it() -> None:
    plant = PlantFactory.create()
    schedule = _changing(
        plant,
        (1, 4, [_season("summer", 6), _factor("hot_spell", 0.7)]),
        (3, 6, [_season("summer", 6)]),
    )

    change = selectors.interval_change(schedule)

    assert change is not None
    assert change.factor == selectors.FactorChange("hot_spell", _factor("hot_spell", 0.7), None)


@pytest.mark.django_db
def test_only_factors_moving_the_way_the_interval_went_count() -> None:
    plant = PlantFactory.create()
    schedule = _changing(
        plant,
        (1, 10, [_season("autumn", 10), _factor("light", 1.0)]),
        # The light made it a little longer, but the season much shorter.
        (2, 7, [_season("summer", 6), _factor("light", 1.2)]),
    )

    change = selectors.interval_change(schedule)

    assert change is not None
    assert change.factor is not None
    assert change.factor.code == "season"


@pytest.mark.django_db
def test_without_a_factor_that_moved_it_there_is_no_factor() -> None:
    plant = PlantFactory.create()
    same = [_season("spring", 7)]
    schedule = _changing(plant, (1, 7, same), (2, 10, same))

    change = selectors.interval_change(schedule)

    assert change is not None
    assert change.factor is None


@pytest.mark.django_db
@pytest.mark.parametrize(
    "intervals",
    [
        [7, 8],  # by less than 2 days
        [7],  # never changed
        [None, 7],  # from a resting season, which Why? explains
        [7, 10, 10, 10],  # the same change is still the last one
    ],
)
def test_small_or_no_changes_and_resting_have_nothing_to_explain(
    intervals: list[int | None],
) -> None:
    plant = PlantFactory.create()
    predictions = [(day, days, [_season("spring", 7)]) for day, days in enumerate(intervals, 1)]
    schedule = _changing(plant, *predictions)

    change = selectors.interval_change(schedule)

    assert (change is not None) == (intervals == [7, 10, 10, 10])


@pytest.mark.django_db
def test_a_change_is_explained_until_the_care_is_logged() -> None:
    plant = PlantFactory.create()
    schedule = _changing(plant, (1, 7, [_season("spring", 7)]), (5, 10, [_season("summer", 10)]))
    CareEventFactory.create(plant=plant, care_type=builtin("water"), performed_at=_day(4))
    assert selectors.interval_change(schedule) is not None

    CareEventFactory.create(plant=plant, care_type=builtin("water"), performed_at=_day(6))

    assert selectors.interval_change(schedule) is None


@pytest.mark.django_db
def test_fixed_schedules_have_no_change_to_explain() -> None:
    plant = PlantFactory.create()
    schedule = _changing(plant, (1, 7, []), (2, 14, []))
    schedule.mode = ScheduleMode.FIXED
    schedule.fixed_interval_days = 14
    schedule.save(update_fields=["mode", "fixed_interval_days"])

    assert selectors.interval_change(schedule) is None
