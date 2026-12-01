"""The days ahead at a site, from a weather plugin (`SiteConditions.days`), for checks that
need more than today: planting seedlings out after frost, once nights are warm."""

from sunfleck.places.models import Site
from sunfleck.plugins.registry import registry
from sunfleck.plugins.types import DayForecast, SiteConditions


def forecast_days(site: Site) -> tuple[DayForecast, ...]:
    """The days ahead from the first weather plugin that's on and gives them, from today in
    order; empty if none does (no plugin on, one that fails, or one that only gives today)."""
    for answer in registry.call("site_conditions", site.household, SiteConditions, site=site):
        conditions: SiteConditions = answer.result
        if conditions.days:
            return conditions.days
    return ()
