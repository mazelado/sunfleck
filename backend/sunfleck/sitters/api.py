"""Plant sitter links, for Admins: make one, see them, end one early. (The sitter's own pages
come with their own small API, reached by the link's token alone.)"""

from datetime import date, datetime
from typing import Literal

from django.conf import settings
from django.http import HttpRequest
from django.utils import timezone
from ninja import Query, Router, Schema, Status
from ninja.security import django_auth
from pydantic import Field

from sunfleck.accounts.models import Role
from sunfleck.accounts.permissions import require_role
from sunfleck.core.errors import ApiError
from sunfleck.core.pagination import ListQuery, paginate
from sunfleck.sitters import services
from sunfleck.sitters.models import SitterLink

router = Router(tags=["sitters"], auth=django_auth)

LinkStatus = Literal["upcoming", "open", "ended"]


class SitterLinkIn(Schema):
    sitter_name: str = Field(min_length=1, max_length=100, description="Shown with their care.")
    starts_on: date = Field(description="The first day it works, in the household's time zone.")
    ends_on: date = Field(
        description=f"The last day it works; at most {services.MAX_DAYS} days in all."
    )


class SitterLinkOut(Schema):
    id: int
    sitter_name: str
    starts_on: date
    ends_on: date
    status: LinkStatus = Field(description="Whether it works yet, now, or no longer.")
    created_by: str | None = Field(description="Who made it, if they're still a member.")
    created_at: datetime


class SitterLinkCreatedOut(SitterLinkOut):
    url: str = Field(description="The sitter's private address. It can't be shown again.")


class SitterLinkPage(Schema):
    items: list[SitterLinkOut]
    count: int


def _status(link: SitterLink, now: datetime) -> LinkStatus:
    today = link.today(now)
    if today < link.starts_on:
        return "upcoming"
    return "open" if today <= link.ends_on else "ended"


def _link_out(link: SitterLink, now: datetime) -> SitterLinkOut:
    return SitterLinkOut(
        id=link.pk,
        sitter_name=link.sitter_name,
        starts_on=link.starts_on,
        ends_on=link.ends_on,
        status=_status(link, now),
        created_by=link.created_by.get_short_name() if link.created_by else None,
        created_at=link.created_at,
    )


@router.get("/household/sitter-links", response=SitterLinkPage)
def list_links(request: HttpRequest, query: Query[ListQuery]) -> SitterLinkPage:
    """The household's plant sitter links, by first day, including those that have ended."""
    household = require_role(request, Role.ADMIN).household
    links, count = paginate(
        household.sitter_links.select_related("created_by").order_by("starts_on", "pk"), query
    )
    now = timezone.now()
    return SitterLinkPage(items=[_link_out(link, now) for link in links], count=count)


@router.post("/household/sitter-links", response={201: SitterLinkCreatedOut})
def create_link(request: HttpRequest, data: SitterLinkIn) -> Status[SitterLinkCreatedOut]:
    """Make a link for a plant sitter, open from its first day to its last."""
    membership = require_role(request, Role.ADMIN)
    link, token = services.create_link(
        membership.household, membership.user, data.sitter_name, data.starts_on, data.ends_on
    )
    base = settings.PUBLIC_URL or request.build_absolute_uri("/").rstrip("/")
    out = _link_out(link, timezone.now())
    return Status(201, SitterLinkCreatedOut(**out.model_dump(), url=f"{base}/sit/{token}"))


@router.delete("/household/sitter-links/{link_id}", response={204: None})
def end_link(request: HttpRequest, link_id: int) -> Status[None]:
    """End a link at once. Care already logged through it stays, with the sitter's name."""
    household = require_role(request, Role.ADMIN).household
    link = household.sitter_links.filter(pk=link_id).first()
    if link is None:
        raise ApiError(404, "sitter_link_not_found", "This plant sitter link doesn't exist.")
    services.end_link(link)
    return Status(204, None)
