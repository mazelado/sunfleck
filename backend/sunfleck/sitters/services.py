"""Making and ending plant sitter links."""

import hashlib
import secrets
from datetime import date, timedelta
from zoneinfo import ZoneInfo

from django.utils import timezone
from django.utils.translation import gettext as _

from sunfleck.accounts.models import Household, User
from sunfleck.core.errors import ServiceError
from sunfleck.places.models import Site
from sunfleck.places.time import default_zone_name
from sunfleck.sitters.models import SitterLink

# The longest a link can be open, first and last day included.
MAX_DAYS = 60


class SittersError(ServiceError):
    pass


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def household_zone(household: Household) -> str:
    """The household's time zone: its first place's, or the default zone without one."""
    site = Site.objects.filter(household=household).order_by("pk").first()
    return site.timezone if site else default_zone_name()


def create_link(
    household: Household, created_by: User, sitter_name: str, starts_on: date, ends_on: date
) -> tuple[SitterLink, str]:
    """Make a sitter's link for these days. Returns it and its token, which can't be shown
    again. The days are the household's, and the link can be open for up to MAX_DAYS."""
    sitter_name = sitter_name.strip()
    if not sitter_name:
        # Their care is shown with their name, and only care in their name can be taken back.
        raise SittersError("name_required", _("Enter the sitter's name."), "sitter_name")
    zone = household_zone(household)
    today = timezone.now().astimezone(ZoneInfo(zone)).date()
    if starts_on < today:
        raise SittersError(
            "starts_in_the_past", _("The first day can't be in the past."), "starts_on"
        )
    if ends_on < starts_on:
        raise SittersError(
            "ends_before_start", _("The last day can't be before the first."), "ends_on"
        )
    if ends_on - starts_on >= timedelta(days=MAX_DAYS):
        raise SittersError(
            "too_long",
            _("A link can be open for up to %(days)d days.") % {"days": MAX_DAYS},
            "ends_on",
        )
    token = secrets.token_urlsafe(32)
    link = SitterLink.objects.create(
        household=household,
        sitter_name=sitter_name,
        starts_on=starts_on,
        ends_on=ends_on,
        timezone=zone,
        unit_system=created_by.unit_system,
        token_hash=hash_token(token),
        created_by=created_by,
    )
    return link, token


def end_link(link: SitterLink) -> None:
    """Stop the link at once. The care logged through it keeps the sitter's name."""
    link.delete()
