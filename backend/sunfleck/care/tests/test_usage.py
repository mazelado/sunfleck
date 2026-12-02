from datetime import UTC, date, datetime
from typing import Any

import pytest

from sunfleck.accounts.models import Household
from sunfleck.care import services
from sunfleck.care.models import CareSchedule, DoseUnit, FertilizerForm
from sunfleck.care.services import FertilizerData
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.care.usage import household_usage, plant_usage, suggested_litres
from sunfleck.care.year import year_months
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory

TODAY = date(2026, 4, 15)
MONTHS = year_months(TODAY)


def _at(month: int, day: int) -> datetime:
    return datetime(2026, month, day, 12, tzinfo=UTC)


def _watering(plant: Plant, litres: float) -> None:
    CareSchedule.objects.create(
        plant=plant,
        care_type=builtin("water"),
        started_on=date(2026, 1, 1),
        factors=[{"code": "water_amount", "multiplier": 1, "details": {"litres": litres}}],
    )


@pytest.mark.parametrize(
    ("details", "litres"),
    [
        ({"litres": 0.4, "pot_litres": 3}, 0.4),
        ({"depth_mm": 20, "in_ground": True, "bed_area_m2": 1.5}, 30.0),
        ({"depth_mm": 20, "in_ground": True}, None),
    ],
)
def test_the_suggested_amount_in_litres(details: dict[str, Any], litres: float | None) -> None:
    factors = [{"code": "season", "details": {}}, {"code": "water_amount", "details": details}]

    assert suggested_litres(factors) == litres
    assert suggested_litres([{"code": "no_pot_size", "details": {}}]) is None


@pytest.mark.django_db
def test_water_given_is_measured_or_estimated_from_the_suggested_amount(
    household: Household,
) -> None:
    monty = PlantFactory.create(household=household)
    _watering(monty, 0.5)
    unsized = PlantFactory.create(household=household)  # no schedule, so nothing suggested
    CareEventFactory.create(plant=monty, performed_at=_at(3, 2), amount_ml=400)
    CareEventFactory.create(plant=monty, performed_at=_at(3, 9))
    CareEventFactory.create(plant=monty, performed_at=_at(3, 16), skipped=True)
    CareEventFactory.create(plant=monty, performed_at=_at(3, 20), estimated=True)
    CareEventFactory.create(plant=unsized, performed_at=_at(4, 1))
    CareEventFactory.create(plant=PlantFactory.create(), performed_at=_at(4, 1), amount_ml=900)

    water = household_usage(household, MONTHS, TODAY).water

    march, april = water[-2], water[-1]
    assert (march.month, march.measured_ml, march.estimated_ml) == (date(2026, 3, 1), 400, 500)
    assert (april.measured_ml, april.estimated_ml, april.without_amount) == (0, 0, 1)


@pytest.mark.django_db
def test_fertilizer_used_from_the_water_it_was_mixed_with_and_its_strength(
    household: Household,
) -> None:
    plant = PlantFactory.create(household=household)
    _watering(plant, 0.5)
    feed = services.create_fertilizer(
        household,
        FertilizerData(
            "Tomato feed", dose_amount=20, dose_unit=DoseUnit.MILLILITRES, dose_water_litres=4.5
        ),
    )
    granules = services.create_fertilizer(
        household, FertilizerData("Granules", form=FertilizerForm.SLOW_RELEASE, lasts_weeks=12)
    )
    fertilize = builtin("fertilize")
    CareEventFactory.create(
        plant=plant,
        care_type=fertilize,
        performed_at=_at(4, 2),
        fertilizer=feed,
        strength="half",
        amount_ml=1500,
    )
    # Without an amount or a strength: the suggested watering, at full strength.
    CareEventFactory.create(
        plant=plant, care_type=fertilize, performed_at=_at(4, 9), fertilizer=feed
    )
    CareEventFactory.create(
        plant=plant, care_type=fertilize, performed_at=_at(4, 10), fertilizer=granules
    )

    found = plant_usage(plant, MONTHS, TODAY)

    assert [(use.name, use.unit) for use in found.fertilizers] == [
        ("Granules", ""),
        ("Tomato feed", "ml"),
    ]
    granule_april, feed_april = (use.months[-1] for use in found.fertilizers)
    assert (granule_april.feeds, granule_april.measured, granule_april.estimated) == (1, 0, 0)
    assert feed_april.feeds == 2
    assert feed_april.measured == pytest.approx(1.5 / 4.5 * 20 * 0.5)
    assert feed_april.estimated == pytest.approx(0.5 / 4.5 * 20)
    # Fertilizing isn't watering, whatever it was mixed with.
    assert found.water[-1].measured_ml == 0
