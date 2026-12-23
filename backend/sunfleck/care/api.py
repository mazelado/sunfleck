"""Care API: care types, fertilizers, the care log, each plant's timeline of care and photos,
and care schedules with the suggested routine.

Everyone in the household can see care; Gardeners and Admins can log and change it.
"""

from django.http import HttpRequest, StreamingHttpResponse
from django.utils import timezone
from ninja import Query, Router, Status
from ninja.security import django_auth

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.permissions import require_role
from sunfleck.care import (
    away,
    care_log,
    findings,
    learning,
    look_back,
    milestones,
    report,
    schedules,
    selectors,
    services,
    symptoms,
    tried,
    usage,
    warnings,
    year,
)
from sunfleck.care.models import (
    CareEvent,
    CareSchedule,
    CareType,
    Feedback,
    Fertilizer,
    Strength,
    WarningKind,
)
from sunfleck.care.schemas import (
    AnswersOut,
    AwayCareOut,
    AwayOut,
    AwayPlantOut,
    AwayQuery,
    BulkCareIn,
    CareEventIn,
    CareEventOut,
    CareTypeIn,
    CareTypeOut,
    FertilizerIn,
    FertilizerMonthOut,
    FertilizerOut,
    FertilizerPage,
    FertilizerUseOut,
    FindingBringBackIn,
    FindingOut,
    FindingResponseIn,
    FindingsOut,
    FindingTriedOut,
    HistoryEntryOut,
    HistoryQuery,
    LastFertilizingOut,
    LearningOut,
    LookBackCareOut,
    LookBackLightOut,
    LookBackOut,
    LookBackSoilOut,
    LookBackWateringOut,
    MilestonePage,
    MilestonesQuery,
    MonthOnTimeOut,
    MonthOut,
    PlantAnswersOut,
    PlantYearsOut,
    ReportOut,
    RoutineIn,
    ScheduleChangeIn,
    ScheduleIn,
    ScheduleOut,
    ScheduleYearOut,
    SignalOut,
    SiteConditionsOut,
    SnoozeIn,
    SoilPeriodOut,
    SoilSummaryOut,
    SoilTroubleList,
    SoilTroubleOut,
    SuggestionOut,
    SymptomCauseOut,
    SymptomGuideOut,
    SymptomQuery,
    SymptomRankingOut,
    TimelineItemOut,
    TimelinePage,
    TimelineQuery,
    TodayOut,
    TodayQuery,
    UsageOut,
    WarningIn,
    WaterMonthOut,
    WorthALookList,
    WorthALookOut,
    YearOfPlantsOut,
    care_type_out,
    change_out,
    conditions_out,
    event_out,
    fertilizer_out,
    milestone_page,
    schedule_out,
    suggestion_out,
    task_out,
    task_plant_out,
    warning_out,
)
from sunfleck.core import limits
from sunfleck.core.errors import ApiError
from sunfleck.core.pagination import ListQuery, paginate
from sunfleck.places.models import LocationKind, Site
from sunfleck.plants.models import Plant, PlantStatus
from sunfleck.plants.schemas import photo_out
from sunfleck.plants.selectors import get_plant
from sunfleck.plants.time import plant_today
from sunfleck.plugins.registry import registry
from sunfleck.plugins.types import SiteConditions
from sunfleck.prediction.engine import FEEDBACK_LIMITS
from sunfleck.prediction.symptoms import rank, signals_of
from sunfleck.taxonomy.selectors import symptom_guide

router = Router(tags=["care"], auth=django_auth)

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


def _get_watering_schedule(household: Household, schedule_id: int, why: str) -> CareSchedule:
    """As `_get_schedule`, refusing (with `why`) a schedule that isn't for watering."""
    schedule = _get_schedule(household, schedule_id)
    if not schedule.care_type.counts_as_watering:
        raise ApiError(422, "not_watering", why)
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
    return [care_type_out(care_type) for care_type in services.care_types_for(household)]


@router.post("/care-types", response={201: CareTypeOut})
def create_care_type(request: HttpRequest, data: CareTypeIn) -> Status[CareTypeOut]:
    household = require_role(request, Role.GARDENER).household
    care_type = services.create_care_type(household, services.CareTypeData(**data.model_dump()))
    return Status(201, care_type_out(care_type))


@router.put("/care-types/{care_type_id}", response=CareTypeOut)
def update_care_type(request: HttpRequest, care_type_id: int, data: CareTypeIn) -> CareTypeOut:
    household = require_role(request, Role.GARDENER).household
    care_type = _get_care_type(household, care_type_id)
    services.update_care_type(care_type, services.CareTypeData(**data.model_dump()))
    return care_type_out(care_type)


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
        items=[fertilizer_out(item, found.get(item.pk)) for item in items], count=count
    )


def _bottles(household: Household, fertilizers: list[Fertilizer]) -> dict[int, usage.Bottle]:
    """Their bottles, with no queries at all when none has one."""
    if not any(fertilizer.bottle_amount for fertilizer in fertilizers):
        return {}
    return usage.bottles(fertilizers, services.household_today(household))


def _with_bottle(fertilizer: Fertilizer) -> FertilizerOut:
    bottles = _bottles(fertilizer.household, [fertilizer])
    return fertilizer_out(fertilizer, bottles.get(fertilizer.pk))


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
    return Status(201, event_out(event))


@router.post("/care-events/bulk", response={201: list[CareEventOut]})
def log_care_for_plants(request: HttpRequest, data: BulkCareIn) -> Status[list[CareEventOut]]:
    """Log the same care for several plants at once, e.g. watering a whole room; all or none."""
    membership = require_role(request, Role.GARDENER)
    events = services.log_care_for_plants(
        membership.household, data.plant_ids, data.to_data(), membership.user
    )
    return Status(201, [event_out(event) for event in events])


@router.put("/care-events/{event_id}", response=CareEventOut)
def update_care_event(request: HttpRequest, event_id: int, data: CareEventIn) -> CareEventOut:
    household = require_role(request, Role.GARDENER).household
    event = _get_event(household, event_id)
    services.update_care_event(event, data.to_data())
    return event_out(event)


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
                care_event=event_out(item.care_event) if item.care_event else None,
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
            care_event=event_out(entry.event),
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
    schedule = _get_watering_schedule(household, schedule_id, "Only watering has soil feedback.")
    recent, earlier = selectors.soil_summary(schedule, plant_today(schedule.plant))
    return SoilSummaryOut(recent=_soil_period_out(recent), earlier=_soil_period_out(earlier))


@router.get("/care-schedules/{schedule_id}/learning", response=LearningOut)
def schedule_learning(request: HttpRequest, schedule_id: int) -> LearningOut:
    """How Sunfleck learns a watering schedule: how many soil answers it learned from, how far
    they move the interval now and can, and the last few changes of the interval, with why.
    Watering schedules only."""
    household = require_role(request, Role.VIEWER).household
    schedule = _get_watering_schedule(
        household, schedule_id, "Only watering learns from the soil answers."
    )
    factor = findings.stored_feedback(schedule)
    lowest, highest = FEEDBACK_LIMITS
    return LearningOut(
        soil_answers=findings.soil_answers(schedule),
        feedback=float(factor["multiplier"]) if factor else None,
        lowest=lowest,
        highest=highest,
        changes=[
            change
            for change in map(change_out, selectors.interval_changes(schedule))
            if change is not None
        ],
    )


@router.get("/care-schedules/{schedule_id}/year", response=ScheduleYearOut)
def schedule_year(request: HttpRequest, schedule_id: int) -> ScheduleYearOut:
    """A plant's year: how often it was watered month by month, next to what Sunfleck
    predicted, with the soil answers, and the water and fertilizer it was given. Watering
    schedules only."""
    household = require_role(request, Role.VIEWER).household
    schedule = _get_watering_schedule(household, schedule_id, "Only watering has a year to show.")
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
                in_flower_days=month.in_flower_days,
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
    limits.per_member(request, "download", limits.DOWNLOADS_PER_MINUTE)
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
        schedule_id=schedule.pk, care_type=care_type_out(schedule.care_type), due_on=due_on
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
                plant=task_plant_out(item.plant),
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
    return [schedule_out(schedule) for schedule in schedules.schedules_for(plant)]


@router.get("/plants/{plant_id}/routine-suggestion", response=list[SuggestionOut])
def suggest_routine(request: HttpRequest, plant_id: int) -> list[SuggestionOut]:
    """Schedules we'd suggest for care the plant has no schedule for yet: watering and
    fertilizing predicted from its care profile, and a few reminders every few weeks."""
    household = require_role(request, Role.VIEWER).household
    plant = _get_plant_for_schedules(household, plant_id)
    return [suggestion_out(suggestion) for suggestion in schedules.suggest_routine(plant)]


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
    return Status(201, [schedule_out(schedule) for schedule in added])


@router.post("/plants/{plant_id}/schedules", response={201: ScheduleOut})
def create_schedule(request: HttpRequest, plant_id: int, data: ScheduleIn) -> Status[ScheduleOut]:
    household = require_role(request, Role.GARDENER).household
    plant = _get_plant_for_schedules(household, plant_id)
    schedule = schedules.create_schedule(plant, schedules.ScheduleData(**data.model_dump()))
    return Status(201, schedule_out(schedule))


@router.put("/care-schedules/{schedule_id}", response=ScheduleOut)
def update_schedule(request: HttpRequest, schedule_id: int, data: ScheduleChangeIn) -> ScheduleOut:
    """Change a schedule's mode, interval, or whether it's in use."""
    household = require_role(request, Role.GARDENER).household
    schedule = _get_schedule(household, schedule_id)
    schedules.update_schedule(
        schedule,
        schedules.ScheduleData(care_type_id=schedule.care_type_id, **data.model_dump()),
    )
    return schedule_out(schedule)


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
    return schedule_out(schedule)


@router.post("/care-schedules/{schedule_id}/routine", response=ScheduleOut)
def accept_routine_suggestion(request: HttpRequest, schedule_id: int) -> ScheduleOut:
    """Match predicted watering to how often the person waters, as suggested."""
    household = require_role(request, Role.GARDENER).household
    return schedule_out(learning.accept_routine(_get_schedule(household, schedule_id)))


@router.post("/care-schedules/{schedule_id}/routine/dismiss", response=ScheduleOut)
def dismiss_routine_suggestion(request: HttpRequest, schedule_id: int) -> ScheduleOut:
    """Don't suggest matching the routine for a while."""
    household = require_role(request, Role.GARDENER).household
    return schedule_out(learning.dismiss_routine(_get_schedule(household, schedule_id)))


@router.delete("/care-schedules/{schedule_id}/routine", response=ScheduleOut)
def reset_routine(request: HttpRequest, schedule_id: int) -> ScheduleOut:
    """Go back to Sunfleck's own prediction."""
    household = require_role(request, Role.GARDENER).household
    return schedule_out(learning.reset_routine(_get_schedule(household, schedule_id)))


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
            care_type=care_type_out(facts.last_care.care_type),
            performed_at=facts.last_care.performed_at,
        )
        if facts.last_care
        else None,
    )


# --- Milestones ---------------------------------------------------------------------------------


@router.get("/plants/{plant_id}/milestones", response=MilestonePage)
def plant_milestones(request: HttpRequest, plant_id: int, query: Query[ListQuery]) -> MilestonePage:
    """The milestones a plant has reached, newest first: none once it died or was given away."""
    household = require_role(request, Role.VIEWER).household
    plants = Plant.objects.select_related("location__site", "parent", "household")
    plant = get_plant(household, plant_id, plants)
    return milestone_page(milestones.milestones([plant]), query)


@router.get("/milestones", response=MilestonePage)
def household_milestones(request: HttpRequest, query: Query[MilestonesQuery]) -> MilestonePage:
    """The milestones the household's plants reached lately, newest first."""
    household = require_role(request, Role.VIEWER).household
    return milestone_page(milestones.household_milestones(household, query.days), query)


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


# --- What its data shows ---------------------------------------------------------------------


@router.get("/plants/{plant_id}/findings", response=FindingsOut)
def plant_findings(request: HttpRequest, plant_id: int) -> FindingsOut:
    """What the plant's data shows, most important first, each with the facts behind it, for
    the app to word with one thing to try. Only for Gardeners and Admins, who can act on them."""
    household = require_role(request, Role.GARDENER).household
    return _findings_out(get_plant(household, plant_id))


@router.post("/plants/{plant_id}/findings/respond", response=FindingsOut)
def respond_to_finding(request: HttpRequest, plant_id: int, data: FindingResponseIn) -> FindingsOut:
    """Note that what a finding suggests was tried today (its page then shows the soil answers
    before and since), or put it aside for a while. Answers the plant's findings, updated."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    limits.per_member(request, "finding_response", limits.FINDING_RESPONSES_PER_MINUTE)
    tried.respond(plant, data.code, data.kind, data.note)
    return _findings_out(plant)


@router.post("/plants/{plant_id}/findings/bring-back", response=FindingsOut)
def bring_finding_back(
    request: HttpRequest, plant_id: int, data: FindingBringBackIn
) -> FindingsOut:
    """Undo putting a finding aside. Answers the plant's findings, updated."""
    household = require_role(request, Role.GARDENER).household
    plant = get_plant(household, plant_id)
    tried.bring_back(plant, data.code)
    return _findings_out(plant)


def _findings_out(plant: Plant) -> FindingsOut:
    found = findings.plant_findings(plant)
    return FindingsOut(
        findings=[
            FindingOut(
                code=finding.code,
                good=finding.good,
                details=finding.details,
                tried=_tried_out(finding.tried) if finding.tried else None,
                still_true=finding.still_true,
            )
            for finding in found.findings
        ],
        soil_answers=found.soil_answers,
    )


def _tried_out(result: tried.Tried) -> FindingTriedOut:
    def answers(counts: tried.Answers | None) -> AnswersOut | None:
        if counts is None:
            return None
        return AnswersOut(
            too_dry=counts.too_dry, just_right=counts.just_right, still_wet=counts.still_wet
        )

    return FindingTriedOut(
        on=result.on,
        note=result.note,
        repotted=result.repotted,
        before=answers(result.before),
        since=answers(result.since),
    )


@router.get("/household/worth-a-look", response=WorthALookList)
def household_worth_a_look(request: HttpRequest) -> WorthALookList:
    """The plants whose data suggests a change, for the top of Looking back. Only for Gardeners
    and Admins, who can act on it."""
    household = require_role(request, Role.GARDENER).household
    found = findings.worth_a_look(household)
    return WorthALookList(
        items=[
            WorthALookOut(plant_id=item.plant.pk, nickname=item.plant.nickname, findings=item.codes)
            for item in found[: findings.WORTH_A_LOOK]
        ],
        count=len(found),
    )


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
            sites.append(conditions_out(site, answer.plugin_id, answer.result))
            forecasts.setdefault(site.pk, answer.result)
    unscheduled = list(schedules.unscheduled_plants(household).values_list("pk", flat=True))
    in_use, todays = schedules.household_schedules(household)
    can_act = Role(membership.role).includes(Role.GARDENER)
    return TodayOut(
        sites=sites,
        tasks=[task_out(task) for task in schedules.tasks_due(in_use, todays, query.days_ahead)],
        warnings=[
            warning_out(warning)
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
