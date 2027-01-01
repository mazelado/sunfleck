"""The export format (version 1): `sunfleck.json` in the export's ZIP file, next to the
photos in `photos/`.

Objects refer to each other by `ref`, their id in the household they were exported from. Built-in
care types are referred to by their key (e.g. "water"), species by scientific name and care
profiles by key, since those come from the care dataset rather than the household.
"""

from datetime import date, datetime, time
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

FORMAT: Literal["sunfleck-export"] = "sunfleck-export"
FORMAT_VERSION = 1
DATA_FILE = "sunfleck.json"


class Model(BaseModel):
    # Newer versions may add fields; older ones ignore what they don't know.
    model_config = ConfigDict(extra="ignore")


class Member(Model):
    ref: int
    email: str
    display_name: str
    role: str


class CareTypeRef(Model):
    """A built-in care type by `key`, or one of the household's own by `ref`."""

    key: str | None = None
    ref: int | None = None


class CustomCareType(Model):
    ref: int
    name: str
    icon: str
    affects_prediction: bool
    counts_as_watering: bool


class Fertilizer(Model):
    """Added in 1.5."""

    ref: int
    name: str
    form: str
    nitrogen: float | None
    phosphorus: float | None
    potassium: float | None
    dose_amount: float | None
    dose_unit: str
    dose_water_litres: float | None
    lasts_weeks: int | None
    notes: str
    # Added in 2.2: its bottle's size, in the dose's unit, and the day it was opened.
    bottle_amount: float | None = None
    bottle_opened_on: date | None = None


class LightSource(Model):
    ref: int
    kind: str
    name: str
    direction: str
    ppfd: int | None
    # Added in 0.8: how far below the light its PPFD was measured.
    ppfd_distance_cm: int = 30
    on_time: time | None
    off_time: time | None
    enabled: bool


class SensorDay(Model):
    """A summary of a sensor's readings on one day, in the plant's or room's time zone."""

    date: date
    low: float
    high: float
    mean: float
    last: float
    count: int


class LocationSensor(Model):
    """A sensor chosen for a room. `sensor_id` is the plugin's own id for it, so it keeps
    working when imported into a Sunfleck whose plugin reads the same source."""

    kind: str
    plugin_id: str
    sensor_id: str
    name: str
    value: float | None
    measured_at: datetime | None
    created_at: datetime
    days: list[SensorDay] = Field(default_factory=list)


class PlantSensor(LocationSensor):
    """A sensor chosen for a plant."""

    # Added in 1.6; older exports have none (calibrated since the sensor was chosen).
    calibrated_since: datetime | None = None


class Location(Model):
    ref: int
    name: str
    kind: str
    temperature_min_c: float | None
    temperature_max_c: float | None
    humidity: str
    exposure: str
    # Added in 0.7: exports from earlier versions have no garden beds.
    bed_type: str = ""
    bed_width_cm: int | None = None
    bed_length_cm: int | None = None
    light_sources: list[LightSource] = Field(default_factory=list)
    # Added in 2.12: the room's air sensors, with their daily summaries.
    sensors: list[LocationSensor] = Field(default_factory=list)


class Site(Model):
    ref: int
    name: str
    latitude: float
    longitude: float
    timezone: str
    # Added in 0.7.
    last_frost: date | None = None
    first_frost: date | None = None
    frost_source: str = ""
    frost_years: int | None = None
    locations: list[Location] = Field(default_factory=list)


class PlantLight(Model):
    light_source: int
    distance_cm: int | None


class Photo(Model):
    ref: int
    # Paths inside the ZIP file.
    image: str
    thumbnail: str
    width: int
    height: int
    taken_at: datetime
    caption: str
    # Added in 1.0: the part its thumbnail shows (fractions of its width and height).
    crop_x: float | None = None
    crop_y: float | None = None
    crop_width: float | None = None
    crop_height: float | None = None


class CareReading(Model):
    """A sensor's reading kept with care, e.g. the soil moisture just before watering."""

    kind: str
    value: float
    measured_at: datetime


class CareEvent(Model):
    care_type: CareTypeRef
    performed_at: datetime
    # A member's `ref`, if known.
    performed_by: int | None
    notes: str
    feedback: str
    skipped: bool
    # Estimated when the plant was added (added in 0.5; older exports don't have it).
    estimated: bool = False
    # Watering only: how much water was given, in ml (added in 1.1).
    amount_ml: int | None = None
    # Added in 1.4.
    readings: list[CareReading] = Field(default_factory=list)
    # Fertilizing only (added in 1.5): a fertilizer's `ref`, and how strong it was mixed.
    fertilizer: int | None = None
    strength: str = ""
    # Added in 2.0: a plant sitter's name, for care logged through their link.
    sitter_name: str = ""
    # Added in 2.8: the id the app made for care it logged (unique for each plant).
    client_id: UUID | None = None


class Harvest(Model):
    harvested_on: date
    amount: Decimal | None
    unit: str
    notes: str
    # A member's `ref`, if known.
    logged_by: int | None


class Flowering(Model):
    started_on: date
    ended_on: date | None
    confirmed_on: date | None
    notes: str
    # A member's `ref`, if known.
    logged_by: int | None


class Message(Model):
    role: str
    text: str
    # A member's `ref`, if known (questions only).
    asked_by: int | None
    attribution: str
    created_at: datetime


class Conversation(Model):
    title: str
    # A member's `ref`, if known.
    started_by: int | None
    created_at: datetime
    updated_at: datetime
    messages: list[Message]


class Prediction(Model):
    """A change in a schedule's prediction, kept to compare the care given with it."""

    calculated_at: datetime
    interval_days: int | None
    next_due: date | None
    factors: list[dict[str, Any]] = Field(default_factory=list)


class Schedule(Model):
    care_type: CareTypeRef
    mode: str
    fixed_interval_days: int | None
    origin: str
    enabled: bool
    started_on: date
    snoozed_until: date | None
    # Watering matched to the person's routine (added in 0.4; older exports don't have it).
    routine_multiplier: float = 1.0
    routine_set_on: date | None = None
    # Added in 1.2: older exports have no past predictions, so their care history has
    # nothing to be compared with.
    predictions: list[Prediction] = Field(default_factory=list)


class Sowing(Model):
    """A plant grown from seed: when and where it was sown, and the steps since (added in
    2.1)."""

    # The `ref` of the seeds it was sown from, if they're still there.
    seed: int | None
    sown_on: date
    indoors: bool
    came_up_on: date | None
    hardening_from: date | None
    planted_out_on: date | None


class WarningPutAside(Model):
    """Added in 2.4: an early warning about the plant, put aside on a day."""

    kind: str
    dismissed_on: date


class FindingResponse(Model):
    """Added in 2.9: a finding on the plant's page, tried or put aside on a day."""

    code: str
    kind: str
    on: date
    note: str = ""


class Plant(Model):
    ref: int
    nickname: str
    location: int | None
    species: str | None = Field(description="Scientific name")
    care_profile: str | None = Field(description="Care profile key, if one was chosen")
    status: str
    container_diameter_cm: int | None
    container_height_cm: int | None = None  # added in 0.2
    container_material: str
    soil_type: str
    acquired_on: date | None
    notes: str
    created_at: datetime
    cover_photo: int | None
    lights: list[PlantLight] = Field(default_factory=list)
    photos: list[Photo] = Field(default_factory=list)
    care_events: list[CareEvent] = Field(default_factory=list)
    schedules: list[Schedule] = Field(default_factory=list)
    # Added in 0.7.
    harvests: list[Harvest] = Field(default_factory=list)
    # Added in 0.8: the plant it was grown from (its ref), and how.
    parent: int | None = None
    propagation_method: str = ""
    # Added in 0.9: conversations with the AI about it.
    conversations: list[Conversation] = Field(default_factory=list)
    # Added in 1.4: the sensors chosen for it, with their daily summaries.
    sensors: list[PlantSensor] = Field(default_factory=list)
    # Added in 2.0: a note for a plant sitter.
    sitter_note: str = ""
    # Added in 2.1.
    sowing: Sowing | None = None
    # Added in 2.2: the day its status last changed.
    status_since: date | None = None
    # Added in 2.13: when its pot was last changed by editing it.
    pot_changed_at: datetime | None = None
    # Added in 2.3: whether its page shows the tips for its first weeks.
    first_weeks_tips: bool = False
    # Added in 2.4.
    warnings_put_aside: list[WarningPutAside] = Field(default_factory=list)
    loss_cause: str = ""
    # Added in 2.6: the day it took, for a plant grown from another.
    took_on: date | None = None
    # Added in 2.7: the times it was in flower.
    flowerings: list[Flowering] = Field(default_factory=list)
    # Added in 2.9: what was done about its findings.
    finding_responses: list[FindingResponse] = Field(default_factory=list)


class PluginSettings(Model):
    id: str
    enabled: bool
    # Secret settings (API keys) are never exported.
    settings: dict[str, object]


class Seed(Model):
    # Added in 2.1, for sowings to refer to; older exports have none.
    ref: int | None = None
    name: str
    species: str | None = Field(description="Scientific name")
    variety: str
    quantity: str
    sow_by: int | None
    notes: str


class Wish(Model):
    name: str
    species: str | None = Field(description="Scientific name")
    link: str
    notes: str


class Export(Model):
    format: Literal["sunfleck-export"]
    format_version: int
    app_version: str
    exported_at: datetime
    care_dataset: str | None
    household: str
    # Added in 1.3: every area was shown before, so earlier exports turn them all on.
    garden: bool = True
    collection: bool = True
    # Added in 2.13.
    learn_water_amounts: bool = True
    members: list[Member] = Field(default_factory=list)
    care_types: list[CustomCareType] = Field(default_factory=list)
    # Added in 1.5.
    fertilizers: list[Fertilizer] = Field(default_factory=list)
    sites: list[Site] = Field(default_factory=list)
    plants: list[Plant] = Field(default_factory=list)
    # Added in 0.7.
    seeds: list[Seed] = Field(default_factory=list)
    # Added in 0.8.
    wishlist: list[Wish] = Field(default_factory=list)
    plugins: list[PluginSettings] = Field(default_factory=list)
