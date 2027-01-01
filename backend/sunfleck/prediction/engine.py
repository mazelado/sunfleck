"""Predicting when a plant next needs watering or fertilizing, and explaining why.

Watering starts from the care profile's interval for the current season, then each factor
(light, temperature, humidity, pot, the plant being dormant, and feedback about the soil)
multiplies it.
Every factor is reported, so the app can explain the result in plain words. A watering
prediction also says roughly how much water to give (see `water_amount`).
"""

import math
import statistics
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field, replace
from datetime import date, timedelta
from typing import Any

from sunfleck.prediction.light import GrowLight, Window, indoor_dli, outdoor_dli, seasonal_sun
from sunfleck.prediction.seasons import (
    Season,
    local_months,
    next_month_start,
    season_of,
)

# However the factors combine, watering stays between half and twice the profile's interval.
MIN_MULTIPLIER = 0.5
MAX_MULTIPLIER = 2.0
MAX_INTERVAL_DAYS = 180

# Factors smaller than this aren't worth mentioning, or applying.
NEGLIGIBLE = 0.02

# Feedback: how far one "too dry" or "still wet" moves the interval, and how many of the most
# recent answers count.
FEEDBACK_STEP = {"too_dry": 0.9, "just_right": 1.0, "still_wet": 1.125}
FEEDBACK_MEMORY = 10
FEEDBACK_LIMITS = (0.6, 1.6)

# The pot an interval in the care dataset assumes: a 15 cm plastic pot.
TYPICAL_POT_CM = 15
# A pot without a known height is taken to be as tall as it is wide, and its base this much
# narrower than its top: the shape of most standard pots.
POT_BASE_RATIO = 0.8

# How much water to give in a pot: enough to wet again the soil that dried since the last
# watering, and a little more to drain out of the bottom. How deep the soil dries depends on
# the profile (the share of the pot's depth below), but in big pots only the top few inches
# dry between waterings: the soil below stays moist. Potting soil holds about a fifth of its
# volume as water a plant can use. These are rough, and the app says so.
DRIED_DEPTH = {
    "keep_moist": 0.15,
    "top_quarter": 0.25,
    "top_third": 1 / 3,
    "top_half": 0.5,
    "mostly": 0.75,
    "completely": 1.0,
}
MAX_DRIED_DEPTH_CM = 10
SOIL_WATER = 0.2
# Without a pot (a bed, or a plant in the ground), the depth of soil its roots draw on.
GROUND_ROOT_CM = 30
# How much water a plant uses compared with the reference grass of evapotranspiration (ET₀),
# FAO-56's crop coefficient, from how much its profile lets the soil dry: plants kept moist
# use more, succulents much less. Rough, like the depths above.
WATER_USE = {
    "keep_moist": 1.0,
    "top_quarter": 0.9,
    "top_third": 0.8,
    "top_half": 0.7,
    "mostly": 0.5,
    "completely": 0.4,
}
# A plugin's own due date (e.g. from a soil water balance) is kept between these shares of
# the interval worked out here, so one odd forecast can't go too far.
OWN_DUE_LIMITS = (0.5, 2.0)
DRAIN_EXTRA = 1.1
# The soil's surface is a little inside the rim.
SOIL_DIAMETER_RATIO = 0.9
# In the ground: about 25 mm (an inch) of water a week, in fewer, deeper waterings when the
# interval is longer. 1 mm is 1 litre per square metre.
GROUND_MM_PER_WEEK = 25
GROUND_MM_LIMITS = (10, 40)

# Learning how much water is usually given: from the last few amounts, when each differs from
# the one worked out here by this much. Once learned, it stays while they're on the same side
# of it, so giving the learned amount rounded to a kitchen measure doesn't undo it.
AMOUNTS = 3
AMOUNT_DIFFERENT = 1.25
# It's never more than this many times the amount worked out, nor less than its inverse.
AMOUNT_LIMIT = 2.0
# The app shows at least 50 ml, in steps of 50 ml: a smaller difference than about half a step
# is rounding, in litres.
AMOUNT_SMALLEST = 0.05
AMOUNT_ROUNDING = 0.03
# The details that say what was worked out, when the amount is the one usually given.
WORKED_OUT = frozenset({"worked_out_litres", "worked_out_mm"})

POT_MATERIAL = {
    "terracotta": 0.85,
    "fabric": 0.8,
    "wood": 0.95,
    "in_ground": 1.3,
}

# A raised bed drains and warms faster than the ground around it, so it dries sooner.
RAISED_BED = 0.85

DORMANT = 1.5

# The air the care profiles' intervals assume, in % relative humidity. Drier air dries the
# soil faster. A location's Low, Medium or High setting stands for about these values.
TYPICAL_HUMIDITY = 50.0
HUMIDITY_SETTING = {"low": 30.0, "medium": 50.0, "high": 70.0}
# Profiles that like humid air, for a hint when the air is dry.
LIKES_HUMID = frozenset({"medium_high", "high"})
DRY_AIR = 40.0


@dataclass(frozen=True)
class Profile:
    """The parts of a care profile the engine uses."""

    watering_days: Mapping[Season, int | None]
    dli_ideal: float
    temperature_ideal_min: float
    temperature_ideal_max: float
    fertilize_days: int | None
    fertilize_pause_north: frozenset[int] = frozenset()
    # How strong to mix a liquid feed compared with its label (full, half or quarter), where
    # the sources say so.
    fertilize_strength: str | None = None
    # How much of the soil may dry between waterings (the dataset's `let_dry`), and whether
    # the plant grows in soil at all: air plants are soaked or misted, so no amount applies.
    let_dry: str | None = None
    in_soil: bool = True
    # The air it likes: low, medium, medium_high or high.
    humidity: str | None = None

    @classmethod
    def from_dataset(cls, profile: Mapping[str, Any]) -> "Profile":
        """Read a profile as written in the care dataset (data/care/archetypes)."""
        fertilizing = profile["fertilizing"]
        return cls(
            watering_days={
                Season(season): days
                for season, days in profile["watering"]["interval_days"].items()
            },
            dli_ideal=profile["light"]["dli_ideal"],
            temperature_ideal_min=profile["temperature_c"]["ideal_min"],
            temperature_ideal_max=profile["temperature_c"]["ideal_max"],
            fertilize_days=fertilizing["interval_days"] if fertilizing else None,
            fertilize_pause_north=frozenset(
                fertilizing["pause_months_north"] if fertilizing else ()
            ),
            fertilize_strength=fertilizing.get("strength") if fertilizing else None,
            let_dry=profile["watering"].get("let_dry"),
            in_soil=profile.get("key") != "air_plant",
            humidity=profile.get("humidity"),
        )


@dataclass(frozen=True)
class Conditions:
    """Where and how a plant grows. Anything unknown is None or empty."""

    indoor: bool | None = None  # None: the plant has no location
    latitude: float | None = None
    windows: tuple[Window, ...] = ()
    grow_lights: tuple[GrowLight, ...] = ()
    exposure: str | None = None  # outdoor: full_sun, part_shade, shade
    temperature_min_c: float | None = None
    temperature_max_c: float | None = None
    # Indoors: the air's relative humidity in %, from the location's setting or, without
    # one, estimated from the weather (see prediction.humidity).
    humidity_percent: float | None = None
    humidity_estimated: bool = False
    # The names of the sensors that measured the temperature and humidity, if they did.
    temperature_sensor: str | None = None
    humidity_sensor: str | None = None
    pot_diameter_cm: int | None = None
    pot_height_cm: int | None = None
    pot_material: str | None = None
    dormant: bool = False
    # A cutting, division or seedling that hasn't taken yet: no fertilizer until it has.
    propagating: bool = False
    # Outdoors, in a garden bed: whether it's raised, and its area if its size is known.
    raised_bed: bool = False
    bed_area_m2: float | None = None


@dataclass(frozen=True)
class Factor:
    """One reason for a prediction. `code` and `details` let the app explain it in words."""

    code: str
    multiplier: float = 1.0
    details: Mapping[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class Adjustment:
    """A factor from outside the engine (e.g. a weather plugin): it multiplies the interval
    like the others, and can put the care off until a day (e.g. after heavy rain)."""

    factor: Factor
    not_before: date | None = None
    # A due date of the plugin's own, e.g. from a soil water balance: used instead of the
    # interval's (the earliest, if several), within OWN_DUE_LIMITS of it.
    due_on: date | None = None
    # How much water to give, as a depth in mm, when the plugin knows better than the rule of
    # thumb (e.g. what the soil water balance lets dry): for plants in the ground or a bed,
    # within GROUND_MM_LIMITS. A pot's amount already comes from the soil that dries.
    amount_mm: float | None = None


@dataclass(frozen=True)
class Prediction:
    """When care is next due.

    `interval_days` is None when the care isn't needed now (a resting season, a pause in
    fertilizing, a dormant plant); `next_due` then says when it resumes, if known.
    """

    interval_days: int | None
    next_due: date | None
    factors: tuple[Factor, ...]


@dataclass(frozen=True)
class Soil:
    """A calibrated soil moisture sensor's current reading, and the reading at which watering
    is just right for this plant (see calibration.py), both in %."""

    value: float
    watering_point: float


@dataclass(frozen=True)
class History:
    """What's known about past care of this kind."""

    last_done: date | None
    # When the plant's routine started, to count from when care hasn't been logged yet.
    started_on: date
    # Watering only: soil feedback, oldest first ("too_dry", "just_right", "still_wet").
    feedback: Sequence[str] = ()
    # Fertilizing only: when the last feeding was a slow-release fertilizer, about how many
    # days it feeds for, from its label.
    slow_release_days: int | None = None
    # Watering only: the last AMOUNTS amounts of water given, in ml (empty: fewer, or not to be
    # learned from), the soil feedback since the first, and whether the amount suggested so far
    # was learned.
    amounts_ml: Sequence[int] = ()
    amount_feedback: Sequence[str] = ()
    amount_learned: bool = False


# --- Watering ---------------------------------------------------------------------------------


def light_level(
    profile: Profile, conditions: Conditions, season: Season
) -> tuple[float, float] | None:
    """The light the spot gets (DLI, mol/m²/day) and what the profile would like there in that
    season, or None when the spot's light isn't known."""
    dli = (
        indoor_dli(conditions.windows, conditions.grow_lights, season, conditions.latitude)
        if conditions.indoor
        else outdoor_dli(conditions.exposure, season, conditions.latitude)
    )
    if dli is None:
        return None
    return dli, profile.dli_ideal * seasonal_sun(season, conditions.latitude)


def light_factor(profile: Profile, conditions: Conditions, season: Season) -> Factor:
    """More light than the profile expects dries the soil faster; less, slower.

    The profile's seasonal intervals already allow for shorter, darker winter days, so the
    spot is compared with the profile's ideal light as it would be in that season.
    """
    if conditions.indoor is None:
        return Factor("no_location")
    level = light_level(profile, conditions, season)
    if level is None:
        return Factor("no_light_info", details={"indoor": conditions.indoor})
    dli, expected = level
    multiplier = _clamp((max(dli, 0.5) / expected) ** -0.25, 0.8, 1.25)
    return Factor("light", multiplier, {"dli": round(dli, 1), "expected": round(expected, 1)})


def _measured_by(sensor: str | None) -> dict[str, str]:
    """The sensor's name for a factor's details; nothing when it wasn't measured."""
    return {"sensor": sensor} if sensor else {}


def temperature_factor(profile: Profile, conditions: Conditions) -> Factor | None:
    """A room warmer than the profile's ideal dries the soil faster; a cooler one, slower.

    Outdoors, temperature comes from the weather (a plugin), not from here.
    """
    known = [
        value
        for value in (conditions.temperature_min_c, conditions.temperature_max_c)
        if value is not None
    ]
    if not conditions.indoor or not known:
        return None
    typical = sum(known) / len(known)
    ideal = (profile.temperature_ideal_min + profile.temperature_ideal_max) / 2
    multiplier = _clamp(1 - 0.025 * (typical - ideal), 0.8, 1.2)
    return Factor(
        "temperature",
        multiplier,
        {
            "temperature_c": round(typical, 1),
            "ideal_min_c": profile.temperature_ideal_min,
            "ideal_max_c": profile.temperature_ideal_max,
            **_measured_by(conditions.temperature_sensor),
        },
    )


def humidity_factor(profile: Profile, conditions: Conditions) -> Factor | None:
    """Dry air dries the soil faster; damp air, slower. Indoors only: outdoors, the weather
    plugin's factors already cover it."""
    if not conditions.indoor or conditions.humidity_percent is None:
        return None
    percent = conditions.humidity_percent
    # How fast water evaporates follows how far the air is from saturation, damped because
    # the soil and roots don't dry at the air's pace.
    ratio = (100 - TYPICAL_HUMIDITY) / max(100 - percent, 5)
    multiplier = _clamp(ratio**0.5, 0.8, 1.2)
    return Factor(
        "humidity",
        multiplier,
        {
            "percent": round(percent),
            "estimated": conditions.humidity_estimated,
            "likes_humid": profile.humidity in LIKES_HUMID and percent < DRY_AIR,
            **_measured_by(conditions.humidity_sensor),
        },
    )


def pot_volume_l(diameter_cm: float, height_cm: float | None = None) -> float:
    """The volume of a pot in litres: a slightly tapered cylinder (a frustum), as tall as it
    is wide unless its height is known."""
    height = height_cm or diameter_cm
    top = diameter_cm
    base = diameter_cm * POT_BASE_RATIO
    return math.pi * height / 12 * (top**2 + top * base + base**2) / 1000


def pot_factors(conditions: Conditions) -> list[Factor]:
    """Small and porous pots dry out faster than large or sealed ones; the ground, slowest."""
    factors = []
    in_ground = conditions.pot_material == "in_ground"
    if conditions.pot_diameter_cm and not in_ground:
        # Compared by volume, so a known height counts too. Without one, this is the same as
        # comparing diameters: (d / 15) ** 0.35.
        volume = pot_volume_l(conditions.pot_diameter_cm, conditions.pot_height_cm)
        ratio = volume / pot_volume_l(TYPICAL_POT_CM)
        multiplier = _clamp(ratio ** (0.35 / 3), 0.8, 1.3)
        details: dict[str, Any] = {"diameter_cm": conditions.pot_diameter_cm}
        if conditions.pot_height_cm:
            details["height_cm"] = conditions.pot_height_cm
        factors.append(Factor("pot_size", multiplier, details))
    if conditions.pot_material in POT_MATERIAL:
        factors.append(
            Factor(
                "pot_material",
                POT_MATERIAL[conditions.pot_material],
                {"material": conditions.pot_material},
            )
        )
    if conditions.raised_bed and not (conditions.pot_diameter_cm and not in_ground):
        factors.append(Factor("raised_bed", RAISED_BED))
    return factors


def soil_water_mm(profile: Profile, conditions: Conditions) -> float:
    """The water the soil holds for the plant between waterings, as a depth in mm (1 mm is 1
    litre per square metre): the soil that may dry (see DRIED_DEPTH) times the water it holds.
    """
    share = DRIED_DEPTH.get(profile.let_dry or "", DRIED_DEPTH["top_third"])
    in_pot = bool(conditions.pot_diameter_cm) and conditions.pot_material != "in_ground"
    depth = (conditions.pot_height_cm or conditions.pot_diameter_cm or 0) if in_pot else 0
    dried_cm = min((depth or GROUND_ROOT_CM) * share, MAX_DRIED_DEPTH_CM)
    return dried_cm * 10 * SOIL_WATER


def water_use(profile: Profile) -> float:
    """How much water the plant uses compared with evapotranspiration's reference (ET₀)."""
    return WATER_USE.get(profile.let_dry or "", WATER_USE["top_third"])


def water_amount(profile: Profile, conditions: Conditions, interval_days: int) -> Factor | None:
    """Roughly how much water to give each time.

    In a pot, enough to wet the soil that dried (see DRIED_DEPTH). In the ground (or outdoors
    with no pot size, which is most likely a bed), a depth of water, as rain is measured.
    Indoors without a pot size, a hint to add it. These factors don't change the interval
    (multiplier 1).
    """
    if not profile.in_soil:
        return None
    in_ground = conditions.pot_material == "in_ground"
    if conditions.pot_diameter_cm and not in_ground:
        diameter = conditions.pot_diameter_cm
        height = conditions.pot_height_cm or diameter
        volume = pot_volume_l(diameter, conditions.pot_height_cm)
        share = DRIED_DEPTH.get(profile.let_dry or "", DRIED_DEPTH["top_third"])
        dried_cm = min(height * share, MAX_DRIED_DEPTH_CM)
        surface_cm2 = math.pi * (diameter * SOIL_DIAMETER_RATIO / 2) ** 2
        litres = surface_cm2 * dried_cm * SOIL_WATER * DRAIN_EXTRA / 1000
        return Factor(
            "water_amount",
            details={
                "litres": round(litres, 2),
                "pot_litres": round(volume, 1),
                "height_known": bool(conditions.pot_height_cm),
            },
        )
    if in_ground or conditions.indoor is False:
        depth = _clamp(GROUND_MM_PER_WEEK * interval_days / 7, *GROUND_MM_LIMITS)
        details: dict[str, Any] = {"depth_mm": round(depth / 5) * 5, "in_ground": in_ground}
        if conditions.bed_area_m2:
            # For the whole bed, in litres: the depth (in mm) times the area (in m²).
            details["bed_area_m2"] = round(conditions.bed_area_m2, 2)
        return Factor("water_amount", details=details)
    return Factor("no_pot_size")


def usual_amount(amount: Factor, history: History) -> Factor:
    """The amount of water usually given instead of the one worked out, when it's clearly
    different and the soil agrees: more only with soil feedback, none of it "still wet", and
    less only without a "too dry"."""
    details = amount.details
    area = details.get("bed_area_m2")
    litres = details.get("litres") or (details["depth_mm"] * area if area else None)
    if litres is None or len(history.amounts_ml) < AMOUNTS:
        return amount
    base = max(litres, AMOUNT_SMALLEST)
    given = [ml / 1000 for ml in history.amounts_ml]
    different = 1.0 if history.amount_learned else AMOUNT_DIFFERENT
    more = min(given) >= max(base * different, base + AMOUNT_ROUNDING)
    less = max(given) <= min(base / different, base - AMOUNT_ROUNDING)
    answers = history.amount_feedback
    give_more = more and answers and "still_wet" not in answers
    give_less = less and "too_dry" not in answers
    if not (give_more or give_less):
        return amount
    usual = _clamp(statistics.median(given), base / AMOUNT_LIMIT, base * AMOUNT_LIMIT)
    if area:
        learned = {"depth_mm": round(usual / area, 1), "worked_out_mm": details["depth_mm"]}
    else:
        learned = {"litres": round(usual, 2), "worked_out_litres": litres}
    return replace(amount, details={**details, **learned})


def feedback_factor(feedback: Sequence[str]) -> Factor | None:
    """Learn from how the soil was at recent waterings.

    Each "still wet" lengthens the interval and each "too dry" shortens it, a little at a time
    (exponential smoothing), so one unusual week doesn't swing the schedule.
    """
    recent = [answer for answer in feedback if answer in FEEDBACK_STEP][-FEEDBACK_MEMORY:]
    if not recent:
        return None
    multiplier = 1.0
    for answer in recent:
        multiplier = _clamp(multiplier * FEEDBACK_STEP[answer], *FEEDBACK_LIMITS)
    return Factor(
        "feedback",
        multiplier,
        {
            "too_dry": recent.count("too_dry"),
            "just_right": recent.count("just_right"),
            "still_wet": recent.count("still_wet"),
        },
    )


def predict_watering(
    profile: Profile,
    conditions: Conditions,
    history: History,
    today: date,
    extra: Sequence[Adjustment] = (),
    soil: Soil | None = None,
) -> Prediction:
    """When a plant next needs watering, and why. `extra` adds factors from plugins; `soil`
    is a calibrated soil sensor's reading, which decides whether it's due today."""
    latitude = conditions.latitude
    season = season_of(today, latitude)
    base = profile.watering_days[season]

    def watered_in(day: date) -> bool:
        return profile.watering_days[season_of(day, latitude)] is not None

    if base is None:
        resumes = next_month_start(today, watered_in)
        return Prediction(
            None,
            resumes,
            (Factor("rest_season", details={"season": season, "resumes_on": _iso(resumes)}),),
        )

    factors = [Factor("season", details={"season": season, "days": base})]
    adjustments = [
        light_factor(profile, conditions, season),
        temperature_factor(profile, conditions),
        humidity_factor(profile, conditions),
        *pot_factors(conditions),
        Factor("dormant", DORMANT) if conditions.dormant else None,
        feedback_factor(history.feedback),
    ]
    factors += [
        factor
        for factor in adjustments
        if factor is not None
        and (abs(factor.multiplier - 1) >= NEGLIGIBLE or factor.code.startswith("no_"))
    ]
    factors += [adjustment.factor for adjustment in extra]
    multiplier = math.prod(factor.multiplier for factor in factors)
    if not MIN_MULTIPLIER <= multiplier <= MAX_MULTIPLIER:
        multiplier = _clamp(multiplier, MIN_MULTIPLIER, MAX_MULTIPLIER)
        factors.append(
            Factor(
                "limit",
                details={
                    "min_days": _days(base * MIN_MULTIPLIER),
                    "max_days": _days(base * MAX_MULTIPLIER),
                },
            )
        )
    interval = _days(base * multiplier)
    amount = water_amount(profile, conditions, interval)
    own_amount = min((a.amount_mm for a in extra if a.amount_mm), default=None)
    if amount and own_amount and "depth_mm" in amount.details:
        depth = _clamp(own_amount, *GROUND_MM_LIMITS)
        amount = replace(amount, details={**amount.details, "depth_mm": round(depth / 5) * 5})
    if amount:
        factors.append(usual_amount(amount, history))

    due, counted_from_start = _due(history, interval)
    if counted_from_start:
        factors.append(Factor("not_logged", details={"since": history.started_on.isoformat()}))
    own = [adjustment.due_on for adjustment in extra if adjustment.due_on]
    if own:
        start = history.last_done or history.started_on
        low, high = (start + timedelta(days=_days(interval * share)) for share in OWN_DUE_LIMITS)
        due = min(max(min(own), low), high)
    if soil is not None:
        due, soil_factor = soil_due(
            soil, due, today, history.last_done or history.started_on, interval
        )
        if soil_factor:
            factors.append(soil_factor)
    # If it falls in a resting season, wait for that season to end.
    if not watered_in(max(due, today)):
        resumes = next_month_start(max(due, today), watered_in)
        factors.append(Factor("rest_season_ahead", details={"resumes_on": _iso(resumes)}))
        due = resumes if resumes else due
    # Put off by a plugin, e.g. until the soil has had time to dry after rain.
    not_before = max((a.not_before for a in extra if a.not_before), default=None)
    if not_before and not_before > due:
        due = not_before
    return Prediction(interval, due, tuple(factors))


def soil_due(
    soil: Soil, due: date, today: date, start: date, interval: int
) -> tuple[date, Factor | None]:
    """Today's soil reading decides today; the interval decides further ahead.

    Soil still moist when watering is due puts it off until tomorrow, when the sensor is asked
    again. Soil drier than the watering point before the due date makes it due now. Either
    way, within OWN_DUE_LIMITS of the interval since it was last watered, so a faulty sensor
    can't put watering off, or bring it forward, too far.
    """
    low, high = (start + timedelta(days=_days(interval * share)) for share in OWN_DUE_LIMITS)
    details: dict[str, Any] = {
        "value": round(soil.value, 1),
        "watering_point": round(soil.watering_point, 1),
    }
    moist = soil.value > soil.watering_point
    if moist and due <= today:
        later = min(today + timedelta(days=1), high)
        if later <= today:
            # Moist, but it's been as long as the limit allows: water, and check the sensor.
            return due, Factor("soil_moist", details={**details, "limit_reached": True})
        return later, Factor("soil_moist", details=details)
    if not moist and due > today:
        sooner = max(today, low)
        if sooner >= due:
            return due, None
        return sooner, Factor("soil_dry", details=details)
    return due, None


# --- Fertilizing ------------------------------------------------------------------------------


def predict_fertilizing(
    profile: Profile, conditions: Conditions, history: History, today: date
) -> Prediction:
    """When a plant next needs fertilizing: at the profile's interval, or when a slow-release
    fertilizer given last time runs out if that's later; except in its pause months (shifted
    for the southern hemisphere), while it's dormant, and until it has taken when it's grown
    from another plant."""
    if profile.fertilize_days is None:
        return Prediction(None, None, (Factor("never_fertilize"),))
    if conditions.dormant:
        return Prediction(None, None, (Factor("dormant_no_fertilizer"),))
    if conditions.propagating:
        return Prediction(None, None, (Factor("propagating_no_fertilizer"),))
    interval = profile.fertilize_days
    paused = local_months(profile.fertilize_pause_north, conditions.latitude)

    def fed_in(day: date) -> bool:
        return day.month not in paused

    factors = [
        Factor("fertilize_interval", details={"days": interval}),
        # How strong, from the profile; None when its sources don't say, and the app gives
        # general advice instead.
        Factor("fertilize_strength", details={"strength": profile.fertilize_strength}),
    ]
    due, counted_from_start = _due(history, interval)
    if counted_from_start:
        factors.append(Factor("not_logged", details={"since": history.started_on.isoformat()}))
    if history.last_done and history.slow_release_days:
        # A slow-release fertilizer feeds for weeks: the next feeding waits until it runs out.
        runs_out = history.last_done + timedelta(days=history.slow_release_days)
        if runs_out > due:
            due = runs_out
            factors.append(
                Factor(
                    "slow_release",
                    details={
                        "given_on": history.last_done.isoformat(),
                        "days": history.slow_release_days,
                        "runs_out_on": runs_out.isoformat(),
                    },
                )
            )
    if not fed_in(max(due, today)):
        resumes = next_month_start(max(due, today), fed_in)
        factors.append(
            Factor(
                "fertilize_pause",
                details={"months": sorted(paused), "resumes_on": _iso(resumes)},
            )
        )
        due = resumes if resumes else due
    return Prediction(interval, due, tuple(factors))


# --- Fixed intervals --------------------------------------------------------------------------


def predict_fixed(interval_days: int, history: History) -> Prediction:
    """Care every so many days, as the person chose."""
    factors = [Factor("fixed", details={"days": interval_days})]
    due, counted_from_start = _due(history, interval_days)
    if counted_from_start:
        factors.append(Factor("not_logged", details={"since": history.started_on.isoformat()}))
    return Prediction(interval_days, due, tuple(factors))


# --- Helpers ----------------------------------------------------------------------------------


def _due(history: History, interval: int) -> tuple[date, bool]:
    """The next due date, and whether it's counted from when the routine started."""
    if history.last_done is None:
        return history.started_on + timedelta(days=interval), True
    return history.last_done + timedelta(days=interval), False


def _iso(day: date | None) -> str | None:
    return day.isoformat() if day else None


def _days(value: float) -> int:
    """Whole days, rounding halves up (Python's round() would round 10.5 down to 10)."""
    return min(max(math.floor(value + 0.5), 1), MAX_INTERVAL_DAYS)


def _clamp(value: float, low: float, high: float) -> float:
    return min(max(value, low), high)
