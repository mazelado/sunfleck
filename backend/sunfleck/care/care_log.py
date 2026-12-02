"""The care log as a spreadsheet (CSV): one row per care, for people who want to make their own
graphs. Not a backup: the ZIP export is the way to move a household.

In the person's language and units, with dates and times where each plant grows. Written a
few thousand rows at a time, so a large household's log never has to fit in memory.
"""

import csv
from collections.abc import Iterator

from django.conf import settings
from django.utils import translation
from django.utils.translation import gettext as _
from django.utils.translation import pgettext_lazy

from sunfleck.accounts.models import Household, UnitSystem, User
from sunfleck.care.models import CareEvent, CareType, Feedback, Strength
from sunfleck.places.time import zone_named

CHUNK = 2000
ML_PER_FL_OZ = 29.5735
# A cell starting with one of these could run as a formula when the file is opened in a
# spreadsheet (CSV injection), so it's written with a ' in front.
FORMULA_STARTS = ("=", "+", "-", "@", "\t", "\r")

# The built-in care types' names, so a spreadsheet in Spanish says "Regar", not "Water".
BUILTIN_NAMES = {
    "water": pgettext_lazy("care type", "Water"),
    "fertilize": pgettext_lazy("care type", "Fertilize"),
    "repot": pgettext_lazy("care type", "Repot"),
    "prune": pgettext_lazy("care type", "Prune"),
    "mist": pgettext_lazy("care type", "Mist"),
    "rotate": pgettext_lazy("care type", "Rotate"),
    "clean_leaves": pgettext_lazy("care type", "Clean leaves"),
    "pest_check": pgettext_lazy("care type", "Check for pests"),
}


class _Echo:
    """A file that hands back what's written, for `csv.writer` to write one row at a time."""

    def write(self, value: str) -> str:
        return value


def safe(value: str) -> str:
    """A cell that a spreadsheet shows as text, never runs as a formula."""
    return f"'{value}" if value.startswith(FORMULA_STARTS) else value


def filename(day: str) -> str:
    return f"sunfleck-care-log-{day}.csv"


def care_log_rows(household: Household, user: User) -> Iterator[str]:
    """The household's whole care log, oldest first, as lines of CSV for `user`: a byte order
    mark (so spreadsheets read accents right), the headings, then one line per care."""
    writer = csv.writer(_Echo())
    with translation.override(user.locale or settings.LANGUAGE_CODE):
        imperial = user.unit_system == UnitSystem.IMPERIAL
        yield "﻿" + writer.writerow(_headings(imperial))
        events = (
            CareEvent.objects.filter(plant__household=household)
            .select_related("plant__location__site", "care_type", "performed_by", "fertilizer")
            .order_by("performed_at", "pk")
        )
        for event in events.iterator(chunk_size=CHUNK):
            yield writer.writerow([safe(cell) for cell in _row(event, imperial)])


def _headings(imperial: bool) -> list[str]:
    return [
        _("Date"),
        _("Time"),
        _("Plant"),
        _("Care"),
        _("Skipped"),
        _("Estimated"),
        _("Water (fl oz)") if imperial else _("Water (ml)"),
        _("Fertilizer"),
        _("Strength"),
        _("Soil"),
        _("Who"),
        _("Notes"),
    ]


def _care_name(care_type: CareType) -> str:
    if care_type.is_builtin:
        name = BUILTIN_NAMES.get(care_type.key)
        return str(name) if name is not None else care_type.name
    return care_type.name


def _row(event: CareEvent, imperial: bool) -> list[str]:
    site = event.plant.location.site if event.plant.location else None
    local = event.performed_at.astimezone(zone_named(site.timezone if site else None))
    water = ""
    if event.amount_ml:
        water = f"{event.amount_ml / ML_PER_FL_OZ:.1f}" if imperial else str(event.amount_ml)
    if event.performed_by:
        who = event.performed_by.get_full_name()
    elif event.sitter_name:
        who = _("%(name)s (plant sitter)") % {"name": event.sitter_name}
    else:
        who = ""
    return [
        local.date().isoformat(),
        local.strftime("%H:%M"),
        event.plant.nickname,
        _care_name(event.care_type),
        _("yes") if event.skipped else "",
        _("yes") if event.estimated else "",
        water,
        event.fertilizer.name if event.fertilizer else "",
        str(Strength(event.strength).label) if event.strength else "",
        str(Feedback(event.feedback).label) if event.feedback else "",
        who,
        event.notes,
    ]
