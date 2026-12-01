"""Plant sitters: a link that lets someone without an account do the household's care for a
few days (see docs/quince-plan-2026-11.md, decision 5)."""

from datetime import date, datetime
from zoneinfo import ZoneInfo

from django.db import models
from django.db.models import F, Q
from django.utils.translation import gettext_lazy as _

from sunfleck.accounts.models import Household, UnitSystem, User


class SitterLink(models.Model):
    """A plant sitter's link: open from its first day to its last, in the household's time
    zone when it was made, then it stops working.

    Like an invitation, its token is random and shown once; only its hash is kept, so a leaked
    database doesn't give the links away. Ending a link deletes it. Care logged through it
    keeps the sitter's name (`CareEvent.sitter_name`).
    """

    household = models.ForeignKey(Household, on_delete=models.CASCADE, related_name="sitter_links")
    sitter_name = models.CharField(_("sitter's name"), max_length=100)
    starts_on = models.DateField(_("first day"))
    ends_on = models.DateField(_("last day"))
    # The household's time zone when it was made, which says when its days start and end.
    timezone = models.CharField(max_length=64)
    # The units of the Admin who made it, for the amounts the sitter sees.
    unit_system = models.CharField(max_length=16, choices=UnitSystem.choices)
    token_hash = models.CharField(max_length=64, unique=True)
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name="sitter_links_made"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _("plant sitter link")
        verbose_name_plural = _("plant sitter links")
        ordering = ["starts_on", "pk"]
        constraints = [
            models.CheckConstraint(
                condition=Q(ends_on__gte=F("starts_on")), name="sitters_link_ends_after_start"
            )
        ]

    def __str__(self) -> str:
        return f"{self.sitter_name} ({self.starts_on} to {self.ends_on})"

    def today(self, now: datetime) -> date:
        """The day it is for the link: in the time zone its dates are in."""
        return now.astimezone(ZoneInfo(self.timezone)).date()

    def is_open(self, now: datetime) -> bool:
        """Whether the link works now: from its first day to its last, both included."""
        return self.starts_on <= self.today(now) <= self.ends_on
