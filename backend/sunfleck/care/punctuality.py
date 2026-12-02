"""Whether care was on time, late or skipped, against the prediction in force when it was done.

Facts, not a score: the household report counts them by month (see the Sunflower plan,
decision 2). Early counts as on time: watering too early shows up as "still wet" instead.
"""

from typing import Literal

from sunfleck.care.selectors import ScheduledCare

Punctuality = Literal["on_time", "late", "skipped"]

# How many days after the due date care is still on time: a day for care every week or more
# often, two for every fortnight, and a fifth of the interval beyond (6 days for 30).
WEEK = 7
FORTNIGHT = 14
SHORT_MARGIN_DAYS = 1
FORTNIGHT_MARGIN_DAYS = 2
LONG_MARGIN_SHARE = 5


def late_after_days(interval_days: int) -> int:
    """The most days after the due date that care every `interval_days` is still on time."""
    if interval_days <= WEEK:
        return SHORT_MARGIN_DAYS
    if interval_days <= FORTNIGHT:
        return FORTNIGHT_MARGIN_DAYS
    return round(interval_days / LONG_MARGIN_SHARE)


def punctuality(care: ScheduledCare) -> Punctuality | None:
    """On time, late or skipped; None when nothing was due (no prediction yet, or resting).

    Care never logged isn't a row, so it's never counted as missed: the next care is late.
    """
    if care.predicted_due is None or care.predicted_interval_days is None:
        return None
    if care.skipped:
        return "skipped"
    days = care.days_from_due or 0
    return "late" if days > late_after_days(care.predicted_interval_days) else "on_time"
