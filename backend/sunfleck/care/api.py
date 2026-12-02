"""Care API: care types, fertilizers, the care log, each plant's timeline of care and photos,
and care schedules with the suggested routine.

Everyone in the household can see care; Gardeners and Admins can log and change it.
"""

from datetime import date, datetime
from typing import Any, Literal

from django.http import HttpRequest, StreamingHttpResponse
from django.utils import timezone
from ninja import Query, Router, Schema, Status
from ninja.security import django_auth
from pydantic import Field

from sunfleck.accounts.api import avatar_url
from sunfleck.accounts.models import Household, Role, User
from sunfleck.accounts.permissions import require_role
from sunfleck.care import (
    away,
    care_log,
    learning,
    look_back,
    report,
    schedules,
    selectors,
    services,
    symptoms,
    usage,
    warnings,
    year,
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
    ScheduleMode,
    ScheduleOrigin,
    Strength,
    WarningKind,
)
from sunfleck.core.errors import ApiError
from sunfleck.core.pagination import ListQuery, paginate
from sunfleck.places.models import LocationKind, Site
from sunfleck.places.time import site_today
from sunfleck.plants.api import PhotoOut, PlantLocationOut, location_out, photo_out
from sunfleck.plants.models import ContainerMaterial, Plant, PlantStatus, SoilType
from sunfleck.plants.selectors import get_plant
from sunfleck.plants.time import plant_today
from sunfleck.plugins.registry import registry
from sunfleck.plugins.types import SiteConditions
from sunfleck.prediction.symptoms import rank, signals_of
from sunfleck.taxonomy.selectors import symptom_guide

router = Router(tags=["care"], auth=django_auth)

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
        "pot, or `depth_mm` in the ground) and `no_pot_size` (add the pot's size to know)."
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


def _care_type_out(care_type: CareType) -> CareTypeOut:
    return CareTypeOut(
        id=care_type.pk,
        key=care_type.key or None,
        name=care_type.name,
        icon=care_type.icon,
        is_builtin=care_type.is_builtin,
        affects_prediction=care_type.affects_prediction,
        counts_as_watering=care_type.counts_as_watering,
    )


def _fertilizer_out(fertilizer: Fertilizer, bottle: usage.Bottle | None = None) -> FertilizerOut:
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


def _person_out(user: User | None) -> PersonOut | None:
    if user is None:
        return None
    return PersonOut(
        id=user.pk, display_name=user.display_name or user.email, avatar_url=avatar_url(user)
    )


def _event_out(event: CareEvent) -> CareEventOut:
    return CareEventOut(
        id=event.pk,
        plant_id=event.plant_id,
        care_type=_care_type_out(event.care_type),
        performed_at=event.performed_at,
        performed_by=_person_out(event.performed_by),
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
    )


def _factors_out(factors: list[dict[str, Any]]) -> list[FactorOut]:
    return [FactorOut(**factor) for factor in factors]


def _schedule_out(schedule: CareSchedule) -> ScheduleOut:
    return ScheduleOut(
        id=schedule.pk,
        plant_id=schedule.plant_id,
        care_type=_care_type_out(schedule.care_type),
        mode=ScheduleMode(schedule.mode),
        fixed_interval_days=schedule.fixed_interval_days,
        origin=ScheduleOrigin(schedule.origin),
        enabled=schedule.enabled,
        started_on=schedule.started_on,
        snoozed_until=schedule.snoozed_until,
        due_on=schedule.due_on,
        interval_days=schedule.interval_days,
        next_due=schedule.next_due,
        factors=_factors_out(schedule.factors),
        routine_suggestion=_routine_suggestion_out(schedule),
        routine_since=schedule.routine_set_on,
        change=_change_out(selectors.interval_change(schedule)),
    )


def _change_out(change: selectors.IntervalChange | None) -> IntervalChangeOut | None:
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


def _routine_suggestion_out(schedule: CareSchedule) -> RoutineSuggestionOut | None:
    suggestion = learning.routine_suggestion(schedule)
    if suggestion is None:
        return None
    return RoutineSuggestionOut(
        schedule_days=suggestion.schedule_days, your_days=suggestion.your_days
    )


def _task_plant_out(plant: Plant) -> TaskPlantOut:
    return TaskPlantOut(
        id=plant.pk,
        nickname=plant.nickname,
        cover_thumbnail_url=(
            photo_out(plant.cover_photo).thumbnail_url if plant.cover_photo else None
        ),
        location=location_out(plant),
    )


def _task_out(task: schedules.Task) -> TaskOut:
    schedule = task.schedule
    return TaskOut(
        schedule_id=schedule.pk,
        plant=_task_plant_out(schedule.plant),
        care_type=_care_type_out(schedule.care_type),
        mode=ScheduleMode(schedule.mode),
        interval_days=schedule.interval_days,
        due_on=task.due_on,
        days_until=task.days_until,
        snoozed_until=schedule.snoozed_until,
    )


def _warning_out(warning: warnings.EarlyWarning) -> WarningOut:
    return WarningOut(
        kind=warning.kind,
        plant=_task_plant_out(warning.plant),
        can_put_aside=warning.kind in WarningKind.values,
        days=warning.days,
        on=warning.on,
        temperature_c=warning.temperature_c,
        limit_c=warning.limit_c,
    )


def _conditions_out(site: Site, plugin_id: str, conditions: SiteConditions) -> SiteConditionsOut:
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


def _suggestion_out(suggestion: schedules.Suggestion) -> SuggestionOut:
    prediction = suggestion.prediction
    return SuggestionOut(
        care_type=_care_type_out(suggestion.care_type),
        mode=suggestion.mode,
        fixed_interval_days=suggestion.fixed_interval_days,
        recommended=suggestion.recommended,
        interval_days=prediction.interval_days,
        next_due=prediction.next_due,
        factors=_factors_out(schedules.factors_json(prediction.factors)),
    )


# --- Lookups (always within the user's household) ---------------------------------------------


def _get_plant_for_schedules(household: Household, plant_id: int) -> Plant:
    """The plant, with what its predictions need."""
    related = Plant.objects.select_related("location__site", "taxon__archetype", "care_profile")
    return get_plant(household, plant_id, related)


def _get_schedule(household: Household, schedule_id: int) -> CareSchedule:
    schedule = (
        CareSchedule.objects.select_related(
            "care_type",
            "plant__household",
            "plant__location__site",
            "plant__taxon__archetype",
            "plant__care_profile",
        )
        .filter(pk=schedule_id, plant__household=household)
        .first()
    )
    if schedule is None:
        raise ApiError(404, "schedule_not_found", "This schedule doesn't exist.")
    return schedule


def _get_care_type(household: Household, care_type_id: int) -> CareType:
    care_type = services.care_types_for(household).filter(pk=care_type_id).first()
    if care_type is None:
        raise ApiError(404, "care_type_not_found", "This care type doesn't exist.")
    return care_type


def _get_fertilizer(household: Household, fertilizer_id: int) -> Fertilizer:
    fertilizer = household.fertilizers.filter(pk=fertilizer_id).first()
    if fertilizer is None:
        raise ApiError(404, "fertilizer_not_found", "This fertilizer doesn't exist.")
    return fertilizer


def _get_event(household: Household, event_id: int) -> CareEvent:
    event = (
        CareEvent.objects.select_related(
            "care_type", "performed_by", "fertilizer", "plant__household"
        )
        .filter(pk=event_id, plant__household=household)
        .first()
    )
    if event is None:
        raise ApiError(404, "care_event_not_found", "This care event doesn't exist.")
    return event


# --- Care types -------------------------------------------------------------------------------


@router.get("/care-types", response=list[CareTypeOut])
def list_care_types(request: HttpRequest) -> list[CareTypeOut]:
    """The built-in care types, then the household's own. A short, fixed-size list."""
    household = require_role(request, Role.VIEWER).household
    return [_care_type_out(care_type) for care_type in services.care_types_for(household)]


@router.post("/care-types", response={201: CareTypeOut})
def create_care_type(request: HttpRequest, data: CareTypeIn) -> Status[CareTypeOut]:
    household = require_role(request, Role.GARDENER).household
    care_type = services.create_care_type(household, services.CareTypeData(**data.model_dump()))
    return Status(201, _care_type_out(care_type))


@router.put("/care-types/{care_type_id}", response=CareTypeOut)
def update_care_type(request: HttpRequest, care_type_id: int, data: CareTypeIn) -> CareTypeOut:
    household = require_role(request, Role.GARDENER).household
    care_type = _get_care_type(household, care_type_id)
    services.update_care_type(care_type, services.CareTypeData(**data.model_dump()))
    return _care_type_out(care_type)


@router.delete("/care-types/{care_type_id}", response={204: None})
def delete_care_type(request: HttpRequest, care_type_id: int) -> Status[None]:
    """Delete a household's own care type. Types that have been used can't be deleted."""
    household = require_role(request, Role.GARDENER).household
    services.delete_care_type(_get_care_type(household, care_type_id))
    return Status(204, None)


# --- Fertilizers -------------------------------------------------------------------------------


@router.get("/fertilizers", response=FertilizerPage)
def list_fertilizers(request: HttpRequest, query: Query[ListQuery]) -> FertilizerPage:
    """The household's fertilizers, by name."""
    household = require_role(request, Role.VIEWER).household
    items, count = paginate(household.fertilizers.order_by("name", "id"), query)
    found = _bottles(household, list(items))
    return FertilizerPage(
        items=[_fertilizer_out(item, found.get(item.pk)) for item in items], count=count
    )


def _bottles(household: Household, fertilizers: list[Fertilizer]) -> dict[int, usage.Bottle]:
    """Their bottles, with no queries at all when none has one."""
    if not any(fertilizer.bottle_amount for fertilizer in fertilizers):
        return {}
    return usage.bottles(fertilizers, services.household_today(household))


def _with_bottle(fertilizer: Fertilizer) -> FertilizerOut:
    bottles = _bottles(fertilizer.household, [fertilizer])
    return _fertilizer_out(fertilizer, bottles.get(fertilizer.pk))


@router.post("/fertilizers", response={201: FertilizerOut})
def create_fertilizer(request: HttpRequest, data: FertilizerIn) -> Status[FertilizerOut]:
    household = require_role(request, Role.GARDENER).household
    fertilizer = services.create_fertilizer(household, services.FertilizerData(**data.model_dump()))
    return Status(201, _with_bottle(fertilizer))


@router.put("/fertilizers/{fertilizer_id}", response=FertilizerOut)
def update_fertilizer(
    request: HttpRequest, fertilizer_id: int, data: FertilizerIn
) -> FertilizerOut:
    household = require_role(request, Role.GARDENER).household
    fertilizer = _get_fertilizer(household, fertilizer_id)
    services.update_fertilizer(fertilizer, services.FertilizerData(**data.model_dump()))
    return _with_bottle(fertilizer)


@router.post("/fertilizers/{fertilizer_id}/new-bottle", response=FertilizerOut)
def new_bottle(request: HttpRequest, fertilizer_id: int) -> FertilizerOut:
    """A new bottle of the same size was opened today."""
    household = require_role(request, Role.GARDENER).household
    fertilizer = services.new_bottle(_get_fertilizer(household, fertilizer_id))
    return _with_bottle(fertilizer)


@router.delete("/fertilizers/{fertilizer_id}", response={204: None})
def delete_fertilizer(request: HttpRequest, fertilizer_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    _get_fertilizer(household, fertilizer_id).delete()
    return Status(204, None)


# --- The care log -----------------------------------------------------------------------------


@router.post("/plants/{plant_id}/care-events", response={201: CareEventOut})
def log_care(request: HttpRequest, plant_id: int, data: CareEventIn) -> Status[CareEventOut]:
    """Log care given to a plant: by default just now, by the signed-in person."""
    membership = require_role(request, Role.GARDENER)
    plant = get_plant(membership.household, plant_id)
    event = services.log_care(plant, data.to_data(), membership.user)
    return Status(201, _event_out(event))


@router.post("/care-events/bulk", response={201: list[CareEventOut]})
def log_care_for_plants(request: HttpRequest, data: BulkCareIn) -> Status[list[CareEventOut]]:
    """Log the same care for several plants at once, e.g. watering a whole room; all or none."""
    membership = require_role(request, Role.GARDENER)
    events = services.log_care_for_plants(
        membership.household, data.plant_ids, data.to_data(), membership.user
    )
    return Status(201, [_event_out(event) for event in events])


@router.put("/care-events/{event_id}", response=CareEventOut)
def update_care_event(request: HttpRequest, event_id: int, data: CareEventIn) -> CareEventOut:
    household = require_role(request, Role.GARDENER).household
    event = _get_event(household, event_id)
    services.update_care_event(event, data.to_data())
    return _event_out(event)


@router.delete("/care-events/{event_id}", response={204: None})
def delete_care_event(request: HttpRequest, event_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    _get_event(household, event_id).delete()
    return Status(204, None)


@router.get("/plants/{plant_id}/last-fertilizing", response=LastFertilizingOut)
def last_fertilizing(request: HttpRequest, plant_id: int) -> LastFertilizingOut:
    """The fertilizer and strength used the last time the plant was fertilized, to start
    from the next time. Both are null if neither was recorded."""
    household = require_role(request, Role.VIEWER).household
    last = selectors.last_fertilizing(get_plant(household, plant_id))
    return LastFertilizingOut(
        fertilizer=_with_bottle(last.fertilizer) if last and last.fertilizer else None,
        strength=Strength(last.strength) if last and last.strength else None,
    )


@router.get("/plants/{plant_id}/timeline", response=TimelinePage)
def plant_timeline(request: HttpRequest, plant_id: int, page: Query[TimelineQuery]) -> TimelinePage:
    """The plant's care and photos, newest first, a page at a time."""
    household = require_role(request, Role.VIEWER).household
    plant = get_plant(household, plant_id)
    try:
        before = selectors.parse_cursor(page.before) if page.before else None
    except ValueError as exc:
        raise ApiError(422, "invalid_cursor", "This page link is invalid.") from exc
    items, next_cursor = selectors.plant_timeline(plant, before, page.limit)
    return TimelinePage(
        items=[
            TimelineItemOut(
                kind=item.kind,
                at=item.at,
                care_event=_event_out(item.care_event) if item.care_event else None,
                photo=photo_out(item.photo) if item.photo else None,
            )
            for item in items
        ],
        next_cursor=next_cursor,
    )


# --- Schedules and the suggested routine ------------------------------------------------------


@router.get("/care-schedules/{schedule_id}/history", response=list[HistoryEntryOut])
def schedule_history(
    request: HttpRequest, schedule_id: int, query: Query[HistoryQuery]
) -> list[HistoryEntryOut]:
    """The care given for a schedule, newest first, each next to what Sunfleck predicted
    when it was done."""
    household = require_role(request, Role.VIEWER).household
    schedule = _get_schedule(household, schedule_id)
    return [
        HistoryEntryOut(
            care_event=_event_out(entry.event),
            done_on=entry.done_on,
            predicted=entry.predicted,
            predicted_due=entry.predicted_due,
            predicted_interval_days=entry.predicted_interval_days,
            days_from_due=entry.days_from_due,
        )
        for entry in selectors.schedule_history(schedule, query.limit)
    ]


def _soil_period_out(counts: selectors.SoilCounts) -> SoilPeriodOut:
    return SoilPeriodOut(
        since=counts.since,
        until=counts.until,
        too_dry=counts.too_dry,
        just_right=counts.just_right,
        still_wet=counts.still_wet,
    )


@router.get("/care-schedules/{schedule_id}/soil-summary", response=SoilSummaryOut)
def soil_summary(request: HttpRequest, schedule_id: int) -> SoilSummaryOut:
    """How often the soil was too dry, just right or still wet when watering, recently and
    before: how well the watering predictions fit the plant. Watering schedules only."""
    household = require_role(request, Role.VIEWER).household
    schedule = _get_schedule(household, schedule_id)
    if not schedule.care_type.counts_as_watering:
        raise ApiError(422, "not_watering", "Only watering has soil feedback.")
    recent, earlier = selectors.soil_summary(schedule, plant_today(schedule.plant))
    return SoilSummaryOut(recent=_soil_period_out(recent), earlier=_soil_period_out(earlier))


@router.get("/care-schedules/{schedule_id}/year", response=ScheduleYearOut)
def schedule_year(request: HttpRequest, schedule_id: int) -> ScheduleYearOut:
    """A plant's year: how often it was watered month by month, next to what Sunfleck
    predicted, with the soil answers, and the water and fertilizer it was given. Watering
    schedules only."""
    household = require_role(request, Role.VIEWER).household
    schedule = _get_schedule(household, schedule_id)
    if not schedule.care_type.counts_as_watering:
        raise ApiError(422, "not_watering", "Only watering has a year to show.")
    today = plant_today(schedule.plant)
    months = year.schedule_year(schedule, today)
    return ScheduleYearOut(
        usage=_usage_out(
            usage.plant_usage(schedule.plant, [month.month for month in months], today)
        ),
        months=[
            MonthOut(
                month=month.month,
                waterings=month.waterings,
                typical_days=month.typical_days,
                predicted_days=month.predicted_days,
                too_dry=month.too_dry,
                just_right=month.just_right,
                still_wet=month.still_wet,
            )
            for month in months
        ],
    )


def _usage_out(found: usage.Usage) -> UsageOut:
    return UsageOut(
        water=[
            WaterMonthOut(
                month=month.month,
                measured_ml=month.measured_ml,
                estimated_ml=month.estimated_ml,
                without_amount=month.without_amount,
            )
            for month in found.water
        ],
        fertilizers=[
            FertilizerUseOut(
                fertilizer_id=use.fertilizer_id,
                name=use.name,
                unit=use.unit,
                months=[
                    FertilizerMonthOut(
                        month=month.month,
                        measured=round(month.measured, 1),
                        estimated=round(month.estimated, 1),
                        feeds=month.feeds,
                    )
                    for month in use.months
                ],
            )
            for use in found.fertilizers
        ],
    )


def _answers_out(plant: report.PlantAnswers) -> PlantAnswersOut:
    return PlantAnswersOut(
        plant_id=plant.plant_id,
        nickname=plant.nickname,
        too_dry=plant.too_dry,
        just_right=plant.just_right,
        still_wet=plant.still_wet,
    )


@router.get("/household/care-log.csv", response={200: None})
def care_log_csv(request: HttpRequest) -> StreamingHttpResponse:
    """The household's whole care log as a spreadsheet (CSV), oldest first, in the person's
    language and units: for making your own graphs. Any member may download it, as any member
    can read the care log. Not a backup: use the export for that."""
    membership = require_role(request, Role.VIEWER)
    response = StreamingHttpResponse(
        care_log.care_log_rows(membership.household, membership.user),
        content_type="text/csv; charset=utf-8",
    )
    day = timezone.localdate().isoformat()
    response["Content-Disposition"] = f'attachment; filename="{care_log.filename(day)}"'
    return response


@router.get("/household/report", response=ReportOut)
def household_report(request: HttpRequest) -> ReportOut:
    """Looking back: the household's care over the last 12 months, as plain facts."""
    household = require_role(request, Role.VIEWER).household
    found = report.household_report(household)
    return ReportOut(
        today=found.today,
        ready=found.ready,
        months=[
            MonthOnTimeOut(
                month=month.month,
                on_time=month.on_time,
                late=month.late,
                skipped=month.skipped,
            )
            for month in found.months
        ],
        best=[_answers_out(plant) for plant in found.best],
        worst=[_answers_out(plant) for plant in found.worst],
        trouble=SoilTroubleList(
            items=[
                SoilTroubleOut(
                    plant_id=plant.plant_id,
                    nickname=plant.nickname,
                    answer=Feedback(plant.answer),
                    times=plant.times,
                    of=plant.of,
                )
                for plant in found.trouble
            ],
            count=found.trouble_count,
        ),
        plants=PlantYearsOut(
            years=[
                YearOfPlantsOut(
                    year=year.year, added=year.added, given_away=year.given_away, lost=year.lost
                )
                for year in found.plants.years
            ],
            unknown_given_away=found.plants.unknown_given_away,
            unknown_lost=found.plants.unknown_lost,
        ),
        usage=_usage_out(found.usage),
    )


def _away_care_out(schedule: CareSchedule) -> AwayCareOut | None:
    due_on = schedule.due_on
    if due_on is None:
        return None
    return AwayCareOut(
        schedule_id=schedule.pk, care_type=_care_type_out(schedule.care_type), due_on=due_on
    )


@router.get("/household/away", response=AwayOut)
def going_away(request: HttpRequest, query: Query[AwayQuery]) -> AwayOut:
    """Going away: for these days, which plants will be fine, which to water well before
    leaving, and which need someone. An estimate, from the predictions as they are today."""
    household = require_role(request, Role.VIEWER).household
    found = away.away(household, query.first_day, query.last_day)
    return AwayOut(
        first_day=found.first_day,
        last_day=found.last_day,
        last_day_home=found.last_day_home,
        back_on=found.back_on,
        plants=[
            AwayPlantOut(
                plant=_task_plant_out(item.plant),
                group=item.group.value,
                watering=_away_care_out(item.watering) if item.watering else None,
                interval_days=item.watering.interval_days if item.watering else None,
                can_wait=[
                    care for each in item.can_wait if (care := _away_care_out(each)) is not None
                ],
            )
            for item in found.plants
        ],
    )


@router.get("/plants/{plant_id}/schedules", response=list[ScheduleOut])
def list_schedules(request: HttpRequest, plant_id: int) -> list[ScheduleOut]:
    """The plant's care schedules, each with when it's next due and why."""
    household = require_role(request, Role.VIEWER).household
    plant = _get_plant_for_schedules(household, plant_id)
    return [_schedule_out(schedule) for schedule in schedules.schedules_for(plant)]


@router.get("/plants/{plant_id}/routine-suggestion", response=list[SuggestionOut])
def suggest_routine(request: HttpRequest, plant_id: int) -> list[SuggestionOut]:
    """Schedules we'd suggest for care the plant has no schedule for yet: watering and
    fertilizing predicted from its care profile, and a few reminders every few weeks."""
    household = require_role(request, Role.VIEWER).household
    plant = _get_plant_for_schedules(household, plant_id)
    return [_suggestion_out(suggestion) for suggestion in schedules.suggest_routine(plant)]


@router.post("/plants/{plant_id}/routine", response={201: list[ScheduleOut]})
def accept_routine(
    request: HttpRequest, plant_id: int, data: RoutineIn
) -> Status[list[ScheduleOut]]:
    """Add the chosen schedules from the suggested routine, all or none."""
    household = require_role(request, Role.GARDENER).household
    plant = _get_plant_for_schedules(household, plant_id)
    added = schedules.accept_routine(
        plant, [schedules.ScheduleData(**item.model_dump()) for item in data.items]
    )
    return Status(201, [_schedule_out(schedule) for schedule in added])


@router.post("/plants/{plant_id}/schedules", response={201: ScheduleOut})
def create_schedule(request: HttpRequest, plant_id: int, data: ScheduleIn) -> Status[ScheduleOut]:
    household = require_role(request, Role.GARDENER).household
    plant = _get_plant_for_schedules(household, plant_id)
    schedule = schedules.create_schedule(plant, schedules.ScheduleData(**data.model_dump()))
    return Status(201, _schedule_out(schedule))


@router.put("/care-schedules/{schedule_id}", response=ScheduleOut)
def update_schedule(request: HttpRequest, schedule_id: int, data: ScheduleChangeIn) -> ScheduleOut:
    """Change a schedule's mode, interval, or whether it's in use."""
    household = require_role(request, Role.GARDENER).household
    schedule = _get_schedule(household, schedule_id)
    schedules.update_schedule(
        schedule,
        schedules.ScheduleData(care_type_id=schedule.care_type_id, **data.model_dump()),
    )
    return _schedule_out(schedule)


@router.delete("/care-schedules/{schedule_id}", response={204: None})
def delete_schedule(request: HttpRequest, schedule_id: int) -> Status[None]:
    household = require_role(request, Role.GARDENER).household
    schedules.delete_schedule(_get_schedule(household, schedule_id))
    return Status(204, None)


@router.put("/care-schedules/{schedule_id}/snooze", response=ScheduleOut)
def snooze_schedule(request: HttpRequest, schedule_id: int, data: SnoozeIn) -> ScheduleOut:
    """Put off due care until a day (up to two months ahead), or stop putting it off."""
    household = require_role(request, Role.GARDENER).household
    schedule = _get_schedule(household, schedule_id)
    schedules.snooze(schedule, data.until)
    return _schedule_out(schedule)


@router.post("/care-schedules/{schedule_id}/routine", response=ScheduleOut)
def accept_routine_suggestion(request: HttpRequest, schedule_id: int) -> ScheduleOut:
    """Match predicted watering to how often the person waters, as suggested."""
    household = require_role(request, Role.GARDENER).household
    return _schedule_out(learning.accept_routine(_get_schedule(household, schedule_id)))


@router.post("/care-schedules/{schedule_id}/routine/dismiss", response=ScheduleOut)
def dismiss_routine_suggestion(request: HttpRequest, schedule_id: int) -> ScheduleOut:
    """Don't suggest matching the routine for a while."""
    household = require_role(request, Role.GARDENER).household
    return _schedule_out(learning.dismiss_routine(_get_schedule(household, schedule_id)))


@router.delete("/care-schedules/{schedule_id}/routine", response=ScheduleOut)
def reset_routine(request: HttpRequest, schedule_id: int) -> ScheduleOut:
    """Go back to Sunfleck's own prediction."""
    household = require_role(request, Role.GARDENER).household
    return _schedule_out(learning.reset_routine(_get_schedule(household, schedule_id)))


# --- Looking back at a plant that died ---------------------------------------------------------


@router.get("/plants/{plant_id}/looking-back", response=LookBackOut)
def plant_look_back(request: HttpRequest, plant_id: int) -> LookBackOut:
    """The facts from a plant's history once it died, next to what Sunfleck suggested."""
    household = require_role(request, Role.VIEWER).household
    plant = get_plant(household, plant_id)
    if plant.status != PlantStatus.DECEASED:
        raise ApiError(409, "not_died", "Only for a plant that died.")
    facts = look_back.look_back(plant)
    return LookBackOut(
        arrived_on=facts.arrived_on,
        died_on=facts.died_on,
        watering=LookBackWateringOut(**vars(facts.watering)) if facts.watering else None,
        soil=LookBackSoilOut(
            too_dry=facts.soil.too_dry,
            just_right=facts.soil.just_right,
            still_wet=facts.soil.still_wet,
        )
        if facts.soil
        else None,
        light=LookBackLightOut(dli=facts.light.dli, ideal=facts.light.ideal)
        if facts.light
        else None,
        last_care=LookBackCareOut(
            care_type=_care_type_out(facts.last_care.care_type),
            performed_at=facts.last_care.performed_at,
        )
        if facts.last_care
        else None,
    )


# --- The symptom guide ------------------------------------------------------------------------


@router.get("/plants/{plant_id}/symptoms", response=SymptomGuideOut)
def plant_symptoms(
    request: HttpRequest, plant_id: int, query: Query[SymptomQuery]
) -> SymptomGuideOut:
    """What's wrong? The symptoms in the guide, and for the one asked about, its likely causes,
    ranked by the plant's own data, with the facts behind each."""
    household = require_role(request, Role.VIEWER).household
    plant = get_plant(household, plant_id)
    guide = symptom_guide()
    ranking = None
    if query.symptom is not None:
        symptom = next((item for item in guide if item.key == query.symptom), None)
        if symptom is None:
            raise ApiError(404, "symptom_not_found", "There's no such symptom in the guide.")
        site = plant.location.site if plant.location else None
        forecast = None
        if site is not None and plant.location and plant.location.kind == LocationKind.OUTDOOR:
            answer = registry.call_first("site_conditions", household, SiteConditions, site=site)
            forecast = answer.result if answer else None
        found = symptoms.plant_signals(plant, forecast)
        ranked = rank(symptom, found.true)
        ranking = SymptomRankingOut(
            symptom=symptom.key,
            most_likely=ranked.most_likely,
            causes=[
                SymptomCauseOut(
                    key=cause.key,
                    signals=[
                        SignalOut(code=code, details=found.true[code].details)
                        for code in cause.signals
                    ],
                )
                for cause in ranked.causes
            ],
            unchecked=[code for code in signals_of(symptom) if code in found.unchecked],
        )
    return SymptomGuideOut(symptoms=[item.key for item in guide], ranking=ranking)


# --- Early warnings ---------------------------------------------------------------------------


@router.post("/plants/{plant_id}/warnings/put-aside", response={204: None})
def put_warning_aside(request: HttpRequest, plant_id: int, data: WarningIn) -> Status[None]:
    """Don't show this early warning about the plant for a while (30 days); it comes back
    after that if it's still true."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    warnings.put_aside(plant, WarningKind(data.kind), plant_today(plant))
    return Status(204, None)


# --- Today ------------------------------------------------------------------------------------


@router.get("/today", response=TodayOut)
def today(request: HttpRequest, query: Query[TodayQuery]) -> TodayOut:
    """The household's overdue care and care due in the next few days, soonest first."""
    membership = require_role(request, Role.VIEWER)
    household = membership.household
    # Conditions first: new weather can change today's predictions.
    sites: list[SiteConditionsOut] = []
    forecasts: dict[int, SiteConditions] = {}
    for site in Site.objects.filter(household=household):
        for answer in registry.call("site_conditions", household, SiteConditions, site=site):
            sites.append(_conditions_out(site, answer.plugin_id, answer.result))
            forecasts.setdefault(site.pk, answer.result)
    unscheduled = list(schedules.unscheduled_plants(household).values_list("pk", flat=True))
    in_use, todays = schedules.household_schedules(household)
    can_act = Role(membership.role).includes(Role.GARDENER)
    return TodayOut(
        sites=sites,
        tasks=[_task_out(task) for task in schedules.tasks_due(in_use, todays, query.days_ahead)],
        warnings=[
            _warning_out(warning)
            for warning in [
                *warnings.weather_warnings(household, forecasts),
                *warnings.pattern_warnings(in_use, todays),
            ]
        ]
        if can_act
        else [],
        unscheduled_plants=len(unscheduled),
        unscheduled_plant_id=unscheduled[0] if len(unscheduled) == 1 else None,
    )
