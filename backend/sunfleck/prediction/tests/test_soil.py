"""Today's soil reading, from a calibrated sensor, in the watering prediction."""

from datetime import date, timedelta

from hypothesis import given
from hypothesis import strategies as st

from sunfleck.prediction.engine import (
    Adjustment,
    Conditions,
    Factor,
    History,
    Soil,
    predict_watering,
)
from sunfleck.prediction.tests.test_engine import AROID, codes, factor

WATERED = History(last_done=date(2026, 4, 13), started_on=date(2026, 1, 1))
# AROID in spring, nothing else known: every 7 days, so due on Apr 20.
DUE = date(2026, 4, 20)
MOIST = Soil(value=42.04, watering_point=28)
DRY = Soil(value=24, watering_point=28)


def test_without_a_sensor_the_interval_decides() -> None:
    prediction = predict_watering(AROID, Conditions(), WATERED, DUE)

    assert (prediction.interval_days, prediction.next_due) == (7, DUE)


def test_moist_soil_when_its_due_waits_until_tomorrow() -> None:
    prediction = predict_watering(AROID, Conditions(), WATERED, DUE, soil=MOIST)

    assert prediction.next_due == date(2026, 4, 21)
    assert prediction.interval_days == 7  # the interval stays: only today's date moves
    assert factor(prediction, "soil_moist").details == {"value": 42.0, "watering_point": 28}


def test_moist_soil_overdue_waits_until_tomorrow_too() -> None:
    today = date(2026, 4, 23)

    prediction = predict_watering(AROID, Conditions(), WATERED, today, soil=MOIST)

    assert prediction.next_due == date(2026, 4, 24)


def test_moist_soil_before_its_due_changes_nothing() -> None:
    prediction = predict_watering(AROID, Conditions(), WATERED, date(2026, 4, 17), soil=MOIST)

    assert prediction.next_due == DUE
    assert "soil_moist" not in codes(prediction)


def test_moist_soil_cant_put_it_off_past_double_the_interval() -> None:
    # Watered Apr 13, every 7 days: Apr 27 at the latest, however wet the sensor says it is.
    last_day = date(2026, 4, 26)
    limit = date(2026, 4, 27)

    tomorrow = predict_watering(AROID, Conditions(), WATERED, last_day, soil=MOIST)
    at_limit = predict_watering(AROID, Conditions(), WATERED, limit, soil=MOIST)

    assert tomorrow.next_due == limit
    assert at_limit.next_due == DUE  # due, as the interval says
    assert factor(at_limit, "soil_moist").details["limit_reached"] is True


def test_dry_soil_before_its_due_makes_it_due_now() -> None:
    today = date(2026, 4, 18)

    prediction = predict_watering(AROID, Conditions(), WATERED, today, soil=DRY)

    assert prediction.next_due == today
    assert factor(prediction, "soil_dry").details == {"value": 24, "watering_point": 28}


def test_dry_soil_cant_bring_it_forward_before_half_the_interval() -> None:
    # Watered Apr 13: Apr 17 at the earliest (half of 7 days, rounded).
    prediction = predict_watering(AROID, Conditions(), WATERED, date(2026, 4, 14), soil=DRY)

    assert prediction.next_due == date(2026, 4, 17)
    assert "soil_dry" in codes(prediction)


def test_dry_soil_when_its_due_anyway_says_nothing_more() -> None:
    prediction = predict_watering(AROID, Conditions(), WATERED, DUE, soil=DRY)

    assert prediction.next_due == DUE
    assert "soil_dry" not in codes(prediction)


def test_at_the_watering_point_its_dry_enough() -> None:
    at_point = Soil(value=28, watering_point=28)

    prediction = predict_watering(AROID, Conditions(), WATERED, date(2026, 4, 18), soil=at_point)

    assert prediction.next_due == date(2026, 4, 18)


def test_rain_still_puts_it_off_after_dry_soil() -> None:
    rain = Adjustment(Factor("rain"), not_before=date(2026, 4, 22))

    prediction = predict_watering(
        AROID, Conditions(), WATERED, date(2026, 4, 18), extra=[rain], soil=DRY
    )

    assert prediction.next_due == date(2026, 4, 22)


@given(
    st.integers(min_value=0, max_value=30),
    st.floats(min_value=0, max_value=100),
    st.floats(min_value=0, max_value=100),
)
def test_the_soil_keeps_the_date_within_half_and_double_the_interval(
    days_since: int, value: float, point: float
) -> None:
    today = date(2026, 4, 13) + timedelta(days=days_since)
    without = predict_watering(AROID, Conditions(), WATERED, today)
    prediction = predict_watering(AROID, Conditions(), WATERED, today, soil=Soil(value, point))

    assert prediction.next_due is not None
    assert prediction.next_due >= today or prediction.next_due == without.next_due
    assert date(2026, 4, 17) <= prediction.next_due <= date(2026, 4, 27)
