"""The symptom guide's ranking: more of a cause's signals true, earlier; ties keep the order."""

from django.conf import settings
from hypothesis import given
from hypothesis import strategies as st

from sunfleck.prediction.symptoms import Cause, Symptom, rank, signals_of, symptoms_from
from sunfleck.taxonomy.dataset import load_dataset

YELLOW = Symptom(
    "yellow_lower_leaves",
    (
        Cause("too_much_water", ("soil_still_wet", "watered_often")),
        Cause("settling_in", ("new_plant",)),
        Cause("too_little_light", ("low_light",)),
        Cause("old_leaves", ()),
    ),
)
GUIDE = symptoms_from(load_dataset(settings.CARE_DATA_DIR).symptoms)
SIGNALS = sorted({code for symptom in GUIDE for code in signals_of(symptom)})


def keys(symptom: Symptom, true: set[str]) -> list[str]:
    return [cause.key for cause in rank(symptom, true).causes]


def test_without_data_the_causes_keep_their_order_and_none_is_most_likely() -> None:
    ranking = rank(YELLOW, set())

    assert keys(YELLOW, set()) == [
        "too_much_water",
        "settling_in",
        "too_little_light",
        "old_leaves",
    ]
    assert ranking.most_likely is None
    assert all(cause.signals == () for cause in ranking.causes)


def test_a_cause_with_a_signal_comes_first_and_is_most_likely() -> None:
    ranking = rank(YELLOW, {"low_light", "hot"})

    assert keys(YELLOW, {"low_light"})[0] == "too_little_light"
    assert ranking.most_likely == "too_little_light"
    assert ranking.causes[0].signals == ("low_light",)


def test_more_signals_beat_fewer() -> None:
    ranking = rank(YELLOW, {"new_plant", "soil_still_wet", "watered_often"})

    assert keys(YELLOW, {"new_plant", "soil_still_wet", "watered_often"})[:2] == [
        "too_much_water",
        "settling_in",
    ]
    assert ranking.most_likely == "too_much_water"


def test_a_tie_says_sunfleck_cant_tell_and_keeps_the_order() -> None:
    ranking = rank(YELLOW, {"new_plant", "low_light"})

    assert keys(YELLOW, {"new_plant", "low_light"})[:2] == ["settling_in", "too_little_light"]
    assert ranking.most_likely is None


def test_the_dataset_has_the_reviewed_symptoms_in_order() -> None:
    assert [symptom.key for symptom in GUIDE] == [
        "yellow_lower_leaves",
        "brown_tips",
        "wilting",
        "leggy",
        "leaf_drop",
        "soft_stem",
        "scorched",
        "sticky",
        "white_fluff",
        "webs",
        "small_flies",
        "not_growing",
    ]


@given(st.sampled_from(GUIDE), st.sets(st.sampled_from(SIGNALS)))
def test_any_ranking_is_the_same_causes_by_signals_found(symptom: Symptom, true: set[str]) -> None:
    ranking = rank(symptom, true)
    counts = [len(cause.signals) for cause in ranking.causes]

    assert sorted(cause.key for cause in ranking.causes) == sorted(c.key for c in symptom.causes)
    assert counts == sorted(counts, reverse=True)
    for ranked in ranking.causes:
        assert set(ranked.signals) <= true
    if ranking.most_likely is not None:
        assert ranking.most_likely == ranking.causes[0].key
        assert counts[0] > (counts[1] if len(counts) > 1 else 0)
    else:
        assert counts[0] == 0 or counts[0] == counts[1]
