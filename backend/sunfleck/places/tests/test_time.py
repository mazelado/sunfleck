"""The time zone where there's no place: the household's first place's; for a household without
one, TIME_ZONE when it's set, otherwise the server's first place's."""

from datetime import UTC, date, datetime
from typing import Any

import pytest
import time_machine
from django.test import override_settings

from sunfleck.care.models import ScheduleMode
from sunfleck.care.schedules import ScheduleData, create_schedule, out_of_date
from sunfleck.care.tests.factories import builtin
from sunfleck.places import time
from sunfleck.places.models import Site
from sunfleck.places.tests.factories import SiteFactory
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.plants.time import plant_today

pytestmark = pytest.mark.django_db

# 03:00 on 4 December in UTC is still 3 December in Los Angeles (UTC-8).
NIGHT_IN_UTC = datetime(2026, 12, 4, 3, 0, tzinfo=UTC)


def test_before_there_is_a_place_it_is_utc() -> None:
    assert time.default_zone_name() == "UTC"


def test_without_a_time_zone_set_a_plant_without_a_place_has_the_first_places_day() -> None:
    first = SiteFactory.create(timezone="America/Los_Angeles")
    SiteFactory.create(household=first.household, timezone="Asia/Tokyo")
    plant = PlantFactory.create(household=first.household, location=None)

    with time_machine.travel(NIGHT_IN_UTC, tick=False):
        assert plant_today(plant) == date(2026, 12, 3)


@override_settings(TIME_ZONE_FROM_PLACES=False, TIME_ZONE="Europe/Berlin")
def test_a_time_zone_that_is_set_still_wins() -> None:
    SiteFactory.create(timezone="America/Los_Angeles")

    assert time.default_zone_name() == "Europe/Berlin"


def test_it_is_remembered_and_forgotten_when_a_place_changes(
    django_assert_num_queries: Any,
) -> None:
    site = SiteFactory.create(timezone="America/Los_Angeles")
    assert time.default_zone_name() == "America/Los_Angeles"

    with django_assert_num_queries(0):
        assert time.default_zone_name() == "America/Los_Angeles"

    site.timezone = "Asia/Tokyo"
    site.save()
    assert time.default_zone_name() == "Asia/Tokyo"
    site.delete()
    assert time.default_zone_name() == "UTC"


def test_another_process_sees_a_change_within_a_minute(monkeypatch: pytest.MonkeyPatch) -> None:
    now = [1000.0]
    monkeypatch.setattr(time, "_clock", lambda: now[0])
    SiteFactory.create(timezone="America/Los_Angeles")
    assert time.default_zone_name() == "America/Los_Angeles"
    # As if another process changed it: this one isn't told.
    Site.objects.update(timezone="Asia/Tokyo")
    assert time.default_zone_name() == "America/Los_Angeles"

    now[0] += time.DEFAULT_ZONE_SECONDS + 1
    assert time.default_zone_name() == "Asia/Tokyo"


def test_a_plant_without_a_place_is_recalculated_when_the_first_places_day_begins() -> None:
    site = SiteFactory.create(timezone="America/Los_Angeles")
    plant = PlantFactory.create(household=site.household, location=None)
    with time_machine.travel(NIGHT_IN_UTC, tick=False):
        schedule = create_schedule(plant, ScheduleData(builtin("rotate").pk, ScheduleMode.FIXED, 7))
        assert schedule.calculated_on == date(2026, 12, 3)
        # Still 3 December in Los Angeles, though it's the 4th in UTC.
        assert not out_of_date().exists()

    # 08:00 UTC: 4 December begins in Los Angeles.
    with time_machine.travel(datetime(2026, 12, 4, 8, 30, tzinfo=UTC), tick=False):
        assert set(out_of_date()) == {schedule}


def test_a_plant_without_a_place_has_its_own_households_day() -> None:
    # Another household's place comes first on the server, in Tokyo (already 4 December).
    SiteFactory.create(timezone="Asia/Tokyo")
    home = SiteFactory.create(timezone="America/Los_Angeles")
    plant = PlantFactory.create(household=home.household, location=None)

    with time_machine.travel(NIGHT_IN_UTC, tick=False):
        assert plant_today(plant) == date(2026, 12, 3)
        assert time.household_today(home.household_id) == date(2026, 12, 3)


def test_a_household_without_a_place_has_the_default_zone() -> None:
    SiteFactory.create(timezone="America/Los_Angeles")
    plant = PlantFactory.create(location=None)  # a household of its own, without a place

    with time_machine.travel(NIGHT_IN_UTC, tick=False):
        assert plant_today(plant) == date(2026, 12, 3)


def test_a_households_zone_is_remembered_and_forgotten_when_a_place_changes(
    django_assert_num_queries: Any,
) -> None:
    site = SiteFactory.create(timezone="America/Los_Angeles")
    assert time.household_zone_name(site.household_id) == "America/Los_Angeles"

    with django_assert_num_queries(0):
        assert time.household_zone_name(site.household_id) == "America/Los_Angeles"

    site.timezone = "Asia/Tokyo"
    site.save()
    assert time.household_zone_name(site.household_id) == "Asia/Tokyo"


def test_plants_without_a_place_are_recalculated_when_their_households_day_begins() -> None:
    tokyo = SiteFactory.create(timezone="Asia/Tokyo")
    los_angeles = SiteFactory.create(timezone="America/Los_Angeles")
    rotate = ScheduleData(builtin("rotate").pk, ScheduleMode.FIXED, 7)
    with time_machine.travel(NIGHT_IN_UTC, tick=False):
        in_tokyo = create_schedule(
            PlantFactory.create(household=tokyo.household, location=None), rotate
        )
        in_los_angeles = create_schedule(
            PlantFactory.create(household=los_angeles.household, location=None), rotate
        )
        assert (in_tokyo.calculated_on, in_los_angeles.calculated_on) == (
            date(2026, 12, 4),
            date(2026, 12, 3),
        )
        assert not out_of_date().exists()

    # 15:00 UTC: 5 December begins in Tokyo; it's still 4 December in Los Angeles.
    with time_machine.travel(datetime(2026, 12, 4, 15, 30, tzinfo=UTC), tick=False):
        assert set(out_of_date()) == {in_tokyo, in_los_angeles}
        in_los_angeles.calculated_on = date(2026, 12, 4)
        in_los_angeles.save()
        assert set(out_of_date()) == {in_tokyo}
