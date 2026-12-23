"""The plugin API (version 1): everything a plugin may use from Sunfleck. See docs/plugins.md.

Importing this package doesn't import Django models, so a plugin's package can describe itself
(its PluginInfo) while Django is still starting up.
"""

from collections.abc import Callable, Hashable
from typing import TYPE_CHECKING

import pluggy

from sunfleck.plugins.info import API_VERSION, PluginInfo
from sunfleck.plugins.types import (
    Adjustment,
    AiAnswer,
    AiImage,
    AiTask,
    Alert,
    Candidate,
    CareContext,
    CareStatus,
    Conditions,
    DayForecast,
    Factor,
    FrostDates,
    Identification,
    PeriodicJob,
    PhotoToIdentify,
    Profile,
    SensorChoice,
    SensorReading,
    SettingsCheck,
    SiteConditions,
)
from sunfleck.prediction.engine import soil_water_mm, water_use

if TYPE_CHECKING:
    from django.http import HttpRequest

    from sunfleck.accounts.models import Household, Membership
    from sunfleck.places.models import Site

__all__ = [
    "API_VERSION",
    "Adjustment",
    "AiAnswer",
    "AiImage",
    "AiTask",
    "Alert",
    "Candidate",
    "CareContext",
    "CareStatus",
    "Conditions",
    "DayForecast",
    "Factor",
    "FrostDates",
    "Identification",
    "PeriodicJob",
    "PhotoToIdentify",
    "PluginInfo",
    "Profile",
    "SensorChoice",
    "SensorReading",
    "SettingsCheck",
    "SiteConditions",
    "hookimpl",
    "is_enabled",
    "mark_site_out_of_date",
    "remembered",
    "require_enabled",
    "soil_water_mm",
    "water_use",
]

hookimpl = pluggy.HookimplMarker("sunfleck")


def is_enabled(household: "Household", plugin_id: str) -> bool:
    """Whether the household turned the plugin on."""
    from sunfleck.plugins import services

    return services.is_enabled(household, plugin_id)


def require_enabled(request: "HttpRequest", plugin_id: str) -> "Membership":
    """For a plugin's API endpoints: the signed-in member, if the plugin is on for their
    household.

    Raises:
        ApiError: 401 or 403 as for any endpoint; 404 if the plugin is off for the household.
    """
    from sunfleck.accounts.models import Role
    from sunfleck.accounts.permissions import require_role
    from sunfleck.core.errors import ApiError

    membership = require_role(request, Role.VIEWER)
    if not is_enabled(membership.household, plugin_id):
        raise ApiError(404, "plugin_not_enabled", "This plugin isn't turned on.")
    return membership


def mark_site_out_of_date(site: "Site") -> None:
    """Have the predictions of plants at a site recalculated, e.g. when its weather changed."""
    from sunfleck.care.signals import mark_out_of_date

    mark_out_of_date(location__site=site.pk)


def remembered[T](key: Hashable, read: Callable[[], T]) -> T:
    """What `read` returns, read only once while Sunfleck calls your hooks for many plants (such
    as when it recalculates their care), and each time otherwise. For what plants share, e.g.
    their site's weather. Start the key with your plugin's id. Errors aren't remembered."""
    from sunfleck.plugins import services

    return services.remembered(key, read)
