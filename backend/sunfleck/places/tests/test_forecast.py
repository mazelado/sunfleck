from collections.abc import Iterator
from datetime import UTC, date, datetime
from typing import Any

import pytest

from sunfleck.accounts.models import Household
from sunfleck.places.forecast import forecast_days
from sunfleck.places.models import Site
from sunfleck.places.tests.factories import SiteFactory
from sunfleck.plugins import DayForecast, PluginInfo, SiteConditions, hookimpl
from sunfleck.plugins import services as plugin_services
from sunfleck.plugins.registry import registry

pytestmark = pytest.mark.django_db

DAYS = (
    DayForecast(date(2027, 4, 22), min_c=8.5, max_c=17.0),
    DayForecast(date(2027, 4, 23), min_c=11.0, max_c=19.5),
)


class TodayOnly:
    @hookimpl
    def site_conditions(self, site: Any) -> SiteConditions:
        return SiteConditions(
            attribution="Today only", updated_at=datetime(2027, 4, 22, tzinfo=UTC)
        )


class Forecast:
    @hookimpl
    def site_conditions(self, site: Any) -> SiteConditions:
        return SiteConditions(
            attribution="Test weather", updated_at=datetime(2027, 4, 22, tzinfo=UTC), days=DAYS
        )


class Broken:
    @hookimpl
    def site_conditions(self, site: Any) -> SiteConditions:
        raise RuntimeError("The weather service is down")


@pytest.fixture
def site(household: Household) -> Site:
    return SiteFactory.create(household=household)


@pytest.fixture
def plugins(household: Household) -> Iterator[None]:
    for plugin_id, plugin in (("broken", Broken()), ("today", TodayOnly()), ("days", Forecast())):
        registry.add(PluginInfo(plugin_id, plugin_id, "1", "1"), plugin)
        plugin_services.update(household, plugin_id, True, {})
    yield
    for plugin_id in ("broken", "today", "days"):
        registry.remove(plugin_id)


def test_the_days_ahead_come_from_a_plugin_that_gives_them(site: Site, plugins: None) -> None:
    # One that fails, and one that only gives today, are passed over.
    assert forecast_days(site) == DAYS


def test_without_a_weather_plugin_there_are_no_days_ahead(site: Site) -> None:
    assert forecast_days(site) == ()
