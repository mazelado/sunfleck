"""What day and time it is at a site. Each site has its own time zone, which decides what
"today" is there (see docs/STYLE_GUIDE.md). Without a site (a plant without a location), the
default zone: TIME_ZONE when it's set, otherwise the first site's, so nobody has to choose one
when installing."""

import time
from datetime import date
from typing import Any
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver
from django.utils import timezone

from sunfleck.places.models import Site

# How long another process may use an old default after a site changes. In this process it's
# forgotten as soon as a site is saved or deleted.
DEFAULT_ZONE_SECONDS = 60
_default: tuple[float, str] | None = None
_clock = time.monotonic  # replaced in tests


def default_zone_name() -> str:
    """The time zone where there's no site: TIME_ZONE when it's set, otherwise the first
    site's, or UTC before there's one. Remembered for a while, as it's asked for each plant."""
    global _default
    if not settings.TIME_ZONE_FROM_PLACES:
        return settings.TIME_ZONE
    now = _clock()
    if _default is None or now - _default[0] > DEFAULT_ZONE_SECONDS:
        first = Site.objects.order_by("pk").values_list("timezone", flat=True).first()
        _default = (now, first or "UTC")
    return _default[1]


def forget_default_zone() -> None:
    global _default
    _default = None


@receiver([post_save, post_delete], sender=Site)
def _site_changed(**kwargs: Any) -> None:
    forget_default_zone()


def zone_named(name: str | None) -> ZoneInfo:
    """A site's time zone from its name, or the default zone without a site (None)."""
    return ZoneInfo(name or default_zone_name())


def site_zone(site: Site | None) -> ZoneInfo:
    """The site's time zone, or the default zone without a site."""
    return zone_named(site.timezone if site else None)


def site_today(site: Site | None) -> date:
    """Today at the site."""
    return timezone.now().astimezone(site_zone(site)).date()
