"""What the morning digest says about the garden: once, on the day each step's time starts.

- Seeds the household has: time to sow them, indoors or outdoors.
- Crops on the wishlist: time to buy the seeds (or young plants), when their first step starts.
- Seedlings sown indoors and not planted out yet: time to start hardening them off, then to
  plant them out, from their crop's typical planting-out date.

Seeds and wishes are timed at the calendar's place; seedlings at their own location's place.
"""

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

from sunfleck.accounts.models import Household
from sunfleck.garden import calendar
from sunfleck.garden.models import SeedPacket, Sowing
from sunfleck.places.models import Site
from sunfleck.places.time import site_today
from sunfleck.plants.models import CARED_FOR, Wish
from sunfleck.taxonomy.selectors import seedling_rules

Kind = Literal["sow_indoors", "sow_outdoors", "buy", "harden_off", "plant_out"]


@dataclass(frozen=True)
class Reminder:
    kind: Kind
    name: str
    # The step's last day (sowing), or the crop's first step, for a wish.
    until: date | None = None
    step: calendar.Action | None = None
    # How many seed packets (sowing), or days of hardening off.
    count: int = 1


def _opening_today(
    crop: dict[str, object], site: Site, today: date
) -> list[tuple[calendar.Action, date, date]]:
    return [step for step in calendar.ahead(crop, site, today) if step[1] == today]


def _seed_reminders(household: Household, site: Site, today: date) -> list[Reminder]:
    found: dict[tuple[Kind, str], Reminder] = {}
    for packet in SeedPacket.objects.filter(household=household).select_related("taxon"):
        if not (packet.taxon and packet.taxon.crop):
            continue
        for action, _, ends_on in _opening_today(packet.taxon.crop, site, today):
            if action == "sow_indoors" or action == "sow_outdoors":
                key = (action, packet.display_name)
                same = found.get(key)
                count = same.count + 1 if same else 1
                found[key] = Reminder(action, packet.display_name, ends_on, count=count)
    return list(found.values())


def _wish_reminders(household: Household, site: Site, today: date) -> list[Reminder]:
    reminders = []
    for wish in Wish.objects.filter(household=household).select_related("taxon"):
        if not (wish.taxon and wish.taxon.crop):
            continue
        steps = calendar.ahead(wish.taxon.crop, site, today)
        first = next((step for step in steps if step[0] != "harvest"), None)
        if first and first[1] == today:
            reminders.append(Reminder("buy", wish.name, first[2], step=first[0]))
    return reminders


def _seedling_reminders(household: Household, default: Site) -> list[Reminder]:
    rules = seedling_rules()
    if rules is None:
        return []
    reminders = []
    sowings = Sowing.objects.filter(
        plant__household=household,
        plant__status__in=CARED_FOR,
        indoors=True,
        planted_out_on__isnull=True,
    ).select_related("plant__taxon", "plant__location__site")
    for sowing in sowings:
        plant = sowing.plant
        crop = plant.taxon.crop if plant.taxon else None
        if not crop:
            continue
        site = plant.location.site if plant.location else default
        today = site_today(site)
        season = calendar.next_season(crop, site, sowing.sown_on)
        plant_out = next((step for step in season if step[0] == "plant_out"), None)
        if plant_out is None:
            continue
        hardening_from = plant_out[1] - timedelta(days=rules.hardening_days)
        if today == hardening_from and sowing.hardening_from is None:
            reminders.append(Reminder("harden_off", plant.nickname, count=rules.hardening_days))
        elif today == plant_out[1]:
            reminders.append(Reminder("plant_out", plant.nickname, plant_out[2]))
    return reminders


def reminders(household: Household) -> list[Reminder]:
    """The garden's reminders for today, in the order they're told: seeds, wishes,
    seedlings. None when the household doesn't use the Garden area."""
    site = calendar.default_site(household) if household.garden else None
    if site is None:
        return []
    today = site_today(site)
    return [
        *sorted(_seed_reminders(household, site, today), key=lambda item: item.name),
        *sorted(_wish_reminders(household, site, today), key=lambda item: item.name),
        *sorted(_seedling_reminders(household, site), key=lambda item: item.name),
    ]
