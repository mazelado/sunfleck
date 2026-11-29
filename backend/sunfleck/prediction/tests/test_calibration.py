from hypothesis import given
from hypothesis import strategies as st

from sunfleck.prediction.calibration import Answer, Calibration, calibrate


def answers(*pairs: tuple[str, float]) -> list[Answer]:
    return [Answer(feedback, value) for feedback, value in pairs]


def test_no_answers_says_nothing() -> None:
    assert calibrate([]) == Calibration(None, 0, ready=False, agrees=True)


def test_it_needs_three_answers() -> None:
    two = answers(("just_right", 30), ("still_wet", 45))

    assert calibrate(two) == Calibration(None, 2, ready=False, agrees=True)
    assert calibrate([*two, Answer("just_right", 28)]).ready


def test_three_of_the_same_answer_cant_tell_where_the_point_is() -> None:
    same = answers(("just_right", 30), ("just_right", 28), ("just_right", 31))

    assert calibrate(same) == Calibration(None, 3, ready=False, agrees=True)


def test_the_point_is_the_median_of_the_just_right_readings() -> None:
    result = calibrate(
        answers(("just_right", 30), ("too_dry", 12), ("just_right", 26), ("just_right", 33.04))
    )

    assert result == Calibration(30.0, 4, ready=True, agrees=True)


def test_without_just_right_its_halfway_between_too_dry_and_still_wet() -> None:
    result = calibrate(answers(("too_dry", 18), ("still_wet", 40), ("too_dry", 20)))

    assert result == Calibration(30.0, 3, ready=True, agrees=True)


def test_the_point_stays_above_too_dry_and_below_still_wet() -> None:
    # The "just right" readings are low, but a reading this low was too dry.
    low = calibrate(answers(("just_right", 20), ("just_right", 22), ("too_dry", 25)))
    # And high, but a reading this high was still wet.
    high = calibrate(answers(("just_right", 50), ("just_right", 52), ("still_wet", 45)))

    assert (low.watering_point, low.agrees) == (25, False)
    assert (high.watering_point, high.agrees) == (45, False)


def test_answers_that_contradict_each_other_still_give_a_point() -> None:
    # Still wet below too dry: careless answers, or a sensor that moved.
    result = calibrate(answers(("too_dry", 40), ("still_wet", 20), ("just_right", 30)))

    assert result == Calibration(30.0, 3, ready=True, agrees=False)


def test_only_the_last_ten_answers_count() -> None:
    old = answers(*[("just_right", 60.0)] * 5)
    new = answers(*[("just_right", 25.0)] * 9, ("still_wet", 40))

    assert calibrate([*old, *new]) == Calibration(25.0, 10, ready=True, agrees=True)


def test_unknown_answers_are_left_out() -> None:
    result = calibrate(answers(("soggy", 90), ("too_dry", 10), ("still_wet", 30)))

    assert result == Calibration(None, 2, ready=False, agrees=True)


readings = st.floats(min_value=0, max_value=100, allow_nan=False)
feedback = st.sampled_from(["too_dry", "just_right", "still_wet"])


@given(st.lists(st.builds(Answer, feedback, readings), max_size=25))
def test_the_point_is_always_within_the_readings(given_answers: list[Answer]) -> None:
    result = calibrate(given_answers)
    counted = given_answers[-10:]

    assert result.answers == len(counted)
    if result.watering_point is None:
        assert not result.ready
    else:
        values = [answer.value for answer in counted]
        assert min(values) - 0.05 <= result.watering_point <= max(values) + 0.05


@given(
    st.lists(readings, min_size=1, max_size=3),
    st.lists(readings, min_size=1, max_size=3),
    st.lists(readings, min_size=1, max_size=3),
)
def test_answers_in_order_agree_and_the_point_is_between_them(
    dry: list[float], right: list[float], wet: list[float]
) -> None:
    dry, right, wet = sorted(dry), sorted(right), sorted(wet)
    if not (dry[-1] <= right[0] and right[-1] <= wet[0]):
        return
    given_answers = [
        *(Answer("too_dry", value) for value in dry),
        *(Answer("just_right", value) for value in right),
        *(Answer("still_wet", value) for value in wet),
    ]

    result = calibrate(given_answers)

    assert result.agrees
    assert result.watering_point is not None
    assert dry[-1] - 0.05 <= result.watering_point <= wet[0] + 0.05
