"""The daily digest and the evening reminder: what needs care today, in a few lines.

3 plants need care today
Living room: Water Monty (2 days overdue), Mist Fern
Garden: Water Rose
Frost likely tonight at Home (low of -1°C).
On the first of the month: 2 plants are worth a look: https://plants.example.com/plants/looking-back
Open Sunfleck: https://plants.example.com/
"""

from dataclasses import dataclass
from datetime import date, timedelta

from django.conf import settings
from django.utils import formats, translation
from django.utils.text import get_text_list
from django.utils.translation import gettext, ngettext

from sunfleck.accounts.models import Household, Role, UnitSystem, User
from sunfleck.accounts.permissions import get_membership
from sunfleck.care.findings import worth_a_look
from sunfleck.care.schedules import Task, due_tasks
from sunfleck.care.warnings import EarlyWarning, weather_warnings
from sunfleck.garden.reminders import Reminder, reminders
from sunfleck.notifications.models import NotificationKind
from sunfleck.places.models import Site
from sunfleck.places.time import site_today
from sunfleck.plugins.registry import registry
from sunfleck.plugins.types import Alert, SiteConditions


@dataclass(frozen=True)
class Message:
    title: str
    body: str


def compose(
    user: User, household: Household, kind: NotificationKind, day: date | None = None
) -> Message | None:
    """The person's digest or reminder for `day` (their own date), or None if there's nothing
    to tell them."""
    with translation.override(user.locale or settings.LANGUAGE_CODE):
        tasks = due_tasks(household, days_ahead=0)
        digest = kind == NotificationKind.DIGEST
        forecasts = _forecasts(household) if digest else {}
        frost = _frost_lines(user, forecasts)
        by_id = {site.pk: conditions for site, conditions in forecasts.items()}
        weather = _weather_warning_lines(user, household, by_id) if digest else []
        garden = [_garden_line(item) for item in reminders(household)] if digest else []
        worth = _worth_a_look(user, household) if digest and day and day.day == 1 else 0
        anything_else = bool(tasks or frost or weather or garden)
        if not anything_else and not worth:
            return None
        lines = [*_task_lines(tasks), *garden, *frost, *weather]
        if worth:
            lines.append(_worth_a_look_line(worth))
        if settings.PUBLIC_URL:
            lines.append(gettext("Open Sunfleck: %(url)s/") % {"url": settings.PUBLIC_URL})
        if anything_else:
            title = _title(tasks, kind, bool(frost), bool(weather))
        else:
            title = _worth_a_look_title(worth)
        return Message(title, "\n".join(lines))


def _worth_a_look(user: User, household: Household) -> int:
    """How many plants are worth a look, for a Gardener or Admin, who can act on them."""
    membership = get_membership(user)
    if membership is None or not Role(membership.role).includes(Role.GARDENER):
        return 0
    return len(worth_a_look(household))


def _worth_a_look_line(count: int) -> str:
    """Once a month, never the findings themselves: they're on each plant's page."""
    if settings.PUBLIC_URL:
        return ngettext(
            "%(count)d plant is worth a look: %(url)s/plants/looking-back",
            "%(count)d plants are worth a look: %(url)s/plants/looking-back",
            count,
        ) % {"count": count, "url": settings.PUBLIC_URL}
    return ngettext(
        "%(count)d plant is worth a look: see Looking back in Sunfleck.",
        "%(count)d plants are worth a look: see Looking back in Sunfleck.",
        count,
    ) % {"count": count}


def _worth_a_look_title(count: int) -> str:
    return ngettext(
        "%(count)d plant is worth a look", "%(count)d plants are worth a look", count
    ) % {"count": count}


def _title(tasks: list[Task], kind: NotificationKind, frost: bool, weather: bool) -> str:
    plants = len({task.schedule.plant_id for task in tasks})
    if not plants:
        if frost:
            return gettext("Frost warning")
        if weather:
            return gettext("Plants outside: too cold or too hot")
        return gettext("In the garden today")
    if kind == NotificationKind.REMINDER:
        return ngettext(
            "Still to do today: %(count)d plant",
            "Still to do today: %(count)d plants",
            plants,
        ) % {"count": plants}
    return ngettext(
        "%(count)d plant needs care today", "%(count)d plants need care today", plants
    ) % {"count": plants}


def _task_lines(tasks: list[Task]) -> list[str]:
    by_location: dict[str, list[str]] = {}
    for task in tasks:
        plant = task.schedule.plant
        where = plant.location.name if plant.location else gettext("No location")
        item = f"{task.schedule.care_type.name} {plant.nickname}"
        if task.days_until < 0:
            overdue = -task.days_until
            item += " (%s)" % (
                ngettext("%(days)d day overdue", "%(days)d days overdue", overdue)
                % {"days": overdue}
            )
        by_location.setdefault(where, []).append(item)
    return [f"{where}: {', '.join(items)}" for where, items in by_location.items()]


def _garden_line(item: Reminder) -> str:
    """Once, on the day its time starts: "Time to sow Pepper indoors, until Mar 11 (2 packets)." """
    until = formats.date_format(item.until, "MONTH_DAY_FORMAT") if item.until else ""
    if item.kind == "sow_indoors" or item.kind == "sow_outdoors":
        if item.kind == "sow_indoors":
            line = gettext("Time to sow %(name)s indoors, until %(until)s.")
        else:
            line = gettext("Time to sow %(name)s outdoors, until %(until)s.")
        line = line % {"name": item.name, "until": until}
        if item.count > 1:
            packets = ngettext("%(count)d packet", "%(count)d packets", item.count)
            line = f"{line[:-1]} ({packets % {'count': item.count}})."
        return line
    if item.kind == "buy":
        if item.step == "plant_out":
            line = gettext("On your wishlist: %(name)s is planted out from today. Time to buy it.")
        elif item.step == "sow_outdoors":
            line = gettext(
                "On your wishlist: %(name)s is sown outdoors from today. Time to buy the seeds."
            )
        else:
            line = gettext(
                "On your wishlist: %(name)s is sown indoors from today. Time to buy the seeds."
            )
        return line % {"name": item.name}
    if item.kind == "harden_off":
        return gettext(
            "Start hardening off %(name)s: a little longer outside each day, for %(days)d days "
            "before planting out."
        ) % {"name": item.name, "days": item.count}
    return gettext("Time to plant out %(name)s, typically from today until %(until)s.") % {
        "name": item.name,
        "until": until,
    }


def _forecasts(household: Household) -> dict[Site, SiteConditions]:
    """Each site's conditions, from the first plugin that gives them, by site name."""
    forecasts = {}
    for site in Site.objects.filter(household=household).order_by("name"):
        answers = registry.call("site_conditions", household, SiteConditions, site=site)
        if answers:
            forecasts[site] = answers[0].result
    return forecasts


def _frost_lines(user: User, forecasts: dict[Site, SiteConditions]) -> list[str]:
    lines = []
    for site, conditions in forecasts.items():
        today = site_today(site)
        for alert in conditions.alerts:
            if alert.kind == "frost":
                lines.append(_frost_line(user, site, alert, today))
    return lines


def _weather_warning_lines(
    user: User, household: Household, forecasts: dict[int, SiteConditions]
) -> list[str]:
    """Too cold or too hot for plants outside, one line per site, day and kind, e.g. "Too cold
    on Thursday night at Home for Basil and Lemon (a low of 6°C)."
    """
    groups: dict[tuple[date, str, Site], list[EarlyWarning]] = {}
    for warning in weather_warnings(household, forecasts):
        site = warning.plant.location.site if warning.plant.location else None
        if site is None or warning.on is None:  # pragma: no cover - always outside, on a day
            continue
        groups.setdefault((warning.on, warning.kind, site), []).append(warning)
    lines = []
    for (on, kind, site), warnings in groups.items():
        names = get_text_list([w.plant.nickname for w in warnings], gettext("and"))
        today = site_today(site)
        values = {"site": site.name, "plants": names}
        if kind == "cold":
            values["low"] = _temperature(user, min(float(w.temperature_c or 0) for w in warnings))
            line = gettext("Too cold %(when)s at %(site)s for %(plants)s (a low of %(low)s).")
            values["when"] = _night(on, today)
        else:
            values["high"] = _temperature(user, max(float(w.temperature_c or 0) for w in warnings))
            line = gettext("Too hot %(when)s at %(site)s for %(plants)s (a high of %(high)s).")
            values["when"] = _day(on, today)
        lines.append(line % values)
    return lines


def _night(low_on: date, today: date) -> str:
    """The night of a date's low: the one before it, since lows usually come before dawn."""
    on = low_on - timedelta(days=1)
    if on <= today:
        return gettext("tonight")
    if on == today + timedelta(days=1):
        return gettext("tomorrow night")
    return gettext("on %(day)s night") % {"day": formats.date_format(on, "l")}


def _day(on: date, today: date) -> str:
    if on <= today:
        return gettext("today")
    if on == today + timedelta(days=1):
        return gettext("tomorrow")
    return gettext("on %(day)s") % {"day": formats.date_format(on, "l")}


def _frost_line(user: User, site: Site, alert: Alert, today: date) -> str:
    when = _night(alert.on, today)
    return gettext("Frost likely %(when)s at %(site)s (low of %(low)s).") % {
        "when": when,
        "site": site.name,
        "low": _temperature(user, float(alert.details["min_c"])),
    }


def _temperature(user: User, celsius: float) -> str:
    if user.unit_system == UnitSystem.IMPERIAL:
        return f"{round(celsius * 1.8 + 32)}°F"
    return f"{round(celsius, 1):g}°C"
