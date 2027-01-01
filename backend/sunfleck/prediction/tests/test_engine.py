from collections.abc import Mapping
from dataclasses import replace
from datetime import date
from typing import Any

import pytest
from django.conf import settings

from sunfleck.prediction.engine import (
    Adjustment,
    Conditions,
    Factor,
    History,
    Prediction,
    Profile,
    pot_volume_l,
    predict_fertilizing,
    predict_fixed,
    predict_watering,
    soil_water_mm,
    water_use,
)
from sunfleck.prediction.light import GrowLight, Window
from sunfleck.prediction.seasons import Season
from sunfleck.taxonomy.dataset import load_dataset

LONDON = 51.5
SYDNEY = -33.9

AROID = Profile(
    watering_days={Season.SPRING: 7, Season.SUMMER: 6, Season.AUTUMN: 9, Season.WINTER: 12},
    dli_ideal=10,
    temperature_ideal_min=18,
    temperature_ideal_max=27,
    fertilize_days=30,
    fertilize_pause_north=frozenset({11, 12, 1, 2}),
    let_dry="top_third",
    humidity="medium_high",
)
BULB = Profile(
    watering_days={Season.SPRING: 7, Season.SUMMER: None, Season.AUTUMN: 21, Season.WINTER: None},
    dli_ideal=25,
    temperature_ideal_min=5,
    temperature_ideal_max=20,
    fertilize_days=30,
)
CARNIVORE = Profile(
    watering_days=dict.fromkeys(Season, 2),
    dli_ideal=25,
    temperature_ideal_min=18,
    temperature_ideal_max=32,
    fertilize_days=None,
)

SPRING_DAY = date(2026, 4, 15)
LIVING_ROOM = Conditions(indoor=True, latitude=LONDON)
WATERED = History(last_done=date(2026, 4, 13), started_on=date(2026, 1, 1))


def codes(prediction: Prediction) -> list[str]:
    return [factor.code for factor in prediction.factors]


def factor(prediction: Prediction, code: str) -> Factor:
    return next(factor for factor in prediction.factors if factor.code == code)


# --- Watering ---------------------------------------------------------------------------------


def test_the_baseline_is_the_profiles_interval_for_the_season() -> None:
    prediction = predict_watering(AROID, Conditions(), WATERED, SPRING_DAY)

    assert prediction.interval_days == 7
    assert prediction.next_due == date(2026, 4, 20)
    assert prediction.factors[0] == Factor("season", details={"season": "spring", "days": 7})
    assert codes(prediction) == ["season", "no_location", "no_pot_size"]


def test_seasons_follow_the_hemisphere() -> None:
    january = date(2026, 1, 10)
    history = History(last_done=january, started_on=january)

    london = predict_watering(AROID, Conditions(latitude=LONDON), history, january)
    sydney = predict_watering(AROID, Conditions(latitude=SYDNEY), history, january)

    assert london.interval_days == 12  # winter
    assert sydney.interval_days == 6  # summer


def test_until_watering_is_logged_it_counts_from_when_the_routine_started() -> None:
    history = History(last_done=None, started_on=date(2026, 4, 10))

    prediction = predict_watering(AROID, Conditions(), history, SPRING_DAY)

    assert prediction.next_due == date(2026, 4, 17)
    assert factor(prediction, "not_logged").details == {"since": "2026-04-10"}


@pytest.mark.parametrize(
    ("conditions", "interval", "multiplier"),
    [
        # A south window half a metre away gives about the ideal light: no change.
        (Conditions(indoor=True, latitude=LONDON, windows=(Window("S", 50),)), 7, None),
        # Twice the ideal light: waters sooner.
        (Conditions(indoor=True, latitude=LONDON, grow_lights=(GrowLight(20),)), 6, 0.84),
        # A north window two metres away is dim: waters later, by at most a quarter.
        (Conditions(indoor=True, latitude=LONDON, windows=(Window("N", 200),)), 9, 1.25),
        # Outdoors in full sun: much brighter, but waters at most a fifth sooner.
        (Conditions(indoor=False, latitude=LONDON, exposure="full_sun"), 6, 0.8),
    ],
)
def test_light(conditions: Conditions, interval: int, multiplier: float | None) -> None:
    prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY)

    assert prediction.interval_days == interval
    if multiplier is None:
        assert "light" not in codes(prediction)
    else:
        assert factor(prediction, "light").multiplier == pytest.approx(multiplier, abs=0.01)


def test_light_is_explained_with_the_estimate_and_what_the_profile_expects() -> None:
    conditions = Conditions(indoor=True, latitude=LONDON, grow_lights=(GrowLight(20),))

    prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY)

    assert factor(prediction, "light").details == {"dli": 20, "expected": 10}


def test_winter_light_isnt_counted_twice() -> None:
    # The winter interval already allows for darker days: a window that's ideal in spring is
    # still ideal in winter, but a grow light (just as bright all year) counts for more.
    window = Conditions(indoor=True, latitude=LONDON, windows=(Window("S", 50),))
    lamp = Conditions(indoor=True, latitude=LONDON, grow_lights=(GrowLight(10),))
    winter_day = date(2026, 1, 15)
    history = History(winter_day, winter_day)

    by_window = predict_watering(AROID, window, history, winter_day)
    under_lamp = predict_watering(AROID, lamp, history, winter_day)

    assert by_window.interval_days == 12
    assert "light" not in codes(by_window)
    assert under_lamp.interval_days == 10
    assert factor(under_lamp, "light").details == {"dli": 10, "expected": 4.8}


def test_unknown_light_is_mentioned_so_people_can_add_it() -> None:
    indoor = predict_watering(AROID, LIVING_ROOM, WATERED, SPRING_DAY)
    outdoor = predict_watering(AROID, Conditions(indoor=False), WATERED, SPRING_DAY)

    assert factor(indoor, "no_light_info").details == {"indoor": True}
    assert factor(outdoor, "no_light_info").details == {"indoor": False}


def test_a_warm_room_dries_soil_faster() -> None:
    conditions = Conditions(indoor=True, temperature_min_c=24, temperature_max_c=28)

    prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY)

    assert prediction.interval_days == 6
    temperature = factor(prediction, "temperature")
    assert temperature.multiplier == pytest.approx(0.9125)
    assert temperature.details == {"temperature_c": 26, "ideal_min_c": 18, "ideal_max_c": 27}


def test_one_known_temperature_is_enough() -> None:
    conditions = Conditions(indoor=True, temperature_min_c=14.5)

    prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY)

    assert factor(prediction, "temperature").multiplier == pytest.approx(1.2)


def test_outdoor_temperatures_are_left_to_the_weather() -> None:
    conditions = Conditions(indoor=False, temperature_min_c=30)

    prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY)

    assert "temperature" not in codes(prediction)


def test_dry_air_dries_the_soil_sooner_and_damp_air_later() -> None:
    dry = predict_watering(AROID, Conditions(indoor=True, humidity_percent=25), WATERED, SPRING_DAY)
    damp = predict_watering(
        AROID, Conditions(indoor=True, humidity_percent=65), WATERED, SPRING_DAY
    )

    assert factor(dry, "humidity").multiplier == pytest.approx((50 / 75) ** 0.5)
    assert factor(damp, "humidity").multiplier == pytest.approx((50 / 35) ** 0.5)
    assert dry.interval_days == 6
    assert damp.interval_days == 8


def test_humidity_has_its_limits() -> None:
    desert = Conditions(indoor=True, humidity_percent=5)
    steamy = Conditions(indoor=True, humidity_percent=95)

    assert (
        factor(predict_watering(AROID, desert, WATERED, SPRING_DAY), "humidity").multiplier == 0.8
    )
    assert (
        factor(predict_watering(AROID, steamy, WATERED, SPRING_DAY), "humidity").multiplier == 1.2
    )


def test_dry_air_is_flagged_for_plants_that_like_it_humid() -> None:
    conditions = Conditions(indoor=True, humidity_percent=30, humidity_estimated=True)

    aroid = predict_watering(AROID, conditions, WATERED, SPRING_DAY)
    bulb = predict_watering(BULB, conditions, WATERED, SPRING_DAY)

    assert factor(aroid, "humidity").details == {
        "percent": 30,
        "estimated": True,
        "likes_humid": True,
    }
    assert factor(bulb, "humidity").details["likes_humid"] is False


def test_typical_or_unknown_humidity_and_outdoor_air_change_nothing() -> None:
    for conditions in (
        Conditions(indoor=True, humidity_percent=50),
        Conditions(indoor=True),
        Conditions(indoor=False, humidity_percent=20),
    ):
        assert "humidity" not in codes(predict_watering(AROID, conditions, WATERED, SPRING_DAY))


def test_a_small_terracotta_pot_dries_out_faster() -> None:
    conditions = Conditions(pot_diameter_cm=8, pot_material="terracotta")

    prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY)

    assert prediction.interval_days == 5
    assert factor(prediction, "pot_size").details == {"diameter_cm": 8}
    assert factor(prediction, "pot_material").multiplier == 0.85


def test_a_typical_pot_changes_nothing() -> None:
    conditions = Conditions(pot_diameter_cm=15, pot_material="plastic")

    prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY)

    assert "pot_size" not in codes(prediction)
    assert "pot_material" not in codes(prediction)


def test_in_the_ground_the_pot_size_doesnt_matter() -> None:
    conditions = Conditions(pot_diameter_cm=8, pot_material="in_ground")

    prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY)

    assert "pot_size" not in codes(prediction)
    assert prediction.interval_days == 9


def test_a_pots_volume_assumes_a_standard_shape_unless_its_height_is_known() -> None:
    assert pot_volume_l(15) == pytest.approx(2.16, abs=0.01)
    assert pot_volume_l(15, 7) == pytest.approx(1.01, abs=0.01)
    assert pot_volume_l(15, 30) == pytest.approx(2 * pot_volume_l(15))


def test_a_shallow_pot_dries_out_faster_than_a_standard_one_of_the_same_width() -> None:
    standard = predict_watering(AROID, Conditions(pot_diameter_cm=30), WATERED, SPRING_DAY)
    shallow = predict_watering(
        AROID, Conditions(pot_diameter_cm=30, pot_height_cm=10), WATERED, SPRING_DAY
    )

    assert factor(shallow, "pot_size").details == {"diameter_cm": 30, "height_cm": 10}
    assert factor(shallow, "pot_size").multiplier < factor(standard, "pot_size").multiplier


def test_watering_says_how_much_water_a_pot_needs() -> None:
    conditions = Conditions(indoor=True, pot_diameter_cm=15)
    thirsty = Profile(**{**vars(AROID), "let_dry": "keep_moist"})
    dry = Profile(**{**vars(AROID), "let_dry": "completely"})

    amount = factor(predict_watering(thirsty, conditions, WATERED, SPRING_DAY), "water_amount")
    more = factor(predict_watering(dry, conditions, WATERED, SPRING_DAY), "water_amount")

    # A 15 cm pot: the soil that dries (15% or all of its depth), times the water it holds.
    assert amount.multiplier == 1.0
    assert amount.details == {"litres": 0.07, "pot_litres": 2.2, "height_known": False}
    assert more.details["litres"] == 0.31


def test_big_pots_need_more_water_but_not_in_proportion_to_their_volume() -> None:
    dry = Profile(**{**vars(AROID), "let_dry": "completely"})

    def litres(diameter_cm: int) -> float:
        conditions = Conditions(indoor=True, pot_diameter_cm=diameter_cm)
        prediction = predict_watering(dry, conditions, WATERED, SPRING_DAY)
        return float(factor(prediction, "water_amount").details["litres"])

    # A 38 cm (15 in) pot holds 16 times the soil of a 15 cm one, but only the top 10 cm or
    # so dries between waterings: it needs about 6.5 times the water, about 2 L.
    assert litres(38) == 2.02
    assert litres(38) / litres(15) == pytest.approx(6.5, abs=0.1)


def test_in_the_ground_watering_is_a_depth_of_water() -> None:
    in_ground = Conditions(indoor=False, pot_diameter_cm=8, pot_material="in_ground")
    bed = Conditions(indoor=False)

    prediction = predict_watering(AROID, in_ground, WATERED, SPRING_DAY)

    # Every 9 days: 25 mm a week comes to about 30 mm each time.
    assert factor(prediction, "water_amount").details == {"depth_mm": 30, "in_ground": True}
    assert factor(
        predict_watering(CARNIVORE, bed, WATERED, SPRING_DAY), "water_amount"
    ).details == {
        "depth_mm": 10,
        "in_ground": False,
    }


def test_a_raised_bed_dries_sooner_and_its_amount_covers_the_whole_bed() -> None:
    bed = Conditions(indoor=False, pot_material="in_ground", bed_area_m2=3.0)
    raised = replace(bed, raised_bed=True)

    in_ground = predict_watering(AROID, bed, WATERED, SPRING_DAY)
    in_raised = predict_watering(AROID, raised, WATERED, SPRING_DAY)

    assert "raised_bed" not in codes(in_ground)
    assert factor(in_raised, "raised_bed").multiplier == pytest.approx(0.85)
    assert in_raised.interval_days is not None
    assert in_ground.interval_days is not None
    assert in_raised.interval_days < in_ground.interval_days
    # 30 mm on 3 m²: the app shows about 90 litres for the bed.
    assert factor(in_ground, "water_amount").details == {
        "depth_mm": 30,
        "in_ground": True,
        "bed_area_m2": 3.0,
    }
    # A potted plant standing in a raised bed dries like its pot.
    potted = replace(raised, pot_diameter_cm=20, pot_material=None)
    assert "raised_bed" not in codes(predict_watering(AROID, potted, WATERED, SPRING_DAY))


def test_indoors_without_a_pot_size_it_asks_for_one() -> None:
    prediction = predict_watering(AROID, LIVING_ROOM, WATERED, SPRING_DAY)

    assert "no_pot_size" in codes(prediction)
    assert "water_amount" not in codes(prediction)


def test_air_plants_get_no_amount() -> None:
    air_plant = Profile(**{**vars(AROID), "in_soil": False})

    prediction = predict_watering(air_plant, LIVING_ROOM, WATERED, SPRING_DAY)

    assert not {"water_amount", "no_pot_size"} & set(codes(prediction))


def test_feedback_moves_the_interval_a_little_at_a_time() -> None:
    history = History(WATERED.last_done, WATERED.started_on, ["still_wet"] * 3)

    prediction = predict_watering(AROID, Conditions(), history, SPRING_DAY)

    assert prediction.interval_days == 10
    assert factor(prediction, "feedback").details == {
        "too_dry": 0,
        "just_right": 0,
        "still_wet": 3,
    }


def test_feedback_has_limits_and_a_memory() -> None:
    old_wet = ["still_wet"] * 5
    history = History(WATERED.last_done, WATERED.started_on, [*old_wet, *["too_dry"] * 10])

    prediction = predict_watering(AROID, Conditions(), history, SPRING_DAY)

    # Only the last ten answers count, and they shorten the interval by at most 40%.
    assert factor(prediction, "feedback").multiplier == pytest.approx(0.6)
    assert prediction.interval_days == 4


def test_just_right_feedback_keeps_what_was_learned() -> None:
    history = History(WATERED.last_done, WATERED.started_on, ["still_wet", "just_right"])

    prediction = predict_watering(AROID, Conditions(), history, SPRING_DAY)

    assert factor(prediction, "feedback").multiplier == pytest.approx(1.125)


def test_a_dormant_plant_needs_less_water() -> None:
    prediction = predict_watering(AROID, Conditions(dormant=True), WATERED, SPRING_DAY)

    assert prediction.interval_days == 11  # 10.5, rounded up
    assert "dormant" in codes(prediction)


def test_factors_together_stay_within_limits() -> None:
    conditions = Conditions(
        indoor=True,
        latitude=LONDON,
        windows=(Window("N", 300),),
        pot_material="in_ground",
        dormant=True,
    )

    prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY)

    assert prediction.interval_days == 14  # twice the spring interval
    assert factor(prediction, "limit").details == {"min_days": 4, "max_days": 14}


def test_no_watering_in_a_resting_season() -> None:
    prediction = predict_watering(BULB, Conditions(latitude=LONDON), WATERED, date(2026, 7, 10))

    assert prediction.interval_days is None
    assert prediction.next_due == date(2026, 9, 1)
    assert prediction.factors == (
        Factor("rest_season", details={"season": "summer", "resumes_on": "2026-09-01"}),
    )


def test_a_resting_season_can_last_over_new_year() -> None:
    prediction = predict_watering(BULB, Conditions(latitude=LONDON), WATERED, date(2026, 12, 10))

    assert prediction.next_due == date(2027, 3, 1)


def test_watering_due_in_a_resting_season_waits_for_it_to_end() -> None:
    history = History(last_done=date(2026, 5, 28), started_on=date(2026, 3, 1))

    prediction = predict_watering(BULB, Conditions(latitude=LONDON), history, date(2026, 5, 29))

    assert prediction.interval_days == 7
    assert prediction.next_due == date(2026, 9, 1)
    assert factor(prediction, "rest_season_ahead").details == {"resumes_on": "2026-09-01"}


def test_a_profile_that_never_needs_water_has_no_due_date() -> None:
    desert = Profile(dict.fromkeys(Season), 30, 18, 30, None)

    prediction = predict_watering(desert, Conditions(), WATERED, SPRING_DAY)

    assert prediction.interval_days is None
    assert prediction.next_due is None


# --- Fertilizing ------------------------------------------------------------------------------


def test_fertilizing_follows_the_profiles_interval() -> None:
    history = History(last_done=date(2026, 3, 1), started_on=date(2026, 1, 1))

    prediction = predict_fertilizing(AROID, Conditions(latitude=LONDON), history, SPRING_DAY)

    assert prediction.interval_days == 30
    assert prediction.next_due == date(2026, 3, 31)  # overdue
    assert codes(prediction) == ["fertilize_interval", "fertilize_strength"]


def test_fertilizing_waits_out_the_pause_months() -> None:
    history = History(last_done=date(2026, 10, 15), started_on=date(2026, 1, 1))

    prediction = predict_fertilizing(
        AROID, Conditions(latitude=LONDON), history, date(2026, 10, 20)
    )

    assert prediction.next_due == date(2027, 3, 1)
    assert factor(prediction, "fertilize_pause").details == {
        "months": [1, 2, 11, 12],
        "resumes_on": "2027-03-01",
    }


def test_the_pause_months_shift_in_the_southern_hemisphere() -> None:
    history = History(last_done=date(2026, 4, 10), started_on=date(2026, 1, 1))

    prediction = predict_fertilizing(AROID, Conditions(latitude=SYDNEY), history, date(2026, 4, 20))

    assert prediction.next_due == date(2026, 9, 1)
    assert factor(prediction, "fertilize_pause").details["months"] == [5, 6, 7, 8]


def test_overdue_fertilizing_waits_if_the_pause_has_begun() -> None:
    history = History(last_done=date(2026, 9, 1), started_on=date(2026, 1, 1))

    prediction = predict_fertilizing(AROID, Conditions(latitude=LONDON), history, date(2026, 12, 5))

    assert prediction.next_due == date(2027, 3, 1)


def test_fertilizing_says_how_strong_where_the_profile_does() -> None:
    history = History(last_done=date(2026, 3, 1), started_on=date(2026, 1, 1))
    half = replace(AROID, fertilize_strength="half")

    known = predict_fertilizing(half, Conditions(latitude=LONDON), history, SPRING_DAY)
    unknown = predict_fertilizing(AROID, Conditions(latitude=LONDON), history, SPRING_DAY)

    assert factor(known, "fertilize_strength").details == {"strength": "half"}
    # The profile's sources don't say: the app gives general advice instead.
    assert factor(unknown, "fertilize_strength").details == {"strength": None}
    assert known.next_due == unknown.next_due


def test_the_dataset_gives_strength_only_where_its_sources_do() -> None:
    dataset = load_dataset(settings.CARE_DATA_DIR)
    profiles = {key: Profile.from_dataset(profile) for key, profile in dataset.archetypes.items()}

    assert profiles["succulent"].fertilize_strength == "half"
    assert profiles["spring_bulb"].fertilize_strength == "full"
    assert profiles["tropical_aroid"].fertilize_strength is None


def test_a_slow_release_fertilizer_waits_until_it_runs_out() -> None:
    history = History(last_done=date(2026, 4, 1), started_on=date(2026, 1, 1), slow_release_days=84)

    prediction = predict_fertilizing(AROID, Conditions(latitude=LONDON), history, SPRING_DAY)

    # The profile's interval stays how often to feed; only the date moves.
    assert prediction.interval_days == 30
    assert prediction.next_due == date(2026, 6, 24)
    assert factor(prediction, "slow_release").details == {
        "given_on": "2026-04-01",
        "days": 84,
        "runs_out_on": "2026-06-24",
    }


def test_a_short_slow_release_changes_nothing() -> None:
    history = History(last_done=date(2026, 4, 1), started_on=date(2026, 1, 1), slow_release_days=14)

    prediction = predict_fertilizing(AROID, Conditions(latitude=LONDON), history, SPRING_DAY)

    assert prediction.next_due == date(2026, 5, 1)
    assert codes(prediction) == ["fertilize_interval", "fertilize_strength"]


def test_the_pause_months_still_apply_after_slow_release_runs_out() -> None:
    history = History(last_done=date(2026, 9, 1), started_on=date(2026, 1, 1), slow_release_days=84)

    prediction = predict_fertilizing(AROID, Conditions(latitude=LONDON), history, date(2026, 9, 2))

    # It runs out on 24 November, in the pause: fertilizing waits for March.
    assert prediction.next_due == date(2027, 3, 1)
    assert codes(prediction) == [
        "fertilize_interval",
        "fertilize_strength",
        "slow_release",
        "fertilize_pause",
    ]


def test_some_plants_are_never_fertilized() -> None:
    prediction = predict_fertilizing(CARNIVORE, Conditions(), WATERED, SPRING_DAY)

    assert prediction == Prediction(None, None, (Factor("never_fertilize"),))


def test_dormant_plants_arent_fertilized() -> None:
    prediction = predict_fertilizing(AROID, Conditions(dormant=True), WATERED, SPRING_DAY)

    assert prediction.next_due is None
    assert codes(prediction) == ["dormant_no_fertilizer"]


def test_cuttings_arent_fertilized_until_they_have_taken() -> None:
    prediction = predict_fertilizing(AROID, Conditions(propagating=True), WATERED, SPRING_DAY)

    assert prediction.next_due is None
    assert codes(prediction) == ["propagating_no_fertilizer"]


# --- The real dataset -------------------------------------------------------------------------


def test_every_care_profile_in_the_dataset_can_be_read() -> None:
    dataset = load_dataset(settings.CARE_DATA_DIR)

    profiles = {key: Profile.from_dataset(profile) for key, profile in dataset.archetypes.items()}

    # The tests above use the aroid profile as it was before its review (top third dry).
    assert profiles["tropical_aroid"] == replace(AROID, let_dry="top_half")
    assert profiles["bog_carnivore"].fertilize_days is None
    assert not profiles["air_plant"].in_soil


# --- Fixed intervals --------------------------------------------------------------------------


def test_fixed_intervals_count_from_the_last_time() -> None:
    assert predict_fixed(14, WATERED) == Prediction(
        14, date(2026, 4, 27), (Factor("fixed", details={"days": 14}),)
    )


def test_fixed_intervals_count_from_the_start_until_logged() -> None:
    prediction = predict_fixed(14, History(None, date(2026, 4, 1)))

    assert prediction.next_due == date(2026, 4, 15)
    assert codes(prediction) == ["fixed", "not_logged"]


# --- Factors from plugins ---------------------------------------------------------------------


def test_plugin_factors_change_the_interval_within_the_limits() -> None:
    cool = Adjustment(Factor("weather_temperature", 1.2, {"temperature_c": 12}))
    prediction = predict_watering(AROID, Conditions(), WATERED, SPRING_DAY, [cool])

    assert prediction.interval_days == 8
    assert factor(prediction, "weather_temperature").details == {"temperature_c": 12}

    soaked = [Adjustment(Factor("very_cool", 3.0))]
    assert predict_watering(AROID, Conditions(), WATERED, SPRING_DAY, soaked).interval_days == 14


def test_plugins_can_put_watering_off() -> None:
    rain = Adjustment(Factor("rain", details={"mm": 12}), not_before=date(2026, 4, 25))
    drizzle = Adjustment(Factor("rain", details={"mm": 3}), not_before=date(2026, 4, 18))

    put_off = predict_watering(AROID, Conditions(), WATERED, SPRING_DAY, [drizzle, rain])
    already_later = predict_watering(AROID, Conditions(), WATERED, SPRING_DAY, [drizzle])

    assert put_off.next_due == date(2026, 4, 25)
    assert already_later.next_due == date(2026, 4, 20)  # due later than the 18th anyway


def test_plugins_can_give_a_due_date_of_their_own_within_limits() -> None:
    # Watered on the 13th, every 7 days in spring: due on the 20th, within the 17th to 27th.
    def due(*days: date) -> date | None:
        balance = [Adjustment(Factor("water_balance"), due_on=day) for day in days]
        return predict_watering(AROID, Conditions(), WATERED, SPRING_DAY, balance).next_due

    assert due(date(2026, 4, 18)) == date(2026, 4, 18)
    assert due(date(2026, 4, 24), date(2026, 4, 19)) == date(2026, 4, 19)  # the earliest
    assert due(date(2026, 4, 14)) == date(2026, 4, 17)  # at least half the interval
    assert due(date(2026, 5, 30)) == date(2026, 4, 27)  # at most double


def test_a_plugin_can_say_how_much_water_to_give_in_the_ground() -> None:
    in_ground = Conditions(indoor=False, pot_diameter_cm=8, pot_material="in_ground")
    pot = Conditions(indoor=False, pot_diameter_cm=20, pot_height_cm=18)

    def amount(conditions: Conditions, *mm: float) -> Mapping[str, Any]:
        balance = [Adjustment(Factor("water_balance"), amount_mm=each) for each in mm]
        prediction = predict_watering(AROID, conditions, WATERED, SPRING_DAY, balance)
        return factor(prediction, "water_amount").details

    # Instead of 25 mm a week (30 mm here), what the soil water balance lets dry...
    assert amount(in_ground, 20) == {"depth_mm": 20, "in_ground": True}
    # ...the least, if several say, within 10 to 40 mm.
    assert amount(in_ground, 33, 21) == {"depth_mm": 20, "in_ground": True}
    assert amount(in_ground, 4) == {"depth_mm": 10, "in_ground": True}
    # A pot's amount already comes from the soil that dries.
    assert amount(pot, 20) == amount(pot)
    # A bed's area stays, for the water for the whole bed.
    bed = replace(in_ground, pot_diameter_cm=None, bed_area_m2=3.0)
    assert amount(bed, 20) == {"depth_mm": 20, "in_ground": True, "bed_area_m2": 3.0}


def test_the_soil_holds_the_water_of_the_depth_that_may_dry() -> None:
    cactus = Profile(**{**AROID.__dict__, "let_dry": "completely"})
    fern = Profile(**{**AROID.__dict__, "let_dry": "keep_moist"})
    pot = Conditions(indoor=False, pot_diameter_cm=20, pot_height_cm=18)

    # A third of 18 cm, holding a fifth of it as water: 6 cm, 12 mm.
    assert soil_water_mm(AROID, pot) == pytest.approx(12)
    # Only the top 10 cm or so dry, however deep the pot (or the ground, 30 cm of roots).
    assert soil_water_mm(cactus, pot) == pytest.approx(20)
    assert soil_water_mm(cactus, Conditions(indoor=False)) == pytest.approx(20)
    assert soil_water_mm(fern, Conditions(indoor=False, pot_material="in_ground")) == pytest.approx(
        9
    )
    # Plants kept moist use more water than succulents.
    assert water_use(fern) > water_use(AROID) > water_use(cactus)


# --- Learning how much water is usually given ---------------------------------------------------

POT = replace(LIVING_ROOM, pot_diameter_cm=20)  # 0.37 L is worked out
BED = Conditions(indoor=False, latitude=LONDON, bed_area_m2=2)  # 25 mm: 50 L


def water(
    conditions: Conditions, *ml: int, soil: tuple[str, ...] = (), learned: bool = False
) -> Any:
    history = replace(WATERED, amounts_ml=ml, amount_feedback=soil, amount_learned=learned)
    prediction = predict_watering(AROID, conditions, history, SPRING_DAY)
    assert (
        prediction.interval_days
        == predict_watering(AROID, conditions, WATERED, SPRING_DAY).interval_days
    )
    return next(f.details for f in prediction.factors if f.code == "water_amount")


@pytest.mark.parametrize(
    ("ml", "soil", "litres"),
    [
        ((500, 480, 600), ("just_right",), 0.5),
        ((500, 480, 600), ("too_dry",), 0.5),
        ((500, 480, 600), (), 0.37),  # nothing says it isn't too much
        ((500, 480, 600), ("just_right", "still_wet"), 0.37),
        ((500, 480), ("just_right",), 0.37),  # too few
        ((500, 400, 600), ("just_right",), 0.37),  # not all clearly more
        ((2000, 2000, 2000), ("just_right",), 0.74),  # at most twice
        ((250, 200, 280), (), 0.25),
        ((250, 200, 280), ("too_dry",), 0.37),
        ((50, 50, 50), ("just_right",), 0.18),  # at least half
    ],
)
def test_the_amount_usually_given(
    ml: tuple[int, ...], soil: tuple[str, ...], litres: float
) -> None:
    amount = water(POT, *ml, soil=soil)

    assert amount["litres"] == pytest.approx(litres, abs=0.006)
    assert amount.get("worked_out_litres") == (None if litres == 0.37 else 0.37)


def test_a_learned_amount_stays_when_given_rounded() -> None:
    # 470 ml is learned and shown as 450, which on its own isn't clearly more than 370.
    assert water(POT, 450, 450, 450, soil=("just_right",))["litres"] == 0.37
    assert water(POT, 450, 450, 450, soil=("just_right",), learned=True)["litres"] == 0.45
    assert water(POT, 380, 380, 380, soil=("just_right",), learned=True)["litres"] == 0.37


def test_a_tiny_pots_suggestion_rounded_up_isnt_learned() -> None:
    tiny = replace(LIVING_ROOM, pot_diameter_cm=6)

    assert "worked_out_litres" not in water(tiny, 50, 50, 50, soil=("just_right",))


def test_the_amount_usually_given_to_a_bed_is_a_depth() -> None:
    worked_out = water(BED)["depth_mm"]
    amount = water(BED, 80_000, 80_000, 80_000, soil=("just_right",))

    assert (amount["depth_mm"], amount["worked_out_mm"]) == (40, worked_out)
    assert "litres" not in amount


def test_without_a_known_size_no_amount_is_learned() -> None:
    ground = replace(BED, bed_area_m2=None)

    assert water(ground, 80_000, 80_000, 80_000, soil=("just_right",)) == water(ground)
