"""Care schedules: suggesting a routine, and keeping each schedule's prediction up to date.

The prediction engine (sunfleck.prediction) does the calculation; this module gathers its
inputs from the database and stores the results. A schedule is recalculated when it's created
or changed, and when it's read if it's out of date: on a new day, or after something it
depends on changed (its plant, location, light, care log, or care profile; see signals.py).
The worker recalculates them every hour, shortly after each site's day begins (see tasks.py),
so reading them rarely has to; `manage.py recalculate_schedules` recalculates them all now.
"""

import json
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from django.db import IntegrityError, transaction
from django.db.models import F, Max, OuterRef, Prefetch, Q, QuerySet, Subquery
from django.db.models import Window as OverWindow
from django.db.models.functions import RowNumber
from django.utils import timezone

from sunfleck.accounts.models import Household
from sunfleck.care.models import (
    FERTILIZING,
    CareEvent,
    CareSchedule,
    CareType,
    FertilizerForm,
    ScheduleAdjustment,
    ScheduleMode,
    ScheduleOrigin,
)
from sunfleck.care.services import CareError, care_types_for
from sunfleck.places.humidity import location_humidity
from sunfleck.places.light import grow_light_dli, ppfd_at
from sunfleck.places.models import BedType, LightSourceKind, LocationKind, Site
from sunfleck.places.time import default_zone_name
from sunfleck.plants.models import CARED_FOR, Plant, PlantLight, PlantStatus
from sunfleck.plants.time import plant_today, plant_zone
from sunfleck.plugins import services as plugin_services
from sunfleck.plugins.registry import registry
from sunfleck.plugins.types import CareContext
from sunfleck.prediction.calibration import Calibration
from sunfleck.prediction.engine import (
    AMOUNTS,
    FEEDBACK_MEMORY,
    WORKED_OUT,
    Adjustment,
    Conditions,
    Factor,
    History,
    Prediction,
    Profile,
    predict_fertilizing,
    predict_fixed,
    predict_watering,
)
from sunfleck.prediction.light import GrowLight, Window
from sunfleck.sensors import kinds as sensor_kinds
from sunfleck.sensors import selectors as sensor_selectors
from sunfleck.sensors.models import LocationSensor, LocationSensorDay, PlantSensor, Sensor

# Care that isn't predicted, suggested for every plant, or only indoor ones:
# (care type key, every so many days, indoor only).
SUGGESTED_FIXED = [("rotate", 14, True), ("pest_check", 30, False)]


def can_predict(care_type: CareType) -> bool:
    """Whether the engine can predict this care: watering of any kind, and fertilizing."""
    return care_type.counts_as_watering or care_type.is_fertilizing


# Today where the plant grows, under the name predictions have long used.
local_today = plant_today


# --- Inputs -----------------------------------------------------------------------------------


def conditions_for(plant: Plant) -> Conditions:
    """Where and how the plant grows, as the engine needs it."""
    plant_only = Conditions(
        pot_diameter_cm=plant.container_diameter_cm,
        pot_height_cm=plant.container_height_cm,
        pot_material=plant.container_material or None,
        dormant=plant.status == PlantStatus.DORMANT,
        propagating=plant.status == PlantStatus.PROPAGATING,
    )
    location = plant.location
    if location is None:
        return plant_only
    if location.kind == LocationKind.OUTDOOR:
        width, length = location.bed_width_cm, location.bed_length_cm
        return replace(
            plant_only,
            indoor=False,
            latitude=location.site.latitude,
            exposure=location.exposure or None,
            raised_bed=location.bed_type == BedType.RAISED,
            bed_area_m2=width * length / 10_000 if width and length else None,
        )
    windows, grow_lights = plant_lights(plant)
    humidity = location_humidity(location)
    return replace(
        plant_only,
        indoor=True,
        latitude=location.site.latitude,
        windows=windows,
        grow_lights=grow_lights,
        temperature_min_c=location.temperature_min_c,
        temperature_max_c=location.temperature_max_c,
        humidity_percent=humidity.percent if humidity else None,
        humidity_estimated=humidity.estimated if humidity else False,
    )


def with_measured_air(
    conditions: Conditions, air: Iterable[tuple[Sensor, Mapping[date, float]]], today: date
) -> Conditions:
    """The conditions with what these air sensors measured over the last week, instead of the
    room's settings; of two of a kind, the later one with enough days wins.

    Indoors only: outdoors, the weather plugin covers the air.
    """
    if not conditions.indoor:
        return conditions
    for sensor, days in air:
        value = sensor_selectors.air_week(sensor.kind, days, today).value
        if value is None:
            continue
        if sensor.kind == sensor_kinds.TEMPERATURE:
            conditions = replace(
                conditions,
                temperature_min_c=value,
                temperature_max_c=value,
                temperature_sensor=sensor.name,
            )
        else:
            conditions = replace(
                conditions,
                humidity_percent=value,
                humidity_estimated=False,
                humidity_sensor=sensor.name,
            )
    return conditions


def plant_lights(plant: Plant) -> tuple[tuple[Window, ...], tuple[GrowLight, ...]]:
    """The windows and grow lights in use that reach the plant. Reads `plant.light_links`,
    so prefetch `light_links__light_source` when doing this for many plants."""
    windows = []
    grow_lights = []
    for link in plant.light_links.all():
        light = link.light_source
        if not light.enabled:
            continue
        if light.kind == LightSourceKind.WINDOW and light.direction:
            windows.append(Window(light.direction, link.distance_cm))
        elif light.ppfd and light.on_time and light.off_time:
            ppfd = ppfd_at(light.ppfd, light.ppfd_distance_cm, link.distance_cm)
            grow_lights.append(GrowLight(grow_light_dli(ppfd, light.on_time, light.off_time)))
    return tuple(windows), tuple(grow_lights)


def _slow_release_days(form: str | None, lasts_weeks: int | None) -> int | None:
    """How long the fertilizer given feeds for, if it's slow-release and that's known."""
    return lasts_weeks * 7 if form == FertilizerForm.SLOW_RELEASE and lasts_weeks else None


@dataclass
class Histories:
    """The care history of one or more plants, and their soil sensors, read in a few queries
    for all of them (see `load_histories`)."""

    # The latest care of each type for each plant, and of any kind of watering.
    last: dict[tuple[int, int], datetime]
    last_watering: dict[int, datetime]
    # Each plant's latest soil feedback on watering, oldest first.
    feedback: dict[int, list[str]]
    # The last amounts of water given to each plant in the pot it's in now (in ml), if there
    # are enough to learn from, and the soil feedback since the first of them.
    amounts: dict[int, list[int]] = field(default_factory=dict)
    amount_feedback: dict[int, list[str]] = field(default_factory=dict)
    # For plants whose latest fertilizing was with a slow-release fertilizer: how many days it
    # feeds for.
    slow_release: dict[int, int] = field(default_factory=dict)
    # Each plant's soil moisture sensor, if it has one, and what the answers say about it.
    soil_sensors: dict[int, PlantSensor] = field(default_factory=dict)
    calibrations: dict[int, Calibration] = field(default_factory=dict)
    # Each plant's air temperature and humidity sensors, with their recent full days.
    air: dict[int, list[tuple[Sensor, Mapping[date, float]]]] = field(default_factory=dict)
    # The same for the sensors of the rooms they're in, by location id.
    room_air: dict[int, list[tuple[Sensor, Mapping[date, float]]]] = field(default_factory=dict)

    def history(self, plant: Plant, care_type: CareType, started_on: date) -> History:
        """When this care was last done, and (for watering) recent soil feedback.

        Any kind of watering counts for a watering schedule. Skipped care counts too: checking
        and deciding not to water starts the wait again.
        """
        if care_type.counts_as_watering:
            last = self.last_watering.get(plant.pk)
            feedback = self.feedback.get(plant.pk, [])
            learns = plant.household.learn_water_amounts
        else:
            last = self.last.get((plant.pk, care_type.pk))
            feedback = []
            learns = False
        return History(
            last_done=last.astimezone(plant_zone(plant)).date() if last else None,
            started_on=started_on,
            feedback=feedback,
            amounts_ml=self.amounts.get(plant.pk, []) if learns else [],
            amount_feedback=self.amount_feedback.get(plant.pk, []),
            slow_release_days=self.slow_release.get(plant.pk) if care_type.is_fertilizing else None,
        )


def load_histories(plant_ids: Iterable[int]) -> Histories:
    """The care history of these plants, for predicting one or many of their schedules."""
    ids = set(plant_ids)
    last: dict[tuple[int, int], datetime] = {}
    last_watering: dict[int, datetime] = {}
    latest = (
        CareEvent.objects.filter(plant_id__in=ids)
        .values_list("plant_id", "care_type_id", "care_type__counts_as_watering", "care_type__key")
        .annotate(latest=Max("performed_at"))
        .order_by()
    )
    fed: set[int] = set()
    for plant_id, care_type_id, counts_as_watering, key, performed_at in latest:
        last[plant_id, care_type_id] = performed_at
        if key == "fertilize":  # only the built-in type has a key
            fed.add(plant_id)
        if counts_as_watering and performed_at > last_watering.get(
            plant_id, datetime.min.replace(tzinfo=UTC)
        ):
            last_watering[plant_id] = performed_at
    recent = (
        CareEvent.objects.filter(plant_id__in=last_watering, care_type__counts_as_watering=True)
        .exclude(feedback="")
        .annotate(
            rank=OverWindow(
                RowNumber(),
                partition_by=F("plant_id"),
                order_by=[F("performed_at").desc(), F("id").desc()],
            )
        )
        .filter(rank__lte=FEEDBACK_MEMORY)
        .order_by("plant_id", "-rank")
        .values_list("plant_id", "feedback", "performed_at")
    )
    amounts, amounts_from = _amounts_given(last_watering)
    feedback: dict[int, list[str]] = {}
    amount_feedback: dict[int, list[str]] = {}
    for plant_id, value, performed_at in recent:
        feedback.setdefault(plant_id, []).append(value)
        if plant_id in amounts_from and performed_at >= amounts_from[plant_id]:
            amount_feedback.setdefault(plant_id, []).append(value)
    fertilized = (
        CareEvent.objects.filter(FERTILIZING, plant_id__in=fed)
        .annotate(
            rank=OverWindow(
                RowNumber(),
                partition_by=F("plant_id"),
                order_by=[F("performed_at").desc(), F("id").desc()],
            )
        )
        .filter(rank=1)
        .values_list("plant_id", "fertilizer__form", "fertilizer__lasts_weeks")
    )
    slow_release = {
        plant_id: days
        for plant_id, form, weeks in fertilized
        if (days := _slow_release_days(form, weeks)) is not None
    }
    sensors = list(
        PlantSensor.objects.filter(
            plant_id__in=ids, kind__in=(sensor_kinds.SOIL_MOISTURE, *sensor_kinds.AIR_KINDS)
        )
    )
    soil_sensors = {
        sensor.plant_id: sensor for sensor in sensors if sensor.kind == sensor_kinds.SOIL_MOISTURE
    }
    full_days = sensor_selectors.air_days(sensors)
    air: dict[int, list[tuple[Sensor, Mapping[date, float]]]] = {}
    for sensor in sensors:
        if sensor.pk in full_days:
            air.setdefault(sensor.plant_id, []).append((sensor, full_days[sensor.pk]))
    rooms = list(LocationSensor.objects.filter(location__plants__in=ids).distinct())
    room_days = sensor_selectors.air_days(rooms, LocationSensorDay)
    room_air: dict[int, list[tuple[Sensor, Mapping[date, float]]]] = {}
    for room in rooms:
        if room.pk in room_days:
            room_air.setdefault(room.location_id, []).append((room, room_days[room.pk]))
    calibrations = sensor_selectors.calibrations(soil_sensors.values())
    return Histories(
        last=last,
        last_watering=last_watering,
        feedback=feedback,
        amounts=amounts,
        amount_feedback=amount_feedback,
        slow_release=slow_release,
        soil_sensors=soil_sensors,
        calibrations=calibrations,
        air=air,
        room_air=room_air,
    )


def _amounts_given(
    plant_ids: Iterable[int],
) -> tuple[dict[int, list[int]], dict[int, datetime]]:
    """The last AMOUNTS amounts of water given to each plant in the pot it's in now, and when
    the first of them was given. Plants without that many are left out."""
    repotted = CareEvent.objects.filter(
        plant=OuterRef("plant"), care_type__key="repot", skipped=False
    ).order_by("-performed_at")
    rows = (
        CareEvent.objects.filter(
            plant_id__in=plant_ids, care_type__counts_as_watering=True, amount_ml__isnull=False
        )
        .annotate(
            rank=OverWindow(
                RowNumber(),
                partition_by=F("plant_id"),
                order_by=[F("performed_at").desc(), F("id").desc()],
            )
        )
        .filter(rank__lte=AMOUNTS)
        .annotate(repotted_at=Subquery(repotted.values("performed_at")[:1]))
        .order_by("plant_id", "-rank")
        .values_list(
            "plant_id", "amount_ml", "performed_at", "repotted_at", "plant__pot_changed_at"
        )
    )
    given: dict[int, list[int]] = {}
    first: dict[int, datetime] = {}
    for plant_id, amount, performed_at, *new_pot in rows:
        if amount is None or any(at and performed_at <= at for at in new_pot):
            continue
        given.setdefault(plant_id, []).append(amount)
        first.setdefault(plant_id, performed_at)
    enough = {plant_id: amounts for plant_id, amounts in given.items() if len(amounts) == AMOUNTS}
    return enough, {plant_id: first[plant_id] for plant_id in enough}


# --- Predictions ------------------------------------------------------------------------------


def predict(schedule: CareSchedule, today: date, histories: Histories | None = None) -> Prediction:
    """The schedule's prediction for `today` (whether or not it's saved). Pass
    `histories` when predicting several, so the care history is read once."""
    if not schedule.enabled:
        return Prediction(None, None, (Factor("not_in_use"),))
    if histories is None:
        histories = load_histories([schedule.plant_id])
    history = histories.history(schedule.plant, schedule.care_type, schedule.started_on)
    if schedule.mode == ScheduleMode.FIXED:
        return predict_fixed(schedule.fixed_interval_days or 1, history)
    archetype = schedule.plant.effective_care_profile
    if archetype is None:
        return Prediction(None, None, (Factor("no_care_profile"),))
    profile = Profile.from_dataset(archetype.profile)
    # The plant's own sensors last, so they win over the room's.
    air = [
        *histories.room_air.get(schedule.plant.location_id or 0, ()),
        *histories.air.get(schedule.plant_id, ()),
    ]
    conditions = with_measured_air(conditions_for(schedule.plant), air, today)
    if schedule.care_type.counts_as_watering:
        history = replace(history, amount_learned=amount_learned(schedule.factors))
        context = CareContext(
            plant=schedule.plant,
            site=schedule.plant.location.site if schedule.plant.location else None,
            care_type=schedule.care_type,
            today=today,
            profile=profile,
            conditions=conditions,
            last_done=history.last_done,
            started_on=history.started_on,
        )
        extra = plugin_adjustments(context)
        if schedule.routine_multiplier != 1:
            # Matched to how often the person waters (see learning.py).
            routine = Factor(
                "your_routine",
                schedule.routine_multiplier,
                {"since": schedule.routine_set_on.isoformat() if schedule.routine_set_on else None},
            )
            extra.append(Adjustment(routine))
        sensor = histories.soil_sensors.get(schedule.plant_id)
        calibrated = histories.calibrations.get(sensor.pk) if sensor else None
        soil, why_not = sensor_selectors.soil_reading(sensor, calibrated, timezone.now())
        if why_not is not None:
            extra.append(Adjustment(why_not))
        return predict_watering(profile, conditions, history, today, extra, soil)
    return predict_fertilizing(profile, conditions, history, today)


def amount_learned(factors: Iterable[Mapping[str, Any]]) -> bool:
    """Whether the amount of water these factors suggest is the one usually given."""
    return any(
        factor.get("code") == "water_amount"
        and not WORKED_OUT.isdisjoint(factor.get("details") or {})
        for factor in factors
    )


def plugin_adjustments(context: CareContext) -> list[Adjustment]:
    """Factors from the household's plugins (e.g. weather) for a plant's watering.

    Answers that aren't adjustments, or whose details can't be stored, are left out and
    reported as the plugin's error.
    """
    household = context.plant.household
    adjustments = []
    for answer in registry.call("care_factors", household, context=context):
        for item in answer.result:
            try:
                if not isinstance(item, Adjustment):
                    raise TypeError(f"expected an Adjustment, got {type(item).__name__}")
                json.dumps(item.factor.details)
            except (TypeError, ValueError) as exc:
                plugin_services.record_error(household, answer.plugin_id, "care_factors", exc)
                continue
            adjustments.append(item)
    return adjustments


def factors_json(factors: Iterable[Factor]) -> list[dict[str, Any]]:
    return [
        {"code": factor.code, "multiplier": round(factor.multiplier, 3), "details": factor.details}
        for factor in factors
    ]


def recalculate(
    schedule: CareSchedule, today: date | None = None, histories: Histories | None = None
) -> CareSchedule:
    """Bring the schedule's prediction up to date, recording it if it changed."""
    today = today or local_today(schedule.plant)
    prediction = predict(schedule, today, histories)
    factors = factors_json(prediction.factors)
    changed = (schedule.interval_days, schedule.next_due, schedule.factors) != (
        prediction.interval_days,
        prediction.next_due,
        factors,
    )
    if not changed and schedule.calculated_on == today:
        return schedule
    # The snooze is kept: the due date also moves when the plant is edited or the weather
    # changes, and the care was still put off. Logging the care ends it (`end_snoozes`).
    schedule.interval_days = prediction.interval_days
    schedule.next_due = prediction.next_due
    schedule.factors = factors
    schedule.calculated_on = today
    schedule.save(
        update_fields=[
            "interval_days",
            "next_due",
            "factors",
            "calculated_on",
            "updated_at",
        ]
    )
    if changed:
        ScheduleAdjustment.objects.create(
            schedule=schedule,
            calculated_at=timezone.now(),
            interval_days=prediction.interval_days,
            next_due=prediction.next_due,
            factors=factors,
        )
    return schedule


def refresh(
    schedule: CareSchedule, today: date, histories: Histories | None = None
) -> CareSchedule:
    """Recalculate the schedule if it's out of date."""
    if schedule.calculated_on != today:
        recalculate(schedule, today, histories)
    return schedule


# What predictions read from a schedule's plant: load it with the schedules when recalculating
# many (`plant__` in front for a CareSchedule query).
PLANT_RELATED = ("household", "location__site__household", "taxon__archetype", "care_profile")


def plant_lights_prefetch(prefix: str = "") -> Prefetch[Any]:
    """Prefetch the lights reaching the plant (`prefix`: e.g. "plant__" from a schedule)."""
    return Prefetch(
        f"{prefix}light_links", queryset=PlantLight.objects.select_related("light_source")
    )


def refresh_all(schedules: list[CareSchedule], todays: dict[int, date]) -> None:
    """Recalculate those of the schedules that are out of date (`todays`: each plant's today,
    by plant id), reading what they share once: the plants' care history, the households'
    plugin settings and what plugins remember (e.g. a site's weather). Load the schedules with
    PLANT_RELATED and the lights (`plant_lights_prefetch("plant__")`)."""
    stale = [s for s in schedules if s.calculated_on != todays[s.plant_id]]
    if not stale:
        return
    histories = load_histories(s.plant_id for s in stale)
    with plugin_services.remembering():
        for schedule in stale:
            recalculate(schedule, todays[schedule.plant_id], histories)


def schedules_for(plant: Plant) -> list[CareSchedule]:
    """The plant's schedules, each up to date."""
    today = local_today(plant)
    schedules = list(
        plant.schedules.select_related("care_type").order_by(
            F("care_type__household_id").asc(nulls_first=True), "care_type_id"
        )
    )
    for schedule in schedules:
        schedule.plant = plant  # already loaded, with its location and profile
    refresh_all(schedules, {plant.pk: today})
    return schedules


def recalculate_all() -> int:
    """Recalculate every schedule; return how many there are."""
    plants = Plant.objects.filter(schedules__isnull=False).distinct()
    count = 0
    for plant in plants.select_related(
        "household", "location__site", "taxon__archetype", "care_profile"
    ).iterator():
        count += len(schedules_for(plant))
    return count


def out_of_date() -> QuerySet[CareSchedule]:
    """The schedules not yet calculated for their site's today (or marked out of date).

    "Today" is each site's own, so a site's schedules become out of date when its day begins.
    """
    now = timezone.now()
    default = default_zone_name()
    # Plants without a location grow in their household's zone: its first site's, or the
    # default zone for a household without a site.
    first_zone: dict[int, str] = {}
    for household_id, zone in Site.objects.order_by("household_id", "pk").values_list(
        "household_id", "timezone"
    ):
        first_zone.setdefault(household_id, zone)
    zones = set(Site.objects.values_list("timezone", flat=True)) | {default}
    stale = Q()
    for zone in zones:
        try:
            today = now.astimezone(ZoneInfo(zone)).date()
        except (ValueError, KeyError):  # pragma: no cover - sites' zones are checked when saved
            continue
        in_zone = Q(plant__location__site__timezone=zone)
        homes = [household for household, first in first_zone.items() if first == zone]
        if homes:
            in_zone |= Q(plant__location__isnull=True, plant__household_id__in=homes)
        if zone == default:
            in_zone |= Q(plant__location__isnull=True) & ~Q(
                plant__household_id__in=list(first_zone)
            )
        stale |= in_zone & (Q(calculated_on__isnull=True) | ~Q(calculated_on=today))
    return CareSchedule.objects.filter(stale)


# Schedules recalculated together by the worker, so their plants' history fits in memory.
BATCH_SIZE = 500


def recalculate_out_of_date() -> int:
    """Recalculate the schedules whose site has begun a new day since they were last
    calculated, or that were marked out of date; return how many. Run every hour by the
    worker, so the day's first request (e.g. Today) finds them done."""
    stale = (
        out_of_date()
        .select_related("care_type", *(f"plant__{field}" for field in PLANT_RELATED))
        .prefetch_related(plant_lights_prefetch("plant__"))
        .order_by("plant_id", "care_type_id")
    )
    count = 0
    for batch in _batches(stale.iterator(chunk_size=BATCH_SIZE), BATCH_SIZE):
        todays: dict[int, date] = {}
        for schedule in batch:
            todays.setdefault(schedule.plant_id, local_today(schedule.plant))
        refresh_all(batch, todays)
        count += len(batch)
    return count


def _batches(items: Iterable[CareSchedule], size: int) -> Iterable[list[CareSchedule]]:
    batch: list[CareSchedule] = []
    for item in items:
        batch.append(item)
        if len(batch) == size:
            yield batch
            batch = []
    if batch:
        yield batch


# --- Due care ---------------------------------------------------------------------------------

# Plants that are still being looked after.


@dataclass(frozen=True)
class Task:
    """Care that's due: a schedule, and how many days until it's due (negative: overdue)."""

    schedule: CareSchedule
    due_on: date
    days_until: int


def household_schedules(household: Household) -> tuple[list[CareSchedule], dict[int, date]]:
    """The schedules in use for the household's plants that are looked after, each up to date,
    with each plant's today (by plant id), in its site's time zone."""
    schedules = list(
        CareSchedule.objects.filter(
            plant__household=household, plant__status__in=CARED_FOR, enabled=True
        )
        .select_related(
            "care_type",
            "plant__cover_photo",
            *(f"plant__{field}" for field in PLANT_RELATED),
        )
        .prefetch_related(plant_lights_prefetch("plant__"))
        .order_by("plant_id", "care_type_id")
    )
    todays: dict[int, date] = {}
    for schedule in schedules:
        todays.setdefault(schedule.plant_id, local_today(schedule.plant))
    # Usually none is out of date: the worker recalculates them as each site's day begins.
    refresh_all(schedules, todays)
    return schedules, todays


def due_tasks(household: Household, days_ahead: int = 7) -> list[Task]:
    """The household's care due within `days_ahead` days (and overdue care), soonest first.

    "Today" is each plant's own, in its site's time zone.
    """
    return tasks_due(*household_schedules(household), days_ahead=days_ahead)


def tasks_due(
    schedules: list[CareSchedule], todays: dict[int, date], days_ahead: int = 7
) -> list[Task]:
    """`due_tasks`, from the household's schedules and days, as `household_schedules` gives
    them: for when they're needed for something else too."""
    tasks = []
    for schedule in schedules:
        today = todays[schedule.plant_id]
        due_on = schedule.due_on
        if due_on is None:
            continue
        days_until = (due_on - today).days
        if days_until <= days_ahead:
            tasks.append(Task(schedule, due_on, days_until))
    return sorted(
        tasks,
        key=lambda task: (
            task.days_until,
            task.schedule.plant.location.name if task.schedule.plant.location else "",
            task.schedule.plant.nickname.lower(),
            task.schedule.care_type_id,
        ),
    )


def unscheduled_plants(household: Household) -> QuerySet[Plant]:
    """The plants being looked after that have no care schedule."""
    return Plant.objects.filter(household=household, status__in=CARED_FOR, schedules__isnull=True)


MAX_SNOOZE_DAYS = 60


def end_snoozes(event: CareEvent) -> None:
    """Care was logged: stop putting off the schedules it counts for. A snooze puts off one
    due date, not the next. Care logged for an earlier day than the latest already logged
    leaves the snooze alone."""
    same_care = event.care_type.same_care()
    later = (
        CareEvent.objects.filter(same_care, plant_id=event.plant_id)
        .filter(performed_at__gt=event.performed_at)
        .exclude(pk=event.pk)
    )
    if later.exists():
        return
    CareSchedule.objects.filter(same_care, plant_id=event.plant_id).exclude(
        snoozed_until=None
    ).update(snoozed_until=None, updated_at=timezone.now())


def snooze(schedule: CareSchedule, until: date | None) -> CareSchedule:
    """Put off due care until a day (or, with None, stop putting it off).

    Raises:
        CareError: If nothing is due, or the day isn't between tomorrow and two months ahead.
    """
    if until is not None:
        today = local_today(schedule.plant)
        if schedule.due_on is None:
            raise CareError("nothing_to_snooze", "This care isn't due, so it can't be put off.")
        if not today < until <= today + timedelta(days=MAX_SNOOZE_DAYS):
            raise CareError(
                "invalid_snooze",
                "Choose a day between tomorrow and two months from now.",
                "until",
            )
    schedule.snoozed_until = until
    schedule.save(update_fields=["snoozed_until", "updated_at"])
    return schedule


# --- The suggested routine --------------------------------------------------------------------


@dataclass(frozen=True)
class Suggestion:
    care_type: CareType
    mode: ScheduleMode
    fixed_interval_days: int | None
    # Whether we'd recommend it for this plant, or just offer it.
    recommended: bool
    prediction: Prediction


def suggest_routine(plant: Plant) -> list[Suggestion]:
    """Schedules we'd suggest for the plant, for care it has no schedule for yet.

    Watering and fertilizing are predicted from its care profile, so they're only suggested
    when it has one (and the profile ever needs them). Rotating (indoors) and checking for
    pests are offered every few weeks.
    """
    today = local_today(plant)
    scheduled = set(plant.schedules.values_list("care_type_id", flat=True))
    has_watering = plant.schedules.filter(care_type__counts_as_watering=True).exists()
    builtins = {care_type.key: care_type for care_type in CareType.objects.filter(household=None)}
    candidates: list[tuple[CareType, ScheduleMode, int | None, bool]] = []
    archetype = plant.effective_care_profile
    if archetype is not None:
        profile = Profile.from_dataset(archetype.profile)
        if not has_watering and any(days for days in profile.watering_days.values()):
            candidates.append((builtins["water"], ScheduleMode.PREDICTED, None, True))
        if profile.fertilize_days is not None:
            candidates.append((builtins["fertilize"], ScheduleMode.PREDICTED, None, True))
    indoor = plant.location is not None and plant.location.kind == LocationKind.INDOOR
    for key, days, indoor_only in SUGGESTED_FIXED:
        if indoor or not indoor_only:
            candidates.append((builtins[key], ScheduleMode.FIXED, days, False))

    histories = load_histories([plant.pk])
    suggestions = []
    for care_type, mode, interval, recommended in candidates:
        if care_type.pk in scheduled:
            continue
        draft = CareSchedule(
            plant=plant,
            care_type=care_type,
            mode=mode,
            fixed_interval_days=interval,
            started_on=today,
        )
        suggestions.append(
            Suggestion(care_type, mode, interval, recommended, predict(draft, today, histories))
        )
    return suggestions


# --- Changing schedules -----------------------------------------------------------------------


@dataclass(frozen=True)
class ScheduleData:
    care_type_id: int
    mode: ScheduleMode
    fixed_interval_days: int | None = None
    enabled: bool = True


def _apply(schedule: CareSchedule, data: ScheduleData) -> None:
    plant = schedule.plant
    if schedule.pk is None:
        care_type = care_types_for(plant.household).filter(pk=data.care_type_id).first()
        if care_type is None:
            raise CareError("care_type_not_found", "This care type doesn't exist.", "care_type_id")
        if plant.schedules.filter(care_type=care_type).exists():
            raise CareError(
                "schedule_exists", "This plant already has a schedule for this.", "care_type_id"
            )
        if (
            care_type.counts_as_watering
            and plant.schedules.filter(care_type__counts_as_watering=True).exists()
        ):
            raise CareError(
                "watering_scheduled",
                "This plant already has a watering schedule.",
                "care_type_id",
            )
        schedule.care_type = care_type
    if data.mode == ScheduleMode.PREDICTED:
        if not can_predict(schedule.care_type):
            raise CareError(
                "cannot_predict", "Only watering and fertilizing can be predicted.", "mode"
            )
        if plant.effective_care_profile is None:
            raise CareError(
                "no_care_profile",
                "Choose the plant's species or care profile to predict its care.",
                "mode",
            )
    elif not data.fixed_interval_days:
        raise CareError("interval_required", "Say every how many days.", "fixed_interval_days")
    schedule.mode = data.mode
    schedule.fixed_interval_days = (
        data.fixed_interval_days if data.mode == ScheduleMode.FIXED else None
    )
    schedule.enabled = data.enabled
    try:
        # In a savepoint, so a second request that got past the checks above at the same time
        # gets the same error as one that didn't, not a crash.
        with transaction.atomic():
            schedule.save()
    except IntegrityError as exc:
        raise CareError(
            "schedule_exists", "This plant already has a schedule for this.", "care_type_id"
        ) from exc
    recalculate(schedule)


def create_schedule(
    plant: Plant, data: ScheduleData, origin: ScheduleOrigin = ScheduleOrigin.MANUAL
) -> CareSchedule:
    """Add a schedule to a plant.

    Raises:
        CareError: If the care type isn't the household's, the plant already has a schedule
            for it (or for another kind of watering), it can't be predicted, or a fixed
            schedule has no interval.
    """
    schedule = CareSchedule(plant=plant, origin=origin, started_on=local_today(plant))
    _apply(schedule, data)
    return schedule


@transaction.atomic
def accept_routine(plant: Plant, items: list[ScheduleData]) -> list[CareSchedule]:
    """Add the chosen schedules from the suggested routine (as they are, or changed).

    Raises:
        CareError: As for `create_schedule`; then none are added.
    """
    return [create_schedule(plant, item, ScheduleOrigin.SUGGESTED) for item in items]


def update_schedule(schedule: CareSchedule, data: ScheduleData) -> CareSchedule:
    """Change a schedule's mode, interval, or whether it's in use. (Its care type stays.)

    Raises:
        CareError: As for `create_schedule`.
    """
    _apply(schedule, data)
    return schedule


def delete_schedule(schedule: CareSchedule) -> None:
    schedule.delete()
