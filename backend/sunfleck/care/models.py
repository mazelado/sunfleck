"""Care types (watering, fertilizing, ...), fertilizers, the care log, and care schedules."""

from datetime import date

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _

from sunfleck.accounts.models import Household
from sunfleck.plants.models import Plant


class CareType(models.Model):
    """A kind of care. Built-in types (water, fertilize, ...) have a `key` and no household; a
    household can add its own, which have a name and no key."""

    household = models.ForeignKey(
        Household, on_delete=models.CASCADE, null=True, blank=True, related_name="care_types"
    )
    # Built-in types only. The app shows their names in the person's language using this key.
    key = models.SlugField(_("key"), max_length=32, blank=True)
    name = models.CharField(_("name"), max_length=50)
    # One of the icon names the app knows; it falls back to a generic icon for unknown ones.
    icon = models.CharField(_("icon"), max_length=32, default="sparkles")
    # Whether this care changes when other care is due (used by the prediction engine).
    affects_prediction = models.BooleanField(_("affects predictions"), default=False)
    # Whether this is a kind of watering (the built-in "Water", or e.g. "Bottom water"): it
    # updates when a plant was last watered, and can carry soil feedback.
    counts_as_watering = models.BooleanField(_("counts as watering"), default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _("care type")
        verbose_name_plural = _("care types")
        # Built-ins first, in their defined order. (Databases disagree on where empty values
        # sort, so say it explicitly.)
        ordering = [models.F("household_id").asc(nulls_first=True), "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["key"],
                condition=Q(household__isnull=True),
                name="care_type_builtin_key_unique",
            ),
            models.CheckConstraint(
                condition=Q(household__isnull=True) | Q(key=""),
                name="care_type_custom_has_no_key",
            ),
            # A household's own types have different names, whatever the case. The service
            # checks first, with a clear error; this holds when two requests arrive at once.
            models.UniqueConstraint(
                "household",
                Lower("name"),
                condition=Q(household__isnull=False),
                name="care_type_name_unique_per_household",
            ),
        ]

    def __str__(self) -> str:
        return self.name

    @property
    def is_builtin(self) -> bool:
        return self.household_id is None

    @property
    def is_fertilizing(self) -> bool:
        """Whether this is the built-in "Fertilize" (see also `FERTILIZING`)."""
        return self.is_builtin and self.key == "fertilize"

    def same_care(self) -> Q:
        """Finds the care events and schedules this care counts for: any kind of watering for
        a watering, else only this type."""
        if self.counts_as_watering:
            return Q(care_type__counts_as_watering=True)
        return Q(care_type=self)


# Finds the care events and schedules of the built-in "Fertilize".
FERTILIZING = Q(care_type__household=None, care_type__key="fertilize")


class FertilizerForm(models.TextChoices):
    """How a fertilizer is given, which decides what's recorded about it."""

    # Mixed into water at the label's dose, often at less than full strength.
    LIQUID = "liquid", _("Liquid or soluble")
    # Coated granules or sticks, which feed for weeks or months.
    SLOW_RELEASE = "slow_release", _("Slow-release")
    # Anything else, e.g. compost, worm castings, or granules dug in.
    OTHER = "other", _("Other")


class DoseUnit(models.TextChoices):
    """What a liquid or soluble fertilizer's dose is measured in."""

    MILLILITRES = "ml", _("ml")  # by volume, including spoonfuls of a powder
    GRAMS = "g", _("g")


class Strength(models.TextChoices):
    """How strong a liquid or soluble fertilizer was mixed, compared with its label's dose."""

    FULL = "full", _("Full strength")
    HALF = "half", _("Half strength")
    QUARTER = "quarter", _("Quarter strength")


# How much of the label's dose each strength is.
STRENGTH_FRACTION = {Strength.FULL: 1.0, Strength.HALF: 0.5, Strength.QUARTER: 0.25}

# Limits on what can be recorded for a fertilizer.
MAX_DOSE_AMOUNT = 1000.0  # ml or g
MAX_DOSE_WATER_LITRES = 1000.0
MAX_LASTS_WEEKS = 52
MAX_BOTTLE_AMOUNT = 100_000.0  # ml or g: 100 litres or kilograms, a large sack or drum


class Fertilizer(models.Model):
    """A fertilizer the household uses: its N-P-K, and how it's diluted or how long it lasts.

    Sunfleck records the N-P-K and explains it, but doesn't recommend a ratio for a plant."""

    household = models.ForeignKey(Household, on_delete=models.CASCADE, related_name="fertilizers")
    name = models.CharField(_("name"), max_length=100)
    # N-P-K, as on the label (%). All three, or none when it isn't known.
    nitrogen = models.FloatField(
        _("nitrogen (N, %)"),
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    phosphorus = models.FloatField(
        _("phosphorus (P, %)"),
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    potassium = models.FloatField(
        _("potassium (K, %)"),
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    form = models.CharField(
        _("form"), max_length=16, choices=FertilizerForm.choices, default=FertilizerForm.LIQUID
    )
    # Liquid or soluble only: the label's full-strength dose, `dose_amount` (ml or g) in
    # `dose_water_litres` of water. All three, or none.
    dose_amount = models.FloatField(
        _("dose"),
        null=True,
        blank=True,
        validators=[MinValueValidator(0.01), MaxValueValidator(MAX_DOSE_AMOUNT)],
    )
    dose_unit = models.CharField(_("dose unit"), max_length=2, choices=DoseUnit.choices, blank=True)
    dose_water_litres = models.FloatField(
        _("in water (litres)"),
        null=True,
        blank=True,
        validators=[MinValueValidator(0.01), MaxValueValidator(MAX_DOSE_WATER_LITRES)],
    )
    # Slow-release only: about how long it feeds for, from its label.
    lasts_weeks = models.PositiveSmallIntegerField(
        _("lasts (weeks)"),
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(MAX_LASTS_WEEKS)],
    )
    # Liquid or soluble with a dose only (since 2.2): how much the bottle (or box) holds, in
    # the dose's unit, and the day it was opened, for how long it lasts.
    bottle_amount = models.FloatField(
        _("bottle size"),
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(MAX_BOTTLE_AMOUNT)],
    )
    bottle_opened_on = models.DateField(_("bottle opened on"), null=True, blank=True)
    notes = models.TextField(_("notes"), blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _("fertilizer")
        verbose_name_plural = _("fertilizers")
        ordering = ["name", "id"]
        constraints = [
            # The service checks first, with a clear error; this holds when two requests
            # arrive at once.
            models.UniqueConstraint(
                "household", Lower("name"), name="fertilizer_name_unique_per_household"
            ),
        ]

    def __str__(self) -> str:
        return self.name


# The most water that can be recorded for one watering: 1,000 litres, enough for a large bed.
MAX_WATER_ML = 1_000_000


class Feedback(models.TextChoices):
    """How the soil was when watering, which tunes future watering predictions."""

    TOO_DRY = "too_dry", _("Too dry")
    JUST_RIGHT = "just_right", _("Just right")
    STILL_WET = "still_wet", _("Still wet")


class CareEvent(models.Model):
    """Care given to a plant (or skipped on purpose, e.g. the soil was still wet)."""

    plant = models.ForeignKey(Plant, on_delete=models.CASCADE, related_name="care_events")
    # RESTRICT: a care type can't be deleted while care of that type is logged, but a household
    # (or plant) can be deleted with its care types and their events together.
    care_type = models.ForeignKey(CareType, on_delete=models.RESTRICT, related_name="events")
    performed_at = models.DateTimeField(_("done at"))
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="care_events",
    )
    # Care logged by a plant sitter, through their link: their name, kept after the link has
    # ended. Empty for care logged by a member.
    sitter_name = models.CharField(_("plant sitter"), max_length=100, blank=True)
    notes = models.TextField(_("notes"), blank=True)
    feedback = models.CharField(
        _("how was the soil?"), max_length=16, choices=Feedback.choices, blank=True
    )
    # How much water was given, in millilitres (shown in the person's units): for watering, or
    # for fertilizing with a liquid or soluble fertilizer, how much was mixed (since 2.2).
    amount_ml = models.PositiveIntegerField(
        _("water given (ml)"),
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(MAX_WATER_ML)],
    )
    # Fertilizing only: which fertilizer was used (kept as unknown if it's deleted later), and
    # for a liquid or soluble one, how strong it was mixed.
    fertilizer = models.ForeignKey(
        Fertilizer,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="events",
        verbose_name=_("fertilizer"),
    )
    strength = models.CharField(_("strength"), max_length=8, choices=Strength.choices, blank=True)
    skipped = models.BooleanField(_("skipped"), default=False)
    # Not logged as it happened, but estimated when the plant was added ("a few days ago"), so
    # its first due dates are right. Not used to learn the person's routine.
    estimated = models.BooleanField(_("estimated"), default=False)
    # Made by the app for care it logs (since 2.8): sending the same care again, after a
    # connection that dropped, returns this event instead of logging the care twice. Unique
    # for each plant, which is as far as it needs to be: the same care is always sent for the
    # same plant, and an export imported twice on one server (as two households) still works.
    client_id = models.UUIDField(_("id from the app"), null=True, blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _("care event")
        verbose_name_plural = _("care events")
        ordering = ["-performed_at", "-id"]
        indexes = [models.Index(fields=["plant", "-performed_at"], name="care_event_plant_time")]
        constraints = [
            models.UniqueConstraint(
                fields=["plant", "client_id"], name="care_event_unique_client_id"
            )
        ]

    def __str__(self) -> str:
        return f"{self.care_type} · {self.plant} ({self.performed_at:%Y-%m-%d})"


class ScheduleMode(models.TextChoices):
    PREDICTED = "predicted", _("Predicted")
    FIXED = "fixed", _("Every few days")


class ScheduleOrigin(models.TextChoices):
    SUGGESTED = "suggested", _("Suggested")
    MANUAL = "manual", _("Added by hand")


class CareSchedule(models.Model):
    """When a plant needs a kind of care: predicted from its care profile and conditions, or
    every so many days. One per plant and care type.

    The latest prediction is kept here so that due care can be found with a query; each
    change is recorded as a ScheduleAdjustment.
    """

    plant = models.ForeignKey(Plant, on_delete=models.CASCADE, related_name="schedules")
    care_type = models.ForeignKey(CareType, on_delete=models.CASCADE, related_name="schedules")
    mode = models.CharField(_("mode"), max_length=16, choices=ScheduleMode.choices)
    # Fixed schedules only.
    fixed_interval_days = models.PositiveSmallIntegerField(
        _("every (days)"),
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(365)],
    )
    origin = models.CharField(_("origin"), max_length=16, choices=ScheduleOrigin.choices)
    enabled = models.BooleanField(_("in use"), default=True)
    # Until the care is first logged, it's due counting from this day.
    started_on = models.DateField(_("started on"))
    # The latest prediction. No interval or due date: not needed for now (e.g. a resting
    # season, a pause in fertilizing, or the schedule isn't in use).
    interval_days = models.PositiveSmallIntegerField(null=True, blank=True)
    next_due = models.DateField(null=True, blank=True)
    factors = models.JSONField(default=list, blank=True)
    # Empty when something the prediction depends on changed: it's recalculated when next read.
    calculated_on = models.DateField(null=True, blank=True)
    # Put off until this day. Logging the care ends the snooze (see schedules.end_snoozes).
    snoozed_until = models.DateField(_("snoozed until"), null=True, blank=True)
    # Predicted watering, matched to how often the person actually waters: accepted from a
    # suggestion (see learning.py), it multiplies the prediction until it's reset.
    routine_multiplier = models.FloatField(_("your routine"), default=1.0)
    routine_set_on = models.DateField(null=True, blank=True)
    # A suggestion that was turned down isn't offered again for a while.
    routine_dismissed_on = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _("care schedule")
        verbose_name_plural = _("care schedules")
        ordering = ["plant_id", "care_type_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["plant", "care_type"], name="care_schedule_unique_per_plant"
            ),
            models.CheckConstraint(
                condition=~Q(mode="fixed") | Q(fixed_interval_days__isnull=False),
                name="care_schedule_fixed_has_interval",
            ),
        ]
        indexes = [models.Index(fields=["next_due"], name="care_schedule_next_due")]

    def __str__(self) -> str:
        return f"{self.care_type} · {self.plant}"

    @property
    def due_on(self) -> date | None:
        """When the care is due, after any snooze; None if it isn't (or it's paused)."""
        if not self.enabled or self.next_due is None:
            return None
        if self.snoozed_until and self.snoozed_until > self.next_due:
            return self.snoozed_until
        return self.next_due


class ScheduleAdjustment(models.Model):
    """A change in a schedule's prediction, with the factors behind it: the "why", and a
    history for working out why a prediction changed."""

    schedule = models.ForeignKey(CareSchedule, on_delete=models.CASCADE, related_name="adjustments")
    calculated_at = models.DateTimeField()
    interval_days = models.PositiveSmallIntegerField(null=True, blank=True)
    next_due = models.DateField(null=True, blank=True)
    factors = models.JSONField(default=list, blank=True)

    class Meta:
        verbose_name = _("schedule adjustment")
        verbose_name_plural = _("schedule adjustments")
        ordering = ["-calculated_at", "-id"]
        # The prediction in force when care was done, for every care in a year (Sunflower).
        indexes = [
            models.Index(fields=["schedule", "calculated_at"], name="schedule_adjustment_time")
        ]

    def __str__(self) -> str:
        return f"{self.schedule} ({self.calculated_at:%Y-%m-%d})"


class WarningKind(models.TextChoices):
    """The early warnings on Today that can be put aside (since 2.4; see warnings.py)."""

    DRYING_OUT = "drying_out", _("Keeps drying out")
    STILL_HERE = "still_here", _("Still with you?")


class WarningDismissal(models.Model):
    """An early warning about a plant, put aside on a day: it isn't shown again for a while,
    and comes back after that if it's still true."""

    plant = models.ForeignKey(Plant, on_delete=models.CASCADE, related_name="warning_dismissals")
    kind = models.CharField(_("warning"), max_length=16, choices=WarningKind.choices)
    dismissed_on = models.DateField(_("put aside on"))

    class Meta:
        verbose_name = _("warning put aside")
        verbose_name_plural = _("warnings put aside")
        ordering = ["plant_id", "kind"]
        constraints = [
            models.UniqueConstraint(fields=["plant", "kind"], name="warning_dismissal_unique"),
        ]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} · {self.plant} ({self.dismissed_on})"


class FindingCode(models.TextChoices):
    """The findings on a plant's page that can be tried or put aside (the Zinnia plan). Your
    routine has its own answer, and good news needs none."""

    AT_LIMIT = "at_limit", _("Timing can't fix this")
    EARLY_STILL_WET = "early_still_wet", _("Watered before it needed it")
    DRYING_OUT = "drying_out", _("Keeps drying out")
    LOW_LIGHT = "low_light", _("Too little light")
    HIGH_LIGHT = "high_light", _("Too much light")
    NOT_FED = "not_fed", _("Not fed lately")
    FED_OFTEN = "fed_often", _("Fed often")


class FindingResponseKind(models.TextChoices):
    TRIED = "tried", _("Tried")
    PUT_ASIDE = "put_aside", _("Put aside")


class FindingResponse(models.Model):
    """What was done about a finding on a plant's page (the Zinnia plan, decision 5): tried on
    a day, with an optional note, so the page can show the soil answers before and after; or
    put aside for a while. Every response is kept; the latest for a finding counts."""

    plant = models.ForeignKey(Plant, on_delete=models.CASCADE, related_name="finding_responses")
    code = models.CharField(_("finding"), max_length=24, choices=FindingCode.choices)
    kind = models.CharField(_("response"), max_length=16, choices=FindingResponseKind.choices)
    on = models.DateField(_("on"))
    note = models.TextField(_("note"), blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _("response to a finding")
        verbose_name_plural = _("responses to findings")
        ordering = ["plant_id", "-on", "-id"]
        indexes = [
            models.Index(fields=["plant", "code", "-on"], name="finding_response_latest"),
        ]

    def __str__(self) -> str:
        return f"{self.get_kind_display()}: {self.get_code_display()} · {self.plant} ({self.on})"
