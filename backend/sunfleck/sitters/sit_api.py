"""The plant sitter's own small API, reached by their link's token alone, with no account and
no session (docs/quince-plan-2026-11.md, decision 5a, option A).

It shows the household's care for today and tomorrow, logs it, takes it back within a few
minutes, and serves the plants' cover photos. Nothing else: not the members, places, other
notes, AI conversations, sensors or settings. Requests are limited per link.
"""

from datetime import date, datetime, timedelta
from pathlib import PurePosixPath
from typing import Literal

from django.http import FileResponse, HttpRequest
from django.utils import timezone
from ninja import Router, Schema, Status
from pydantic import Field

from sunfleck.accounts.models import UnitSystem
from sunfleck.care import services as care_services
from sunfleck.care.models import CareType, Feedback
from sunfleck.core.errors import ApiError
from sunfleck.core.limits import per_link
from sunfleck.plants.api import PHOTO_CACHE_CONTROL
from sunfleck.plants.models import Plant
from sunfleck.sitters import selectors
from sunfleck.sitters.models import SitterLink

router = Router(tags=["plant sitter"])


class SitterCareTypeOut(Schema):
    key: str | None = Field(description="Built-in types only, e.g. `water`; used to translate.")
    name: str
    icon: str
    counts_as_watering: bool


class SitterPlantOut(Schema):
    id: int
    nickname: str
    location: str | None = Field(description="The room or spot it's in.")
    cover_thumbnail_url: str | None
    sitter_note: str = Field(description="What the household wants the sitter to know.")


class SitterTaskOut(Schema):
    schedule_id: int
    plant: SitterPlantOut
    care_type: SitterCareTypeOut
    day: Literal["today", "tomorrow"] = Field(
        description="`today` (including overdue care) or `tomorrow`."
    )
    water_ml: int | None = Field(description="Watering a pot: about how much, if known.")
    last_done_on: date | None = Field(description="When this care was last done.")


class SitterPageOut(Schema):
    sitter_name: str
    household_name: str
    starts_on: date
    ends_on: date
    today: date = Field(description="The day it is for the link, in its time zone.")
    unit_system: UnitSystem = Field(description="The units to show amounts in.")
    tasks: list[SitterTaskOut]


class SitterCareIn(Schema):
    schedule_id: int
    skipped: bool = Field(default=False, description="Not done, e.g. the soil was still wet.")
    feedback: Feedback | None = Field(default=None, description="Watering: how the soil was.")


class SitterCareOut(Schema):
    event_id: int
    undo_until: datetime = Field(description="Until when it can be taken back.")


def _open_link(token: str) -> SitterLink:
    """The link, if it works now; otherwise why not."""
    link = selectors.link_for(token)
    if link is None:
        raise ApiError(404, "sitter_link_not_found", "This link doesn't work.")
    now = timezone.now()
    if link.today(now) < link.starts_on:
        raise ApiError(
            403,
            "sitter_link_not_open_yet",
            "This link works from its first day.",
            {"starts_on": link.starts_on.isoformat()},
        )
    if not link.is_open(now):
        raise ApiError(410, "sitter_link_ended", "This link has ended.")
    per_link(link.pk)
    return link


def _thumbnail(token: str, plant: Plant) -> str | None:
    photo = plant.cover_photo
    if photo is None:
        return None
    # It changes with the crop, like members' thumbnails.
    version = PurePosixPath(photo.thumbnail.name or "").stem
    return f"/api/v1/sit/{token}/photos/{photo.pk}/thumbnail?v={version}"


def _care_type_out(care_type: CareType) -> SitterCareTypeOut:
    return SitterCareTypeOut(
        key=care_type.key or None,
        name=care_type.name,
        icon=care_type.icon,
        counts_as_watering=care_type.counts_as_watering,
    )


@router.get("/sit/{token}", response=SitterPageOut, auth=None)
def sitter_page(request: HttpRequest, token: str) -> SitterPageOut:
    """What a plant sitter sees: the care due today (or overdue) and tomorrow."""
    link = _open_link(token)
    tasks = []
    for item in selectors.sitter_tasks(link):
        schedule = item.task.schedule
        plant = schedule.plant
        tasks.append(
            SitterTaskOut(
                schedule_id=schedule.pk,
                plant=SitterPlantOut(
                    id=plant.pk,
                    nickname=plant.nickname,
                    location=plant.location.name if plant.location else None,
                    cover_thumbnail_url=_thumbnail(token, plant),
                    sitter_note=plant.sitter_note,
                ),
                care_type=_care_type_out(schedule.care_type),
                day=item.day,
                water_ml=item.water_ml,
                last_done_on=item.last_done_on,
            )
        )
    return SitterPageOut(
        sitter_name=link.sitter_name,
        household_name=link.household.name,
        starts_on=link.starts_on,
        ends_on=link.ends_on,
        today=link.today(timezone.now()),
        unit_system=UnitSystem(link.unit_system),
        tasks=tasks,
    )


@router.post("/sit/{token}/care", response={201: SitterCareOut}, auth=None)
def log_care(request: HttpRequest, token: str, data: SitterCareIn) -> Status[SitterCareOut]:
    """Log care as done (or skipped), now, in the sitter's name."""
    link = _open_link(token)
    schedule = selectors.schedule_for(link, data.schedule_id)
    if schedule is None:
        raise ApiError(404, "schedule_not_found", "This care isn't on the list.")
    event = care_services.log_care(
        schedule.plant,
        care_services.CareEventData(
            care_type_id=schedule.care_type_id,
            skipped=data.skipped,
            feedback=data.feedback,
            # Fertilizing in one tap: what was used last time, as for members.
            fertilizer_not_given=True,
            sitter_name=link.sitter_name,
        ),
        None,
    )
    undo_until = event.created_at + timedelta(minutes=selectors.UNDO_MINUTES)
    return Status(201, SitterCareOut(event_id=event.pk, undo_until=undo_until))


@router.delete("/sit/{token}/care/{event_id}", response={204: None}, auth=None)
def undo_care(request: HttpRequest, token: str, event_id: int) -> Status[None]:
    """Take back care the sitter logged, within a few minutes."""
    link = _open_link(token)
    event = selectors.undoable_event(link, event_id, timezone.now())
    if event is None:
        raise ApiError(404, "care_event_not_found", "This can't be taken back any more.")
    event.delete()
    return Status(204, None)


@router.get("/sit/{token}/photos/{photo_id}/thumbnail", auth=None)
def cover_thumbnail(request: HttpRequest, token: str, photo_id: int) -> FileResponse:
    """A plant's cover photo, small."""
    link = _open_link(token)
    photo = selectors.cover_photo(link, photo_id)
    if photo is None:
        raise ApiError(404, "photo_not_found", "This photo doesn't exist.")
    response = FileResponse(photo.thumbnail.open("rb"), content_type="image/webp")
    response["Cache-Control"] = PHOTO_CACHE_CONTROL
    return response
