import io
import json
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.accounts.tests.factories import HouseholdFactory, MembershipFactory
from sunfleck.care import schedules
from sunfleck.care.models import CareEvent, CareSchedule, ScheduleMode
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.core import limits
from sunfleck.places.models import Location, Site
from sunfleck.plants import services as plant_services
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import image_bytes
from sunfleck.sitters import services
from sunfleck.sitters.models import SitterLink
from sunfleck.taxonomy.models import CareArchetype

pytestmark = pytest.mark.django_db

NOW = datetime(2026, 4, 15, 8, tzinfo=UTC)


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


@dataclass
class Away:
    household: Household
    token: str
    monty: Plant
    water: CareSchedule
    rotate: CareSchedule


def schedule(plant: Plant, key: str, days: int | None = None) -> CareSchedule:
    mode = ScheduleMode.FIXED if days else ScheduleMode.PREDICTED
    return schedules.create_schedule(plant, schedules.ScheduleData(builtin(key).pk, mode, days))


def done(plant: Plant, key: str, days_ago: int, **fields: Any) -> CareEvent:
    return CareEventFactory.create(
        plant=plant,
        care_type=builtin(key),
        performed_at=NOW - timedelta(days=days_ago),
        **fields,
    )


def away(name: str = "Home", sitter: str = "Ana") -> Away:
    """A household going away: Monty needs water today, the fern turning tomorrow, the cactus
    nothing until next week."""
    household = HouseholdFactory.create(name=name)
    admin = MembershipFactory.create(household=household, role=Role.ADMIN)
    site = Site.objects.create(
        household=household, name=name, latitude=52, longitude=4, timezone="Europe/Amsterdam"
    )
    room = Location.objects.create(site=site, name="Living room", kind="indoor")
    monty = Plant.objects.create(
        household=household,
        nickname="Monty",
        location=room,
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
        container_diameter_cm=15,
        sitter_note="Water from the bottom",
        notes="Private notes",
    )
    photo = plant_services.add_photo(monty, io.BytesIO(image_bytes()), 1000)
    Plant.objects.filter(pk=monty.pk).update(cover_photo=photo)
    fern = Plant.objects.create(household=household, nickname="Fern", location=room)
    cactus = Plant.objects.create(household=household, nickname="Cactus", location=room)
    water = schedule(monty, "water")
    rotate = schedule(fern, "rotate", 3)
    schedule(cactus, "mist", 10)
    done(monty, "water", 8)
    done(fern, "rotate", 2)
    done(cactus, "mist", 0)
    _, token = services.create_link(
        household, admin.user, sitter, date(2026, 4, 15), date(2026, 4, 20)
    )
    return Away(household, token, Plant.objects.get(pk=monty.pk), water, rotate)


def post(client: Client, url: str, data: dict[str, Any]) -> Any:
    return client.post(url, json.dumps(data), content_type="application/json")


def test_a_sitter_sees_todays_and_tomorrows_care_and_nothing_else() -> None:
    trip = away()

    page = Client().get(f"/api/v1/sit/{trip.token}")

    assert page.status_code == 200
    body = page.json()
    assert {key: body[key] for key in ("sitter_name", "household_name", "today")} == {
        "sitter_name": "Ana",
        "household_name": "Home",
        "today": "2026-04-15",
    }
    tasks = [(t["plant"]["nickname"], t["care_type"]["key"], t["day"]) for t in body["tasks"]]
    assert tasks == [("Monty", "water", "today"), ("Fern", "rotate", "tomorrow")]
    water = body["tasks"][0]
    assert water["plant"] == {
        "id": trip.monty.pk,
        "nickname": "Monty",
        "location": "Living room",
        "cover_thumbnail_url": water["plant"]["cover_thumbnail_url"],
        "sitter_note": "Water from the bottom",
    }
    assert water["plant"]["cover_thumbnail_url"].startswith(f"/api/v1/sit/{trip.token}/photos/")
    assert water["water_ml"] > 0
    assert water["last_done_on"] == "2026-04-07"
    # Nothing of the household's members, other notes or settings.
    assert "Private notes" not in page.content.decode()


def test_care_logged_by_a_sitter_is_in_their_name_and_can_be_taken_back_for_10_minutes() -> None:
    trip = away()
    client = Client()

    logged = post(
        client,
        f"/api/v1/sit/{trip.token}/care",
        {"schedule_id": trip.water.pk, "feedback": "just_right"},
    )

    assert logged.status_code == 201
    event = CareEvent.objects.get(pk=logged.json()["event_id"])
    assert (event.sitter_name, event.performed_by, event.feedback) == ("Ana", None, "just_right")
    assert logged.json()["undo_until"] == "2026-04-15T08:10:00Z"
    # Done for today: off the list.
    tasks = client.get(f"/api/v1/sit/{trip.token}").json()["tasks"]
    assert [t["plant"]["nickname"] for t in tasks] == ["Fern"]

    with time_machine.travel(NOW + timedelta(minutes=11), tick=False):
        too_late = client.delete(f"/api/v1/sit/{trip.token}/care/{event.pk}")
    in_time = client.delete(f"/api/v1/sit/{trip.token}/care/{event.pk}")

    assert too_late.status_code == 404
    assert in_time.status_code == 204
    assert not CareEvent.objects.filter(pk=event.pk).exists()


def test_a_sitter_can_skip_care() -> None:
    trip = away()

    logged = post(
        Client(),
        f"/api/v1/sit/{trip.token}/care",
        {"schedule_id": trip.water.pk, "skipped": True, "feedback": "still_wet"},
    )

    event = CareEvent.objects.get(pk=logged.json()["event_id"])
    assert (event.skipped, event.feedback) == (True, "still_wet")


def test_a_sitter_cant_take_back_care_they_didnt_log() -> None:
    trip = away()
    by_member = done(trip.monty, "water", 0)
    by_another_sitter = done(trip.monty, "water", 0, sitter_name="Ben")

    for event in (by_member, by_another_sitter):
        response = Client().delete(f"/api/v1/sit/{trip.token}/care/{event.pk}")
        assert response.status_code == 404
        assert CareEvent.objects.filter(pk=event.pk).exists()


def test_a_link_without_a_name_cant_take_back_a_removed_members_care() -> None:
    # A link made before names were required, and care by a member who has since left.
    trip = away()
    SitterLink.objects.update(sitter_name="")
    by_removed_member = done(trip.monty, "water", 0, performed_by=None)

    response = Client().delete(f"/api/v1/sit/{trip.token}/care/{by_removed_member.pk}")

    assert response.status_code == 404
    assert CareEvent.objects.filter(pk=by_removed_member.pk).exists()


@pytest.mark.parametrize(
    ("when", "status", "code"),
    [
        (datetime(2026, 4, 14, 21, 59, tzinfo=UTC), 403, "sitter_link_not_open_yet"),
        (datetime(2026, 4, 20, 21, 59, tzinfo=UTC), 200, None),  # 23:59 in Amsterdam
        (datetime(2026, 4, 20, 22, 0, tzinfo=UTC), 410, "sitter_link_ended"),
    ],
)
def test_a_link_works_from_its_first_day_to_its_last(
    when: datetime, status: int, code: str | None
) -> None:
    trip = away()

    with time_machine.travel(when, tick=False):
        response = Client().get(f"/api/v1/sit/{trip.token}")

    assert response.status_code == status
    if code:
        assert response.json()["error"]["code"] == code


def test_an_ended_or_unknown_link_opens_nothing() -> None:
    trip = away()
    services.end_link(trip.household.sitter_links.get())

    assert Client().get(f"/api/v1/sit/{trip.token}").status_code == 404
    assert Client().get("/api/v1/sit/not-a-token").status_code == 404
    assert (
        post(Client(), f"/api/v1/sit/{trip.token}/care", {"schedule_id": trip.water.pk}).status_code
        == 404
    )


def test_a_sitter_sees_only_cover_photos() -> None:
    trip = away()
    cover = trip.monty.cover_photo
    assert cover is not None
    other = plant_services.add_photo(trip.monty, io.BytesIO(image_bytes(color="red")), 1000)
    client = Client()

    shown = client.get(f"/api/v1/sit/{trip.token}/photos/{cover.pk}/thumbnail")
    hidden = client.get(f"/api/v1/sit/{trip.token}/photos/{other.pk}/thumbnail")

    assert shown.status_code == 200
    assert shown["Content-Type"] == "image/webp"
    assert hidden.status_code == 404


def test_a_sitters_link_reaches_nothing_of_another_household() -> None:
    ours, theirs = away("Ours"), away("Theirs")
    their_event = done(theirs.monty, "water", 0, sitter_name="Ana")
    their_cover = theirs.monty.cover_photo
    assert their_cover is not None
    client = Client()
    before = CareEvent.objects.filter(plant__household=theirs.household).count()

    responses = [
        post(client, f"/api/v1/sit/{ours.token}/care", {"schedule_id": theirs.water.pk}),
        client.delete(f"/api/v1/sit/{ours.token}/care/{their_event.pk}"),
        client.get(f"/api/v1/sit/{ours.token}/photos/{their_cover.pk}/thumbnail"),
    ]

    assert [response.status_code for response in responses] == [404, 404, 404]
    assert CareEvent.objects.filter(pk=their_event.pk).exists()
    assert CareEvent.objects.filter(plant__household=theirs.household).count() == before
    names = [
        t["plant"]["nickname"] for t in client.get(f"/api/v1/sit/{ours.token}").json()["tasks"]
    ]
    assert names == ["Monty", "Fern"]


def test_a_sitter_gets_no_session_and_no_other_endpoint() -> None:
    trip = away()
    client = Client()

    client.get(f"/api/v1/sit/{trip.token}")
    post(client, f"/api/v1/sit/{trip.token}/care", {"schedule_id": trip.rotate.pk})

    assert "sessionid" not in client.cookies
    assert client.get("/api/v1/plants").status_code == 401
    assert client.get(f"/api/v1/plants/{trip.monty.pk}").status_code == 401


def test_a_link_is_limited_per_minute(monkeypatch: pytest.MonkeyPatch) -> None:
    trip = away()
    monkeypatch.setattr(limits, "SITTER_PER_MINUTE", 2)
    client = Client()

    statuses = [client.get(f"/api/v1/sit/{trip.token}").status_code for _ in range(3)]

    assert statuses == [200, 200, 429]
