"""Calibrating a soil moisture sensor from the "How was the soil?" answers.

Every soil sensor reads differently in every pot and soil, so a reading means nothing until
it's compared with what the person found. When watering is logged with an answer, the
reading from just before is kept with it. From those pairs, this finds the plant's
**watering point**: the reading at which watering is just right. Readings answered "too dry"
should be below it, and "still wet" above it.
"""

import statistics
from collections.abc import Sequence
from dataclasses import dataclass
from itertools import pairwise

from sunfleck.prediction.engine import FEEDBACK_MEMORY

# Answers needed before the watering point is used, and how many different answers among them
# (e.g. two "just right" and a "still wet"): three of the same can't tell where the point is.
MIN_ANSWERS = 3
MIN_KINDS = 2

TOO_DRY = "too_dry"
JUST_RIGHT = "just_right"
STILL_WET = "still_wet"
ANSWERS = frozenset({TOO_DRY, JUST_RIGHT, STILL_WET})


@dataclass(frozen=True)
class Answer:
    """A "How was the soil?" answer, and the sensor's reading just before it."""

    feedback: str
    value: float


@dataclass(frozen=True)
class Calibration:
    """What the answers say about a soil sensor.

    `watering_point` is None until there are enough answers (`ready`). `agrees` is False when
    some answers contradict others (a "still wet" reading below a "too dry" one): the point is
    still worked out, but the person should know it's uncertain.
    """

    watering_point: float | None
    answers: int
    ready: bool
    agrees: bool


def calibrate(answers: Sequence[Answer]) -> Calibration:
    """The watering point from the answers, oldest first. Only the last ones count, as for
    the feedback factor, so the point follows a plant whose soil or pot has changed."""
    recent = [answer for answer in answers if answer.feedback in ANSWERS][-FEEDBACK_MEMORY:]
    dry = [answer.value for answer in recent if answer.feedback == TOO_DRY]
    right = [answer.value for answer in recent if answer.feedback == JUST_RIGHT]
    wet = [answer.value for answer in recent if answer.feedback == STILL_WET]
    agrees = _in_order(dry, right, wet)
    kinds = sum(1 for values in (dry, right, wet) if values)
    ready = len(recent) >= MIN_ANSWERS and kinds >= MIN_KINDS
    if not ready:
        return Calibration(None, len(recent), ready=False, agrees=agrees)
    if right:
        point = statistics.median(right)
        # Kept above the driest "too dry" and below the wettest "still wet", where those two
        # don't contradict each other.
        low = max(dry, default=-float("inf"))
        high = min(wet, default=float("inf"))
        if low <= high:
            point = min(max(point, low), high)
    else:
        # Only "too dry" and "still wet" (two kinds are needed): halfway between them.
        point = (max(dry) + min(wet)) / 2
    return Calibration(round(point, 1), len(recent), ready=True, agrees=agrees)


def _in_order(dry: list[float], right: list[float], wet: list[float]) -> bool:
    """Whether every "too dry" reading is below every "just right" one, and those below every
    "still wet" one (equal readings are allowed)."""
    groups = [values for values in (dry, right, wet) if values]
    return all(max(lower) <= min(upper) for lower, upper in pairwise(groups))
