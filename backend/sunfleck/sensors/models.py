"""Sensors: the ones chosen for each plant and each room, their latest reading, a summary for
each day, and the soil reading kept with care.

Sensors are read through plugins; `sensor_id` is the plugin's own id for one (e.g. a Home
Assistant entity id). Readings are in Sunfleck's unit for their kind (see `kinds.py`). The
full history stays with the plugin's source, so Sunfleck keeps only one row per sensor a day.
"""

from zoneinfo import ZoneInfo

from django.db import models
from django.utils.translation import gettext_lazy as _

from sunfleck.accounts.models import Household
from sunfleck.care.models import CareEvent
from sunfleck.places.models import Location
from sunfleck.places.time import site_zone
from sunfleck.plants.models import Plant
from sunfleck.plants.time import plant_zone


class Sensor(models.Model):
    """A chosen sensor, with its latest reading: a plant's, or a room's."""

    # A plain string, not choices: a kind added later is an addition (see kinds.py).
    kind = models.CharField(_("kind"), max_length=32)
    plugin_id = models.CharField(_("plugin"), max_length=64)
    sensor_id = models.CharField(_("sensor"), max_length=255)
    # As the plugin named it when it was chosen, e.g. "Monstera soil moisture".
    name = models.CharField(_("name"), max_length=200)
    # The latest reading; None until it's first read, or while the sensor is unavailable.
    value = models.FloatField(_("latest reading"), null=True, blank=True)
    measured_at = models.DateTimeField(_("measured at"), null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True


class PlantSensor(Sensor):
    """A sensor chosen for a plant. At most one of each kind."""

    plant = models.ForeignKey(Plant, on_delete=models.CASCADE, related_name="sensors")
    # Soil moisture: the "How was the soil?" answers from this time on calibrate it (see
    # prediction/calibration.py), e.g. after repotting. None: since the sensor was chosen.
    calibrated_since = models.DateTimeField(_("calibrated since"), null=True, blank=True)

    class Meta:
        verbose_name = _("plant sensor")
        verbose_name_plural = _("plant sensors")
        ordering = ["plant_id", "kind"]
        constraints = [
            models.UniqueConstraint(fields=["plant", "kind"], name="plant_sensor_unique_kind"),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.kind}) → {self.plant}"

    @property
    def household(self) -> Household:
        return self.plant.household

    @property
    def zone(self) -> ZoneInfo:
        """The time zone its days are in."""
        return plant_zone(self.plant)


class LocationSensor(Sensor):
    """An air temperature or humidity sensor chosen for a room, for all the plants in it. At
    most one of each kind."""

    location = models.ForeignKey(Location, on_delete=models.CASCADE, related_name="sensors")

    class Meta:
        verbose_name = _("room sensor")
        verbose_name_plural = _("room sensors")
        ordering = ["location_id", "kind"]
        constraints = [
            models.UniqueConstraint(
                fields=["location", "kind"], name="location_sensor_unique_kind"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.kind}) → {self.location}"

    @property
    def household(self) -> Household:
        return self.location.site.household

    @property
    def zone(self) -> ZoneInfo:
        """The time zone its days are in."""
        return site_zone(self.location.site)


class DaySummary(models.Model):
    """A summary of a sensor's readings on one day, in its plant's or room's time zone."""

    date = models.DateField(_("date"))
    low = models.FloatField(_("lowest"))
    high = models.FloatField(_("highest"))
    mean = models.FloatField(_("average"))
    last = models.FloatField(_("last"))
    count = models.PositiveIntegerField(_("readings"))

    class Meta:
        abstract = True


class SensorDay(DaySummary):
    """One day of a plant's sensor."""

    sensor = models.ForeignKey(PlantSensor, on_delete=models.CASCADE, related_name="days")

    class Meta:
        verbose_name = _("sensor day")
        verbose_name_plural = _("sensor days")
        ordering = ["sensor_id", "date"]
        constraints = [
            models.UniqueConstraint(fields=["sensor", "date"], name="sensor_day_unique_date"),
        ]

    def __str__(self) -> str:
        return f"{self.sensor} · {self.date}"


class LocationSensorDay(DaySummary):
    """One day of a room's sensor."""

    sensor = models.ForeignKey(LocationSensor, on_delete=models.CASCADE, related_name="days")

    class Meta:
        verbose_name = _("room sensor day")
        verbose_name_plural = _("room sensor days")
        ordering = ["sensor_id", "date"]
        constraints = [
            models.UniqueConstraint(
                fields=["sensor", "date"], name="location_sensor_day_unique_date"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.sensor} · {self.date}"


class CareReading(models.Model):
    """A sensor's reading kept with care, e.g. the soil moisture just before watering, next to
    the "How was the soil?" answer, for calibrating predictions later."""

    event = models.ForeignKey(CareEvent, on_delete=models.CASCADE, related_name="readings")
    kind = models.CharField(_("kind"), max_length=32)
    value = models.FloatField(_("reading"))
    measured_at = models.DateTimeField(_("measured at"))

    class Meta:
        verbose_name = _("reading kept with care")
        verbose_name_plural = _("readings kept with care")
        ordering = ["event_id", "kind"]
        constraints = [
            models.UniqueConstraint(fields=["event", "kind"], name="care_reading_unique_kind"),
        ]

    def __str__(self) -> str:
        return f"{self.kind} {self.value} · {self.event}"
