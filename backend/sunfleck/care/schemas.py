"""The care API's request and response schemas, and the conversions from models to them
(split from api.py to keep it readable; the endpoints are there)."""

from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from ninja import Schema
from pydantic import Field

from sunfleck.accounts.api import avatar_url
from sunfleck.accounts.models import User
from sunfleck.care import (
    away,
    findings,
    learning,
    look_back,
    milestones,
    schedules,
    selectors,
    services,
    tried,
    usage,
    warnings,
)
from sunfleck.care.models import (
    MAX_BOTTLE_AMOUNT,
    MAX_DOSE_AMOUNT,
    MAX_DOSE_WATER_LITRES,
    MAX_LASTS_WEEKS,
    MAX_WATER_ML,
    CareEvent,
    CareSchedule,
    CareType,
    DoseUnit,
    Feedback,
    Fertilizer,
    FertilizerForm,
    FindingCode,
    FindingResponseKind,
    ScheduleMode,
    ScheduleOrigin,
    Strength,
    WarningKind,
)
from sunfleck.core.pagination import ListQuery
from sunfleck.places.models import Site
from sunfleck.places.time import site_today
from sunfleck.plants.models import ContainerMaterial, Plant, PropagationMethod, SoilType
from sunfleck.plants.schemas import PhotoOut, PlantLocationOut, location_out, photo_out
from sunfleck.plugins.types import SiteConditions
from sunfleck.prediction.engine import FEEDBACK_MEMORY

# --- Schemas ----------------------------------------------------------------------------------


class CareTypeOut(Schema):
    id: int
    key: str | None = Field(description="Built-in types only, e.g. `water`; used to translate.")
    name: str
    icon: str
    is_builtin: bool
    affects_prediction: bool
    counts_as_watering: bool


class CareTypeIn(Schema):
    name: str = Field(min_length=1, max_length=50)
    icon: str = Field(default="sparkles", min_length=1, max_length=32, pattern=r"^[a-z0-9-]+$")
    counts_as_watering: bool = Field(
        default=False, description="It's a kind of watering, e.g. bottom watering."
    )


class FertilizerIn(Schema):
    name: str = Field(min_length=1, max_length=100, description="As on the label.")
    form: FertilizerForm = Field(
        default=FertilizerForm.LIQUID,
        description="`liquid` (liquid or soluble, mixed into water), `slow_release` (granules "
        "or sticks that feed for weeks), or `other` (e.g. compost).",
    )
    nitrogen: float | None = Field(
        default=None, ge=0, le=100, description="N, as on the label (%)."
    )
    phosphorus: float | None = Field(
        default=None, ge=0, le=100, description="P, as on the label (%)."
    )
    potassium: float | None = Field(
        default=None, ge=0, le=100, description="K, as on the label (%)."
    )
    dose_amount: float | None = Field(
        default=None,
        gt=0,
        le=MAX_DOSE_AMOUNT,
        description="Liquid or soluble only: the label's full-strength dose, in `dose_unit`, "
        "for `dose_water_litres` of water. All three, or none.",
    )
    dose_unit: DoseUnit | None = Field(default=None, description="`ml` (by volume) or `g`.")
    dose_water_litres: float | None = Field(default=None, gt=0, le=MAX_DOSE_WATER_LITRES)
    lasts_weeks: int | None = Field(
        default=None,
        ge=1,
        le=MAX_LASTS_WEEKS,
        description="Slow-release only: about how long it feeds for, from its label.",
    )
    notes: str = Field(default="", max_length=2000)
    bottle_amount: float | None = Field(
        default=None,
        ge=0,
        le=MAX_BOTTLE_AMOUNT,
        description="Liquid or soluble with a dose only: how much the bottle holds, in "
        "`dose_unit`. Leave out to keep it as it is; 0 removes it. Given for the first time, "
        "the bottle is taken as opened today.",
    )


class BottleOut(Schema):
    amount: float = Field(description="How much it holds, in the fertilizer's `dose_unit`.")
    opened_on: date
    used: float = Field(
        description="Used since it was opened: mixed in water logged, or estimated from the "
        "suggested watering when not."
    )
    left: float
    months_left: float | None = Field(
        description="About how many months what's left lasts, at the pace of the last 3 "
        "months; null while it's too soon to say (2 weeks) or nothing was used lately."
    )


class FertilizerOut(Schema):
    id: int
    name: str
    form: FertilizerForm
    nitrogen: float | None
    phosphorus: float | None
    potassium: float | None
    dose_amount: float | None
    dose_unit: DoseUnit | None
    dose_water_litres: float | None
    lasts_weeks: int | None
    notes: str
    bottle: BottleOut | None = Field(description="Its bottle, if its size was given.")


class FertilizerPage(Schema):
    items: list[FertilizerOut]
    count: int = Field(description="How many fertilizers there are, across all pages.")


class FertilizerNameOut(Schema):
    id: int
    name: str


class LastFertilizingOut(Schema):
    fertilizer: FertilizerOut | None
    strength: Strength | None


class PersonOut(Schema):
    id: int
    display_name: str
    avatar_url: str | None


class CareEventOut(Schema):
    id: int
    plant_id: int
    care_type: CareTypeOut
    performed_at: datetime
    performed_by: PersonOut | None
    sitter_name: str = Field(
        default="", description="Logged by a plant sitter, through their link: their name."
    )
    notes: str
    feedback: Feedback | None
    amount_ml: int | None = Field(
        description="How much water was given, in ml: for watering, or for fertilizing with a "
        "liquid or soluble fertilizer (how much was mixed)."
    )
    fertilizer: FertilizerNameOut | None = Field(
        description="Fertilizing only: the fertilizer used, if it's known and still there."
    )
    strength: Strength | None = Field(
        description="Fertilizing only: how strong it was mixed, compared with the label's dose."
    )
    skipped: bool
    estimated: bool = Field(
        description="Estimated when the plant was added, rather than logged as it happened."
    )
    client_id: UUID | None = Field(
        default=None,
        description="The id the app made for this care when it logged it, if it did. For care "
        "logged for several plants at once, each plant's is made from the one sent.",
    )


class PotIn(Schema):
    container_diameter_cm: int | None = Field(default=None, ge=1, le=500)
    container_height_cm: int | None = Field(default=None, ge=1, le=500)
    container_material: ContainerMaterial | None = None
    soil_type: SoilType | None = None

    def to_data(self) -> "services.Pot":
        return services.Pot(
            diameter_cm=self.container_diameter_cm,
            height_cm=self.container_height_cm,
            material=self.container_material or "",
            soil_type=self.soil_type or "",
        )


class CareEventIn(Schema):
    care_type_id: int
    performed_at: datetime | None = Field(default=None, description="Leave out for now.")
    notes: str = Field(default="", max_length=2000)
    feedback: Feedback | None = Field(
        default=None,
        description="Care types that count as watering only: how the soil was beforehand.",
    )
    amount_ml: int | None = Field(
        default=None,
        ge=1,
        le=MAX_WATER_ML,
        description="Not for skipped care: how much water was given, in millilitres, for care "
        "types that count as watering; or for fertilizing with a liquid or soluble fertilizer "
        "(or one not named), how much was mixed.",
    )
    fertilizer_id: int | None = Field(
        default=None,
        description="Fertilizing only: one of the household's fertilizers. When neither this "
        "nor `strength` is given, new care uses what was used the last time the plant was "
        "fertilized, and corrected care keeps what it had.",
    )
    strength: Strength | None = Field(
        default=None,
        description="Fertilizing only, and not for a slow-release or other fertilizer: how "
        "strong it was mixed, compared with the label's dose.",
    )
    skipped: bool = Field(
        default=False, description="Checked, but decided not to (e.g. the soil was still wet)."
    )
    pot: PotIn | None = Field(
        default=None,
        description="Logging repotting (the built-in `repot` type) only, not skipped: the new "
        "pot, which replaces the plant's pot size, material and soil. Not for corrections.",
    )
    client_id: UUID | None = Field(
        default=None,
        description="New care only: an id made by the app for this care, e.g. a random UUID. "
        "Sending care again with the same id (say, after a connection dropped before the "
        "answer came) returns the care already logged with it, unchanged, instead of logging "
        "it twice. Ignored when correcting care.",
    )

    def to_data(self) -> "services.CareEventData":
        given = self.model_fields_set & {"fertilizer_id", "strength"}
        fields = self.model_dump(exclude={"plant_ids", "pot"})
        pot = self.pot.to_data() if self.pot else None
        return services.CareEventData(**fields, pot=pot, fertilizer_not_given=not given)


class TimelineItemOut(Schema):
    kind: Literal["care", "photo"]
    at: datetime
    care_event: CareEventOut | None
    photo: PhotoOut | None


class TimelinePage(Schema):
    items: list[TimelineItemOut]
    next_cursor: str | None = Field(description="Pass as `before` to get the next page.")


class HistoryEntryOut(Schema):
    care_event: CareEventOut
    done_on: date = Field(description="The day it was done, where the plant grows.")
    predicted: bool = Field(
        description="Whether Sunfleck had predicted this care before it was done. Care from "
        "before its schedule was added, or imported from an export made before 1.2, has "
        "nothing to compare with."
    )
    predicted_due: date | None = Field(
        description="When the prediction in force just before it was done said it was due; "
        "none while resting."
    )
    predicted_interval_days: int | None
    days_from_due: int | None = Field(
        description="Days after the predicted due date; negative: before it."
    )


class SoilPeriodOut(Schema):
    since: date = Field(description="The first day counted, where the plant grows.")
    until: date = Field(description="The last day counted.")
    too_dry: int
    just_right: int
    still_wet: int


class SoilSummaryOut(Schema):
    recent: SoilPeriodOut = Field(description="The last 90 days, up to today.")
    earlier: SoilPeriodOut = Field(description="The 90 days before those.")


class MonthOut(Schema):
    month: date = Field(description="The month's first day.")
    waterings: int = Field(description="Days watered; skipped waterings aren't counted.")
    typical_days: float | None = Field(
        description="The typical (median) days between waterings, for the gaps that ended "
        "this month; null without one."
    )
    predicted_days: float | None = Field(
        description="The interval Sunfleck predicted, averaged over the month's days; null "
        "if none had a prediction."
    )
    too_dry: int
    just_right: int
    still_wet: int
    in_flower_days: int = Field(
        default=0, description="Days of the month it was in flower, up to today."
    )


class WaterMonthOut(Schema):
    month: date
    measured_ml: int = Field(description="Water given with an amount logged.")
    estimated_ml: int = Field(
        description="Waterings without an amount, at the amount suggested now."
    )
    without_amount: int = Field(description="Waterings with no amount logged or suggested.")


class FertilizerMonthOut(Schema):
    month: date
    measured: float = Field(description="In the fertilizer's dose unit: mixed in water logged.")
    estimated: float = Field(description="The same, for feeds without an amount of water.")
    feeds: int


class FertilizerUseOut(Schema):
    fertilizer_id: int
    name: str
    unit: str = Field(
        description="Its dose unit, ml or g; empty if it isn't mixed in water (counted in "
        "feeds) or its dose isn't known."
    )
    months: list[FertilizerMonthOut]


class UsageOut(Schema):
    water: list[WaterMonthOut] = Field(description="Each month, oldest first.")
    fertilizers: list[FertilizerUseOut] = Field(
        description="The fertilizers used in these months, by name."
    )


class ScheduleYearOut(Schema):
    months: list[MonthOut] = Field(
        description="The last 12 months, oldest first, ending with this one where the plant grows."
    )
    usage: UsageOut = Field(description="The plant's water and fertilizer in those months.")


class MonthOnTimeOut(Schema):
    month: date = Field(description="The month's first day.")
    on_time: int
    late: int
    skipped: int


class PlantAnswersOut(Schema):
    plant_id: int
    nickname: str
    too_dry: int
    just_right: int
    still_wet: int


class SoilTroubleOut(Schema):
    plant_id: int
    nickname: str
    answer: Feedback = Field(description="too_dry or still_wet.")
    times: int = Field(description="How many of its last answers said so...")
    of: int = Field(description="...of how many (at most 5).")


class SoilTroubleList(Schema):
    items: list[SoilTroubleOut] = Field(description="At most 10, by name.")
    count: int = Field(description="How many plants there are in all.")


class YearOfPlantsOut(Schema):
    year: int
    added: int = Field(description="By the day acquired, else the day added to Sunfleck.")
    given_away: int
    lost: int


class PlantYearsOut(Schema):
    years: list[YearOfPlantsOut] = Field(description="Each year with any, newest first.")
    unknown_given_away: int = Field(
        description="Plants given away before 2.2, which didn't keep the day."
    )
    unknown_lost: int = Field(description="Plants that died before 2.2, the same.")


class ReportOut(Schema):
    today: date = Field(description="The day it is at the household's first place.")
    ready: bool = Field(description="Whether care has been logged for a month or more.")
    months: list[MonthOnTimeOut] = Field(
        description="The last 12 months, oldest first: scheduled care done on time, late or "
        "skipped, compared with the prediction in force when it was done."
    )
    best: list[PlantAnswersOut] = Field(
        description="Up to 3 plants whose watering Sunfleck predicts best: the most 'just "
        "right' answers in the last 90 days, with at least 4 answers."
    )
    worst: list[PlantAnswersOut] = Field(description="Up to 3 it predicts worst, worst first.")
    trouble: SoilTroubleList = Field(
        description="Plants whose last answers keep saying 'too dry' or 'still wet'."
    )
    plants: PlantYearsOut = Field(description="Plants added, given away and lost, by year.")
    usage: UsageOut = Field(description="The household's water and fertilizer, by month.")


class HistoryQuery(Schema):
    limit: int = Field(default=20, ge=1, le=100)


class TimelineQuery(Schema):
    before: str | None = Field(default=None, max_length=100)
    limit: int = Field(default=30, ge=1, le=100)


class FactorOut(Schema):
    code: str = Field(
        description="What the factor is, e.g. `season`, `light`, `pot_size`, `feedback`, "
        "`rest_season`, `fertilize_pause`, `fixed`; the app explains it in words. Two don't "
        "change the interval but say how much water to give: `water_amount` (`litres` for a "
        "pot, or `depth_mm` in the ground; when that's the amount usually given, "
        "`worked_out_litres` or `worked_out_mm` is what the pot or bed would need) and "
        "`no_pot_size` (add the pot's size to know)."
    )
    multiplier: float = Field(description="How it changes the interval, e.g. 0.9 is 10% sooner.")
    details: dict[str, Any]


class PredictionFields(Schema):
    interval_days: int | None = Field(
        description="Days between care; none while it isn't needed (e.g. a resting season)."
    )
    next_due: date | None
    factors: list[FactorOut] = Field(description="Why: the factors behind the prediction.")


class RoutineSuggestionOut(Schema):
    schedule_days: int = Field(description="Days between waterings the schedule says now.")
    your_days: int = Field(description="Days between the person's recent waterings.")


class FactorChangeOut(Schema):
    code: str
    before: FactorOut | None = Field(description="The factor before the change; none: it's new.")
    after: FactorOut | None = Field(
        description="The factor after the change; none: it no longer applies."
    )


class IntervalChangeOut(Schema):
    from_days: int = Field(description="Days between care before the change.")
    to_days: int = Field(description="Days between care since the change.")
    changed_on: date = Field(description="The day it changed, at the plant.")
    factor: FactorChangeOut | None = Field(
        description="The factor that moved it most; none if no single factor did."
    )


class ScheduleOut(PredictionFields):
    id: int
    plant_id: int
    care_type: CareTypeOut
    mode: ScheduleMode
    fixed_interval_days: int | None
    origin: ScheduleOrigin
    enabled: bool
    started_on: date
    snoozed_until: date | None
    due_on: date | None = Field(description="When it's due, after any snooze; none if paused.")
    routine_suggestion: RoutineSuggestionOut | None = Field(
        description="Predicted watering: a suggestion to match how often the person waters."
    )
    routine_since: date | None = Field(
        description="When the person's routine was accepted; none: Sunfleck's own prediction."
    )
    change: IntervalChangeOut | None = Field(
        default=None,
        description=(
            "Predicted schedules: the last change of the interval by 2 days or more, until the "
            "care is next logged."
        ),
    )


class SuggestionOut(PredictionFields):
    care_type: CareTypeOut
    mode: ScheduleMode
    fixed_interval_days: int | None
    recommended: bool = Field(description="Suggested for this plant, rather than just offered.")


class ScheduleChangeIn(Schema):
    mode: ScheduleMode
    fixed_interval_days: int | None = Field(
        default=None, ge=1, le=365, description="Fixed schedules: every how many days."
    )
    enabled: bool = True


class ScheduleIn(ScheduleChangeIn):
    care_type_id: int


class RoutineIn(Schema):
    items: list[ScheduleIn] = Field(min_length=1, max_length=20)


class SnoozeIn(Schema):
    until: date | None = Field(description="Put the care off until this day; null to stop.")


class BulkCareIn(CareEventIn):
    plant_ids: list[int] = Field(min_length=1, max_length=200)


class TaskPlantOut(Schema):
    id: int
    nickname: str
    cover_thumbnail_url: str | None
    location: PlantLocationOut | None


class TaskOut(Schema):
    schedule_id: int
    plant: TaskPlantOut
    care_type: CareTypeOut
    mode: ScheduleMode
    interval_days: int | None
    due_on: date = Field(description="When it's due, after any snooze.")
    days_until: int = Field(
        description="Days until it's due, in the plant's time zone: 0 today, negative overdue."
    )
    snoozed_until: date | None
    water_ml: int | None = Field(description="Watering: about how much, if known.")


class AlertOut(Schema):
    kind: str = Field(description="What to look out for, e.g. `frost`.")
    on: date
    details: dict[str, Any]


class SiteConditionsOut(Schema):
    site_id: int
    site_name: str
    today: date = Field(description="The day it is at the site, in its time zone.")
    plugin_id: str
    attribution: str = Field(description="Who the data comes from; show it with the data.")
    updated_at: datetime
    temperature_c: float | None
    today_min_c: float | None
    today_max_c: float | None
    precipitation_mm: float | None
    weather_code: int | None = Field(description="A WMO weather code.")
    alerts: list[AlertOut]


class WarningOut(Schema):
    kind: Literal["drying_out", "still_here", "cold", "hot"] = Field(
        description="`drying_out`: its last soil answers were all too dry. `still_here`: "
        "nothing logged for it in a long while (`days`). `cold` and `hot`: for a plant "
        "outside, a day in the forecast (`on`) below or above what its care profile takes."
    )
    plant: TaskPlantOut
    can_put_aside: bool = Field(
        description="Whether it can be put aside for a while (`.../warnings/put-aside`)."
    )
    days: int | None = Field(
        default=None, description="`still_here`: days since anything was logged for it."
    )
    on: date | None = Field(default=None, description="`cold` and `hot`: the day.")
    temperature_c: float | None = Field(
        default=None, description="`cold` and `hot`: the forecast low or high that day."
    )
    limit_c: float | None = Field(
        default=None,
        description="`cold` and `hot`: the lowest or highest its care profile takes.",
    )


class LookBackWateringOut(Schema):
    days: int = Field(description="How many days back from `died_on` this looks.")
    waterings: int
    every_days: float = Field(description="The median number of days between waterings.")
    suggested_days: float | None = Field(
        description="The median of the intervals Sunfleck predicted at the time."
    )


class LookBackSoilOut(Schema):
    too_dry: int
    just_right: int
    still_wet: int


class LookBackLightOut(Schema):
    dli: float = Field(description="Estimated light at its spot (mol/m²/day).")
    ideal: float = Field(description="What its care profile likes at that time of year.")


class LookBackCareOut(Schema):
    care_type: CareTypeOut
    performed_at: datetime


class LookBackOut(Schema):
    arrived_on: date = Field(description="When it arrived, or was added without a day.")
    died_on: date | None = Field(description="The day it died, if it was given.")
    watering: LookBackWateringOut | None = Field(
        description=f"In its last {look_back.WATERING_DAYS} days; null with fewer than "
        f"{look_back.MIN_WATERINGS} waterings logged."
    )
    soil: LookBackSoilOut | None = Field(description="Every soil answer; null without any.")
    light: LookBackLightOut | None = Field(description="Null without a light estimate.")
    last_care: LookBackCareOut | None


class MilestoneOut(Schema):
    kind: milestones.MilestoneKind = Field(
        description="`year`: a year with the plant (or more, see `years`); `took`: a plant grown "
        "from another took; `learned`: the soil was just right "
        f"{milestones.LEARNED_IN_A_ROW} times in a row, after it wasn't; `flowered`: its first "
        "flowers; `flowered_again`: it flowered again, at least "
        f"{milestones.AGAIN_AFTER_DAYS} days after it first did; `harvest`: its first harvest "
        "(only while Garden is on). New kinds can be added: show nothing for one you don't know."
    )
    plant_id: int
    plant_nickname: str
    reached_on: date = Field(description="The day, where the plant grows.")
    years: int | None = Field(description="How many years, for `year`; else null.")
    propagation_method: PropagationMethod | None = Field(
        default=None, description="For `took`: how it was grown; else null."
    )
    parent_nickname: str | None = Field(
        default=None,
        description="For `took`: the plant it was grown from, if it's kept; else null.",
    )
    first_flowered_on: date | None = Field(
        default=None, description="For `flowered_again`: the day it first flowered; else null."
    )


class MilestonePage(Schema):
    items: list[MilestoneOut]
    count: int = Field(description="How many milestones there are, across all pages.")


class MilestonesQuery(ListQuery):
    days: int = Field(
        default=365,
        ge=1,
        le=366,
        description="Only those reached in the last this many days, today included.",
    )


def _took_out(milestone: milestones.Milestone) -> dict[str, Any]:
    plant = milestone.plant
    if milestone.kind != milestones.MilestoneKind.TOOK:
        return {}
    return {
        "propagation_method": plant.propagation_method or None,
        "parent_nickname": plant.parent.nickname if plant.parent else None,
    }


def milestone_page(found: list[milestones.Milestone], query: ListQuery) -> MilestonePage:
    """A page of milestones, worked out whole (there are few)."""
    page = found[query.offset : query.offset + query.limit]
    return MilestonePage(
        items=[
            MilestoneOut(
                kind=milestone.kind,
                plant_id=milestone.plant.pk,
                plant_nickname=milestone.plant.nickname,
                reached_on=milestone.reached_on,
                years=milestone.years,
                first_flowered_on=milestone.first_flowered_on,
                **_took_out(milestone),
            )
            for milestone in page
        ],
        count=len(found),
    )


class SignalOut(Schema):
    code: str = Field(description="e.g. `soil_still_wet`; see the content review.")
    details: dict[str, Any] = Field(description="The facts behind it, to show with it.")


class SymptomCauseOut(Schema):
    key: str
    signals: list[SignalOut] = Field(description="Its signals that are true for the plant.")


class SymptomRankingOut(Schema):
    symptom: str
    most_likely: str | None = Field(
        description="The first cause, when the plant's data clearly points to it: null when "
        "Sunfleck can't tell."
    )
    causes: list[SymptomCauseOut] = Field(description="The causes with more signals first.")
    unchecked: list[str] = Field(
        description="Signals that could point to a cause but couldn't be worked out (no soil "
        "answers, no light estimate, ...)."
    )


class SymptomGuideOut(Schema):
    symptoms: list[str] = Field(description="Every symptom in the guide, by key, in order.")
    ranking: SymptomRankingOut | None = Field(description="For the `symptom` asked about.")


class SymptomQuery(Schema):
    symptom: str | None = None


class AnswersOut(Schema):
    too_dry: int
    just_right: int
    still_wet: int


class FindingTriedOut(Schema):
    on: date = Field(description="The day it was tried (or the plant was repotted), at the plant.")
    note: str
    repotted: bool = Field(description="Inferred from a repotting, rather than answered.")
    before: AnswersOut | None = Field(
        description=f"The last {tried.ANSWERS_COMPARED} soil answers before; null for a finding "
        "that isn't about watering."
    )
    since: AnswersOut | None = Field(
        description=f"The last {tried.ANSWERS_COMPARED} soil answers since; null for a finding "
        "that isn't about watering."
    )


class FindingOut(Schema):
    code: str = Field(
        description="One of `at_limit`, `early_still_wet`, `routine`, `drying_out`, "
        "`low_light`, `high_light`, `not_fed`, `fed_often`, `watering_point`."
    )
    good: bool = Field(description="Good news, rather than something to change.")
    details: dict[str, Any] = Field(
        description="The facts behind it, to show with it; empty when it's no longer true."
    )
    tried: FindingTriedOut | None = Field(
        default=None,
        description=f"When it was tried, in the last {tried.FOLLOW_UP_DAYS} days, with the soil "
        "answers before and since.",
    )
    still_true: bool = Field(
        default=True,
        description="False for a finding tried lately that its data no longer shows.",
    )


class FindingsOut(Schema):
    findings: list[FindingOut] = Field(description="Most important first; good news last.")
    soil_answers: int = Field(
        description="How many soil answers its watering has learned from (of the last "
        f'{FEEDBACK_MEMORY}): with few, "nothing to change" means "not enough answers yet".'
    )


class FindingResponseIn(Schema):
    code: FindingCode
    kind: FindingResponseKind = Field(
        description=f"`tried`, or `put_aside` (for {tried.PUT_ASIDE_DAYS} days)."
    )
    note: str = Field(default="", max_length=2000, description="What was tried, if you like.")


class FindingBringBackIn(Schema):
    code: FindingCode


class WorthALookOut(Schema):
    plant_id: int
    nickname: str
    findings: list[str] = Field(
        description="Its findings' codes, most important first: only `at_limit`, `drying_out`, "
        "`low_light`, `high_light` and `not_fed`, which can be worked out for every plant at once."
    )


class WorthALookList(Schema):
    items: list[WorthALookOut] = Field(
        description=f"At most {findings.WORTH_A_LOOK}: the most important finding first, then by "
        "name."
    )
    count: int = Field(description="How many plants there are in all.")


class LearningOut(Schema):
    soil_answers: int = Field(
        description="How many soil answers it has learned from: the last "
        f"{FEEDBACK_MEMORY} at most."
    )
    feedback: float | None = Field(
        description="How much the soil answers stretch (above 1) or shorten (below 1) the "
        "interval now; null without answers, or for a fixed schedule."
    )
    lowest: float = Field(description="How far the soil answers can shorten it.")
    highest: float = Field(description="How far the soil answers can stretch it.")
    changes: list[IntervalChangeOut] = Field(
        description=f"Its last {selectors.LEARNING_CHANGES} interval changes, newest first, each "
        "with the factor that moved it most."
    )


class WarningIn(Schema):
    kind: Literal["drying_out", "still_here"]


class TodayOut(Schema):
    sites: list[SiteConditionsOut] = Field(
        description="Conditions at the household's sites, from plugins (e.g. weather)."
    )
    tasks: list[TaskOut] = Field(description="Overdue care, then care due soonest.")
    warnings: list[WarningOut] = Field(
        description="Early warnings about plants, for Gardeners and Admins (empty for Viewers)."
    )
    unscheduled_plants: int = Field(description="Plants being looked after with no schedule.")
    unscheduled_plant_id: int | None = Field(
        description="When exactly one plant has no schedule, which one: the app links to it."
    )


class TodayQuery(Schema):
    days_ahead: int = Field(default=7, ge=0, le=31)


class AwayQuery(Schema):
    first_day: date = Field(description="The first day away: today or later.")
    last_day: date = Field(
        description=f"The last day away; up to {away.MAX_DAYS} days from the first."
    )


class AwayCareOut(Schema):
    schedule_id: int
    care_type: CareTypeOut
    due_on: date


class AwayPlantOut(Schema):
    plant: TaskPlantOut
    group: Literal["fine", "water_before", "needs_someone", "unknown"] = Field(
        description="`fine`: watering it on the day you're back is on time. `water_before`: "
        "watering it on `last_day_home` makes it so. `needs_someone`: neither. `unknown`: no "
        "watering schedule in use."
    )
    watering: AwayCareOut | None = Field(
        description="The watering that decided the group, if one is due."
    )
    interval_days: int | None = Field(description="How often it's watered now, in days.")
    can_wait: list[AwayCareOut] = Field(
        description="Other care due by the last day away, which can wait until you're back."
    )


class AwayOut(Schema):
    first_day: date
    last_day: date
    last_day_home: date = Field(
        description="The day before the first day away, or today if that's already past."
    )
    back_on: date = Field(description="The day after the last day away.")
    plants: list[AwayPlantOut] = Field(
        description="Every plant that's looked after, by name: one per plant, so not paginated."
    )


# --- Conversions ------------------------------------------------------------------------------


def care_type_out(care_type: CareType) -> CareTypeOut:
    return CareTypeOut(
        id=care_type.pk,
        key=care_type.key or None,
        name=care_type.name,
        icon=care_type.icon,
        is_builtin=care_type.is_builtin,
        affects_prediction=care_type.affects_prediction,
        counts_as_watering=care_type.counts_as_watering,
    )


def fertilizer_out(fertilizer: Fertilizer, bottle: usage.Bottle | None = None) -> FertilizerOut:
    return FertilizerOut(
        bottle=(
            BottleOut(
                amount=bottle.amount,
                opened_on=bottle.opened_on,
                used=bottle.used,
                left=bottle.left,
                months_left=bottle.months_left,
            )
            if bottle
            else None
        ),
        id=fertilizer.pk,
        name=fertilizer.name,
        form=FertilizerForm(fertilizer.form),
        nitrogen=fertilizer.nitrogen,
        phosphorus=fertilizer.phosphorus,
        potassium=fertilizer.potassium,
        dose_amount=fertilizer.dose_amount,
        dose_unit=DoseUnit(fertilizer.dose_unit) if fertilizer.dose_unit else None,
        dose_water_litres=fertilizer.dose_water_litres,
        lasts_weeks=fertilizer.lasts_weeks,
        notes=fertilizer.notes,
    )


def person_out(user: User | None) -> PersonOut | None:
    if user is None:
        return None
    return PersonOut(
        id=user.pk, display_name=user.display_name or user.email, avatar_url=avatar_url(user)
    )


def event_out(event: CareEvent) -> CareEventOut:
    return CareEventOut(
        id=event.pk,
        plant_id=event.plant_id,
        care_type=care_type_out(event.care_type),
        performed_at=event.performed_at,
        performed_by=person_out(event.performed_by),
        sitter_name=event.sitter_name,
        notes=event.notes,
        feedback=Feedback(event.feedback) if event.feedback else None,
        amount_ml=event.amount_ml,
        fertilizer=FertilizerNameOut(id=event.fertilizer.pk, name=event.fertilizer.name)
        if event.fertilizer
        else None,
        strength=Strength(event.strength) if event.strength else None,
        skipped=event.skipped,
        estimated=event.estimated,
        client_id=event.client_id,
    )


def factors_out(factors: list[dict[str, Any]]) -> list[FactorOut]:
    return [FactorOut(**factor) for factor in factors]


def schedule_out(schedule: CareSchedule) -> ScheduleOut:
    return ScheduleOut(
        id=schedule.pk,
        plant_id=schedule.plant_id,
        care_type=care_type_out(schedule.care_type),
        mode=ScheduleMode(schedule.mode),
        fixed_interval_days=schedule.fixed_interval_days,
        origin=ScheduleOrigin(schedule.origin),
        enabled=schedule.enabled,
        started_on=schedule.started_on,
        snoozed_until=schedule.snoozed_until,
        due_on=schedule.due_on,
        interval_days=schedule.interval_days,
        next_due=schedule.next_due,
        factors=factors_out(schedule.factors),
        routine_suggestion=routine_suggestion_out(schedule),
        routine_since=schedule.routine_set_on,
        change=change_out(selectors.interval_change(schedule)),
    )


def change_out(change: selectors.IntervalChange | None) -> IntervalChangeOut | None:
    if change is None:
        return None
    factor = change.factor
    return IntervalChangeOut(
        from_days=change.from_days,
        to_days=change.to_days,
        changed_on=change.changed_on,
        factor=FactorChangeOut(
            code=factor.code,
            before=FactorOut(**factor.before) if factor.before else None,
            after=FactorOut(**factor.after) if factor.after else None,
        )
        if factor
        else None,
    )


def routine_suggestion_out(schedule: CareSchedule) -> RoutineSuggestionOut | None:
    suggestion = learning.routine_suggestion(schedule)
    if suggestion is None:
        return None
    return RoutineSuggestionOut(
        schedule_days=suggestion.schedule_days, your_days=suggestion.your_days
    )


def task_plant_out(plant: Plant) -> TaskPlantOut:
    return TaskPlantOut(
        id=plant.pk,
        nickname=plant.nickname,
        cover_thumbnail_url=(
            photo_out(plant.cover_photo).thumbnail_url if plant.cover_photo else None
        ),
        location=location_out(plant),
    )


def task_out(task: schedules.Task) -> TaskOut:
    schedule = task.schedule
    litres = usage.suggested_litres(schedule.factors)
    return TaskOut(
        schedule_id=schedule.pk,
        plant=task_plant_out(schedule.plant),
        care_type=care_type_out(schedule.care_type),
        mode=ScheduleMode(schedule.mode),
        interval_days=schedule.interval_days,
        due_on=task.due_on,
        days_until=task.days_until,
        snoozed_until=schedule.snoozed_until,
        water_ml=None if litres is None else round(litres * 1000),
    )


def warning_out(warning: warnings.EarlyWarning) -> WarningOut:
    return WarningOut(
        kind=warning.kind,
        plant=task_plant_out(warning.plant),
        can_put_aside=warning.kind in WarningKind.values,
        days=warning.days,
        on=warning.on,
        temperature_c=warning.temperature_c,
        limit_c=warning.limit_c,
    )


def conditions_out(site: Site, plugin_id: str, conditions: SiteConditions) -> SiteConditionsOut:
    return SiteConditionsOut(
        site_id=site.pk,
        site_name=site.name,
        today=site_today(site),
        plugin_id=plugin_id,
        attribution=conditions.attribution,
        updated_at=conditions.updated_at,
        temperature_c=conditions.temperature_c,
        today_min_c=conditions.today_min_c,
        today_max_c=conditions.today_max_c,
        precipitation_mm=conditions.precipitation_mm,
        weather_code=conditions.weather_code,
        alerts=[
            AlertOut(kind=alert.kind, on=alert.on, details=dict(alert.details))
            for alert in conditions.alerts
        ],
    )


def suggestion_out(suggestion: schedules.Suggestion) -> SuggestionOut:
    prediction = suggestion.prediction
    return SuggestionOut(
        care_type=care_type_out(suggestion.care_type),
        mode=suggestion.mode,
        fixed_interval_days=suggestion.fixed_interval_days,
        recommended=suggestion.recommended,
        interval_days=prediction.interval_days,
        next_due=prediction.next_due,
        factors=factors_out(schedules.factors_json(prediction.factors)),
    )
