"""Data that passes between Sunfleck and plugins' hooks. Part of the plugin API (version 1)."""

from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import TYPE_CHECKING, Any

from sunfleck.prediction.engine import Adjustment, Conditions, Factor, Profile

if TYPE_CHECKING:
    from sunfleck.care.models import CareType
    from sunfleck.places.models import Site
    from sunfleck.plants.models import Plant

__all__ = [
    "Adjustment",
    "Alert",
    "Candidate",
    "CareContext",
    "Conditions",
    "Factor",
    "Identification",
    "PeriodicJob",
    "PhotoToIdentify",
    "Profile",
    "SensorChoice",
    "SensorReading",
    "SettingsCheck",
    "SiteConditions",
]


@dataclass(frozen=True)
class CareContext:
    """What a `care_factors` hook gets: the care being predicted, and for which plant."""

    plant: "Plant"
    # The plant's site, if it has a location.
    site: "Site | None"
    care_type: "CareType"
    # The plant's today, in its site's time zone.
    today: date
    profile: Profile
    conditions: Conditions
    # When it was last done (watered), and when the plant's routine started, in its own time
    # zone: a water balance counts from the first, or the second if it's never been done.
    last_done: date | None = None
    started_on: date | None = None


@dataclass(frozen=True)
class Alert:
    """Something to warn about at a site, e.g. `frost` on a day.

    For `frost`, `on` is the date of the low. Lows usually come before dawn, so Sunfleck calls
    it the night before: a low dated tomorrow is "tonight".
    """

    kind: str
    on: date
    details: Mapping[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class FrostDates:
    """A site's typical frost dates, for sowing and planting out (see the `frost_dates` hook).

    Only the day and month of each date count. None for a date means it typically doesn't
    freeze then (e.g. no spring frosts at all); `years` is how many years they're from.
    """

    last_frost: date | None
    first_frost: date | None
    years: int


@dataclass(frozen=True)
class DayForecast:
    """One day of a site's forecast: its lowest and highest temperature, in °C (added in 2.1)."""

    date: date
    min_c: float | None
    max_c: float | None


@dataclass(frozen=True)
class SiteConditions:
    """Current conditions and today's forecast at a site, for the Today page and for
    estimating indoor humidity.

    Temperatures are in °C and precipitation in mm; `weather_code` is a WMO weather code.
    """

    # Who the data comes from, shown with it (e.g. "Weather data by Open-Meteo.com").
    attribution: str
    updated_at: datetime
    temperature_c: float | None = None
    today_min_c: float | None = None
    today_max_c: float | None = None
    precipitation_mm: float | None = None
    weather_code: int | None = None
    # Today's average outdoor dew point, used to estimate the humidity indoors.
    dew_point_c: float | None = None
    alerts: tuple[Alert, ...] = ()
    # The days ahead, from today, in order, as far as the forecast goes (added in 2.1): for
    # planting seedlings out after frost and once nights are warm. Optional: a plugin that
    # leaves it empty still works, and Sunfleck says the dates are typical, not a forecast.
    days: tuple[DayForecast, ...] = ()


@dataclass(frozen=True)
class PeriodicJob:
    """A background job and when to run it (a cron expression, in UTC). The worker runs it."""

    name: str
    cron: str
    function: Callable[[], object]  # what it returns is ignored


@dataclass(frozen=True)
class PhotoToIdentify:
    """A photo to identify a plant from: a JPEG without metadata (no GPS position), at most
    1280 px on its long edge."""

    jpeg: bytes
    # What the photo shows: `auto` (unknown), `leaf`, `flower`, `fruit` or `bark`.
    organ: str = "auto"


@dataclass(frozen=True)
class Candidate:
    """A species a plant may be, by its scientific name without the author (e.g. "Monstera
    deliciosa"), with how likely it is (0 to 1)."""

    scientific_name: str
    score: float
    genus: str = ""
    family: str = ""
    common_names: tuple[str, ...] = ()


@dataclass(frozen=True)
class Identification:
    """What an `identify_plant` hook found: candidates, most likely first (none if the photos
    don't show a plant it knows), or a problem.

    `problem` is one of `missing_api_key`, `invalid_api_key`, `quota_exceeded` or
    `unavailable`, for problems the person can do something about (or wait out); other
    failures should raise.
    """

    # Who identified it, shown with the results (e.g. "Identified by Pl@ntNet").
    attribution: str
    candidates: tuple[Candidate, ...] = ()
    problem: str | None = None
    # Identifications left today, if the service says.
    remaining: int | None = None


@dataclass(frozen=True)
class AiImage:
    """A photo for an AI model to look at: a JPEG, PNG or WebP (`media_type`) and its bytes.
    Sunfleck sends them upright, at most 1568 px on their long edge, without metadata."""

    media_type: str
    data: bytes


@dataclass(frozen=True)
class AiTask:
    """Something for an AI model to answer, as JSON that matches `schema` (a JSON Schema).

    `name` says what it's for, in a few letters and underscores (e.g. `care_profile`), as
    some APIs ask for one. `instructions` says how to answer (a "system prompt"); `prompt` is
    the question itself.
    """

    name: str
    instructions: str
    prompt: str
    schema: Mapping[str, Any]
    # Photos to look at with the prompt (e.g. to diagnose a problem). A plugin that can't send
    # them answers with the problem `unsupported`, rather than answering without them.
    images: tuple[AiImage, ...] = ()


@dataclass(frozen=True)
class AiAnswer:
    """What a `complete_json` hook answered: the JSON data, or a problem.

    `problem` is one of `missing_settings` (no model or key set), `invalid_api_key`,
    `quota_exceeded`, `unavailable` (the service can't be reached or is down),
    `invalid_answer` (the model didn't answer JSON of the right shape; Sunfleck also checks
    the data against the task's schema) or `unsupported` (the task has images, and the
    plugin or its model can't look at them). Other failures should raise.
    """

    # Which service and model answered, shown with the answer (e.g. "Suggested by AI: llama3.1").
    attribution: str
    data: Mapping[str, Any] | None = None
    problem: str | None = None


@dataclass(frozen=True)
class SettingsCheck:
    """What a `check_settings` hook found: whether the plugin works with the settings.

    `problem` is None when it works, or one of `missing_settings` (something needed isn't
    set, or the service doesn't know it, e.g. a model), `invalid_api_key`, `quota_exceeded`,
    `unavailable` (the service can't be reached or is down) or `invalid_answer` (it answered
    something unexpected); Sunfleck reports `failed` when the hook raises an exception.
    `details` is shown to the Admin as it is, e.g. which model answered, or what the service
    said.
    """

    problem: str | None = None
    details: str = ""


@dataclass(frozen=True)
class SensorChoice:
    """A sensor a plugin can read, for an Editor to choose for a plant (see the
    `sensor_choices` hook).

    `kind` is what it measures: `soil_moisture`, `illuminance`, `temperature` or `humidity`.
    It's a plain string, not a fixed list, so more kinds may be added later.
    """

    # The plugin's own id for it, e.g. a Home Assistant entity id.
    id: str
    # Shown when choosing, e.g. "Monstera soil moisture".
    name: str
    kind: str


@dataclass(frozen=True)
class SensorReading:
    """A sensor's current value, in Sunfleck's unit for its kind (see the `read_sensors` hook).

    The units: `soil_moisture` in % (0 to 100), `illuminance` in lx, `temperature` in °C and
    `humidity` in % relative humidity (0 to 100). Convert others (e.g. °F) before answering.
    """

    # The sensor's id, as in its SensorChoice.
    id: str
    # None while the sensor is unavailable.
    value: float | None
    # When the sensor last reported the value (timezone-aware).
    measured_at: datetime


@dataclass(frozen=True)
class CareStatus:
    """Whether a plant needs a kind of care now, for plugins that share it elsewhere (see the
    `care_status` hook), e.g. as "needs water" in a home automation system."""

    plant_id: int
    plant_name: str
    # "water" (any kind of watering). A plain string, so other kinds can be added.
    care: str
    # Due today or overdue, in the plant's own time zone.
    needs_it: bool
    # When it's next due; None while it isn't needed (a resting season, or dormant).
    due_on: date | None
    # The plant's page: a full address with SUNFLECK_PUBLIC_URL set, else a path ("/plants/7").
    url: str
