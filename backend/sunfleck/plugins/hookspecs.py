"""The hooks plugins can implement (plugin API version 1).

Each hook a plugin implements is called only for households that turned the plugin on (except
`register_api` and `register_periodic_jobs`, which run once at startup), and receives that
household's settings for the plugin as `settings` (None for plugins without settings). A hook
may leave out arguments it doesn't need. If a hook raises an exception, it's logged and shown
on the plugin's settings page, and the app carries on without it.
"""

from typing import TYPE_CHECKING

import pluggy
from pydantic import BaseModel

from sunfleck.plugins.types import (
    Adjustment,
    AiAnswer,
    AiTask,
    CareContext,
    CareStatus,
    FrostDates,
    Identification,
    PeriodicJob,
    PhotoToIdentify,
    SensorChoice,
    SensorReading,
    SettingsCheck,
    SiteConditions,
)

if TYPE_CHECKING:
    from ninja import Router

    from sunfleck.care.models import CareEvent
    from sunfleck.places.models import Site
    from sunfleck.plants.models import Plant

PROJECT = "sunfleck"
hookspec = pluggy.HookspecMarker(PROJECT)


@hookspec
def register_api(router: "Router") -> None:
    """Add API endpoints, served under /api/v1/plugins/<plugin id>/.

    Endpoints must check that the plugin is on for the household (`require_enabled`).
    """


@hookspec
def register_periodic_jobs() -> list[PeriodicJob]:  # type: ignore[empty-body]
    """Background jobs to run on a schedule, in the worker."""


@hookspec
def care_factors(context: CareContext, settings: BaseModel | None) -> list[Adjustment]:  # type: ignore[empty-body]
    """Factors for a plant's predicted watering, e.g. postponing it after rain."""


@hookspec
def site_conditions(site: "Site", settings: BaseModel | None) -> SiteConditions | None:
    """Current conditions and today's forecast at a site, shown on the Today page."""


@hookspec
def frost_dates(site: "Site", settings: BaseModel | None) -> FrostDates | None:
    """The site's typical last spring frost and first autumn frost, e.g. estimated from past
    weather. Called once for each site without them (and again when it moves), in the worker:
    it may take a while. None when it can't tell."""


@hookspec
def on_care_event_logged(event: "CareEvent", settings: BaseModel | None) -> None:
    """Called after care is logged."""


@hookspec
def on_plant_created(plant: "Plant", settings: BaseModel | None) -> None:
    """Called after a plant is added."""


@hookspec
def identify_plant(
    photos: list[PhotoToIdentify], language: str, settings: BaseModel | None
) -> Identification | None:
    """Which species the plant in the photos (1 to 5, all of the same plant) may be.

    `language` is the person's language code (e.g. "en"), for common names.
    """


@hookspec
def complete_json(task: AiTask, settings: BaseModel | None) -> AiAnswer | None:
    """Answer `task` with an AI model, as JSON that matches its schema.

    Called only when Sunfleck needs an AI answer (e.g. suggesting a care profile), never in
    the background. The first enabled plugin that answers is used.
    """


@hookspec
def check_settings(settings: BaseModel | None) -> SettingsCheck | None:
    """Check that the plugin works with `settings`, e.g. by asking its service something small.

    Called when an Admin clicks **Test** on the Plugins page, with the settings in the form,
    which may not be saved yet, and whether or not the plugin is on. Plugins without this hook
    have no Test button. Keep it quick and cheap: it's only run when asked.
    """


@hookspec
def sensor_choices(settings: BaseModel | None) -> list[SensorChoice]:  # type: ignore[empty-body]
    """The sensors the plugin can read, for choosing one for a plant.

    Called when an Editor chooses a sensor for a plant, so keep it quick. Leave out sensors
    of other kinds than those `SensorChoice` lists.
    """


@hookspec
def read_sensors(sensor_ids: list[str], settings: BaseModel | None) -> list[SensorReading]:  # type: ignore[empty-body]
    """The current readings of these sensors (ids from `sensor_choices`), in Sunfleck's units.

    Called in the worker, every 15 minutes, with every sensor the household chose from this
    plugin (each id once). Leave out ids it doesn't know or can't read.
    """


@hookspec
def care_status(household_id: int, statuses: list[CareStatus], settings: BaseModel | None) -> None:
    """Whether each of the household's plants needs watering now, to share elsewhere.

    Called in the worker every 5 minutes, with every plant that has a watering schedule (and
    is cared for: not given away or dead). A plant missing from `statuses` was removed, or no
    longer has a schedule. `household_id` tells households apart, e.g. two sharing one
    server. Send only what changed if the service is slow; nothing is expected back.
    """
