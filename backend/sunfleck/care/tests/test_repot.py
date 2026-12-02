from collections.abc import Iterator
from datetime import UTC, date, datetime
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care import schedules
from sunfleck.care.models import CareEvent, CareType, ScheduleMode
from sunfleck.care.schedules import ScheduleData
from sunfleck.care.services import CareError, CareEventData, Pot, log_care, update_care_event
from sunfleck.care.tests.factories import builtin
from sunfleck.plants.models import ContainerMaterial, Plant, SoilType
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import CareArchetype

pytestmark = pytest.mark.django_db

NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)
TERRACOTTA_20 = Pot(20, 18, ContainerMaterial.TERRACOTTA, SoilType.AROID_MIX)


@pytest.fixture(autouse=True)
def _today() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


def _plant(**fields: Any) -> Plant:
    return PlantFactory.create(
        container_diameter_cm=12,
        container_material=ContainerMaterial.PLASTIC,
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
        **fields,
    )


def _repot(pot: Pot | None = TERRACOTTA_20, **fields: Any) -> CareEventData:
    return CareEventData(care_type_id=builtin("repot").pk, pot=pot, **fields)


def test_logging_a_repot_gives_the_plant_its_new_pot() -> None:
    plant = _plant(soil_type=SoilType.POTTING_MIX)

    event = log_care(plant, _repot(), None)

    plant.refresh_from_db()
    assert event.care_type.key == "repot"
    assert (
        plant.container_diameter_cm,
        plant.container_height_cm,
        plant.container_material,
        plant.soil_type,
    ) == (20, 18, ContainerMaterial.TERRACOTTA, SoilType.AROID_MIX)


def test_without_a_pot_the_plant_keeps_its_own() -> None:
    plant = _plant()

    log_care(plant, _repot(pot=None), None)

    plant.refresh_from_db()
    assert (plant.container_diameter_cm, plant.container_material) == (
        12,
        ContainerMaterial.PLASTIC,
    )


def test_a_bigger_pot_changes_how_much_water_is_suggested() -> None:
    plant = _plant()
    watering = schedules.create_schedule(
        plant, ScheduleData(builtin("water").pk, ScheduleMode.PREDICTED)
    )
    before = _litres(watering)

    log_care(plant, _repot(), None)

    (after_schedule,) = [s for s in schedules.schedules_for(plant) if s.pk == watering.pk]
    assert _litres(after_schedule) > before


def _litres(schedule: Any) -> float:
    (factor,) = [f for f in schedule.factors if f["code"] == "water_amount"]
    litres: float = factor["details"]["litres"]
    return litres


@pytest.mark.parametrize(
    ("kind", "code"),
    [("other care", "pot_only_for_repotting"), ("skipped", "pot_when_skipped")],
)
def test_a_pot_only_goes_with_repotting_that_was_done(kind: str, code: str) -> None:
    plant = _plant()
    data = (
        CareEventData(care_type_id=builtin("water").pk, pot=TERRACOTTA_20)
        if kind == "other care"
        else _repot(skipped=True)
    )

    with pytest.raises(CareError) as error:
        log_care(plant, data, None)

    assert (error.value.code, error.value.field) == (code, "pot")
    plant.refresh_from_db()
    assert plant.container_diameter_cm == 12
    # All or nothing: no care is logged either.
    assert not CareEvent.objects.filter(plant=plant).exists()


def test_a_household_repot_type_takes_no_pot(household: Household) -> None:
    own = CareType.objects.create(household=household, name="Top dress")
    plant = _plant(household=household)

    with pytest.raises(CareError) as error:
        log_care(plant, CareEventData(care_type_id=own.pk, pot=TERRACOTTA_20), None)

    assert error.value.code == "pot_only_for_repotting"


def test_corrections_dont_change_the_pot() -> None:
    plant = _plant()
    event = log_care(plant, _repot(), None)

    with pytest.raises(CareError) as error:
        update_care_event(event, _repot(notes="Into the big one"))

    assert error.value.code == "pot_only_when_logging"


def test_a_gardener_logs_a_repot_with_its_pot(client_as: Any, household: Household) -> None:
    plant = _plant(household=household)
    client: Client = client_as(Role.GARDENER)

    response = client.post(
        f"/api/v1/plants/{plant.pk}/care-events",
        {
            "care_type_id": builtin("repot").pk,
            "pot": {
                "container_diameter_cm": 17,
                "container_height_cm": None,
                "container_material": "glazed_ceramic",
                "soil_type": None,
            },
        },
        content_type="application/json",
    )

    assert response.status_code == 201
    plant.refresh_from_db()
    assert (
        plant.container_diameter_cm,
        plant.container_height_cm,
        plant.container_material,
        plant.soil_type,
    ) == (17, None, "glazed_ceramic", "")
    assert plant.updated_at.date() == date(2026, 4, 15)
