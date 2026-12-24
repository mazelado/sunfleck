"""Background jobs for sensors (run by the worker, see settings.HUEY)."""

import logging

from huey import crontab
from huey.contrib.djhuey import db_periodic_task

from sunfleck.care.schedules import recalculate_out_of_date
from sunfleck.care.signals import mark_out_of_date
from sunfleck.sensors.services import collect_readings

logger = logging.getLogger(__name__)


@db_periodic_task(crontab(minute="*/15"), name="sensors.read_sensors")
def read_sensors() -> None:
    """Every 15 minutes: read the sensors chosen for plants and rooms, keep the latest readings,
    and add them to the day's summaries. Plants whose soil crossed their watering point, or whose
    sensor went quiet, get their watering date worked out again now, so Today and reminders
    follow it."""
    collected = collect_readings()
    if collected.crossed:
        mark_out_of_date(pk__in=collected.crossed)
        recalculate_out_of_date()
    if collected.sensors:
        logger.info(
            "Read %d sensors, %d daily summaries updated", collected.sensors, collected.days
        )
