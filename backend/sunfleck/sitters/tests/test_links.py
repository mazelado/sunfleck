import json
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Membership, Role
from sunfleck.accounts.tests.factories import MembershipFactory
from sunfleck.care.models import CareEvent
from sunfleck.care.tests.factories import CareEventFactory
from sunfleck.places.models import Site
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.sitters import services
from sunfleck.sitters.models import SitterLink

pytestmark = pytest.mark.django_db

URL = "/api/v1/household/sitter-links"


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    # Late on April 14th in UTC: already the 15th in Auckland.
    with time_machine.travel(datetime(2026, 4, 14, 20, tzinfo=UTC), tick=False):
        yield


@pytest.fixture
def admin(member_of: Callable[[Role], Membership]) -> Membership:
    membership = member_of(Role.ADMIN)
    membership.user.unit_system = "imperial"
    membership.user.save()
    return membership


def signed_in(membership: Membership) -> Client:
    client = Client()
    client.force_login(membership.user)
    return client


def make(client: Client, **body: Any) -> Any:
    data = {"sitter_name": "Ana", "starts_on": "2026-04-15", "ends_on": "2026-04-20", **body}
    return client.post(URL, json.dumps(data), content_type="application/json")


def test_an_admin_makes_a_link_whose_token_is_shown_once(
    household: Household, admin: Membership
) -> None:
    Site.objects.create(
        household=household,
        name="Bach",
        latitude=-36.8,
        longitude=174.7,
        timezone="Pacific/Auckland",
    )

    response = make(signed_in(admin), sitter_name="  Ana  ")

    assert response.status_code == 201
    body = response.json()
    token = body["url"].rsplit("/sit/", 1)[1]
    assert len(token) >= 40
    link = SitterLink.objects.get(pk=body["id"])
    # Only the token's hash is kept; the days are the household's, the units the Admin's.
    assert link.token_hash == services.hash_token(token)
    assert token not in link.token_hash
    assert (link.sitter_name, link.timezone, link.unit_system) == (
        "Ana",
        "Pacific/Auckland",
        "imperial",
    )
    # It's already the 15th in Auckland, so the link is open.
    assert body["status"] == "open"
    assert body["created_by"] == admin.user.get_short_name()
    assert "url" not in signed_in(admin).get(URL).json()["items"][0]


@pytest.mark.parametrize(
    ("starts_on", "ends_on", "code", "field"),
    [
        ("2026-04-13", "2026-04-20", "starts_in_the_past", "starts_on"),
        ("2026-04-20", "2026-04-19", "ends_before_start", "ends_on"),
        ("2026-04-15", "2026-06-14", "too_long", "ends_on"),  # 61 days
    ],
)
def test_links_must_be_for_days_ahead_and_at_most_60_of_them(
    admin: Membership, starts_on: str, ends_on: str, code: str, field: str
) -> None:
    response = make(signed_in(admin), starts_on=starts_on, ends_on=ends_on)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == code
    assert response.json()["error"]["details"] == {"field": field}
    assert not SitterLink.objects.exists()


def test_a_link_needs_the_sitters_name(admin: Membership) -> None:
    response = make(signed_in(admin), sitter_name="   ")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "name_required"
    assert response.json()["error"]["details"] == {"field": "sitter_name"}
    assert not SitterLink.objects.exists()


def test_the_sitters_name_is_kept_without_spaces_around_it(admin: Membership) -> None:
    response = make(signed_in(admin), sitter_name="  Ana ")

    assert response.json()["sitter_name"] == "Ana"


def test_a_link_can_be_open_for_60_days_from_today(admin: Membership) -> None:
    # Without a place, the server's time zone (UTC in tests), where it's still the 14th.
    response = make(signed_in(admin), starts_on="2026-04-14", ends_on="2026-06-12")

    assert response.status_code == 201


def test_links_are_listed_upcoming_open_and_ended(household: Household, admin: Membership) -> None:
    client = signed_in(admin)
    for name, starts, ends in [
        ("Ben", "2026-04-20", "2026-04-25"),
        ("Ana", "2026-04-14", "2026-04-16"),
    ]:
        make(client, sitter_name=name, starts_on=starts, ends_on=ends)

    with time_machine.travel(datetime(2026, 4, 21, 12, tzinfo=UTC), tick=False):
        listed = client.get(URL).json()
        first_page = client.get(URL, {"limit": 1}).json()

    assert [(link["sitter_name"], link["status"]) for link in listed["items"]] == [
        ("Ana", "ended"),
        ("Ben", "open"),
    ]
    assert listed["count"] == 2
    assert (len(first_page["items"]), first_page["count"]) == (1, 2)
    assert client.get(URL).json()["items"][1]["status"] == "upcoming"


def test_a_link_is_open_from_its_first_day_to_its_last_in_its_time_zone() -> None:
    link = SitterLink(
        starts_on=date(2026, 4, 15), ends_on=date(2026, 4, 16), timezone="Pacific/Auckland"
    )

    # Auckland is 12 hours ahead of UTC in April.
    assert not link.is_open(datetime(2026, 4, 14, 11, 59, tzinfo=UTC))
    assert link.is_open(datetime(2026, 4, 14, 12, tzinfo=UTC))
    assert link.is_open(datetime(2026, 4, 16, 11, 59, tzinfo=UTC))
    assert not link.is_open(datetime(2026, 4, 16, 12, tzinfo=UTC))


def test_ending_a_link_keeps_the_care_logged_through_it(
    household: Household, admin: Membership
) -> None:
    client = signed_in(admin)
    link_id = make(client).json()["id"]
    event = CareEventFactory.create(
        plant=PlantFactory.create(household=household), sitter_name="Ana"
    )

    response = client.delete(f"{URL}/{link_id}")

    assert response.status_code == 204
    assert not SitterLink.objects.exists()
    assert CareEvent.objects.get(pk=event.pk).sitter_name == "Ana"
    assert client.delete(f"{URL}/{link_id}").status_code == 404


@pytest.mark.parametrize("role", [Role.GARDENER, Role.VIEWER])
def test_only_admins_see_make_and_end_links(
    client_as: Callable[[Role], Client], admin: Membership, role: Role
) -> None:
    link_id = make(signed_in(admin)).json()["id"]
    client = client_as(role)

    assert client.get(URL).status_code == 403
    assert make(client).status_code == 403
    assert client.delete(f"{URL}/{link_id}").status_code == 403
    assert SitterLink.objects.count() == 1


def test_another_households_links_are_out_of_reach(admin: Membership) -> None:
    theirs = MembershipFactory.create(role=Role.ADMIN)
    their_link = make(signed_in(theirs)).json()["id"]
    client = signed_in(admin)

    assert client.get(URL).json() == {"items": [], "count": 0}
    assert client.delete(f"{URL}/{their_link}").status_code == 404
    assert SitterLink.objects.filter(pk=their_link).exists()
