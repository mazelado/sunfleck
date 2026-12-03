"""Sharing whether each plant needs water with Home Assistant, as a binary sensor."""

import json
import urllib.error
import urllib.request
from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta
from io import BytesIO
from typing import Any

import pytest
from sunfleck.accounts.models import Household
from sunfleck.plugins import CareStatus
from sunfleck.plugins import services as plugin_services
from sunfleck.plugins.registry import registry

from sunfleck_homeassistant import Settings, client, sharing

BASE = "http://homeassistant.local:8123"
TOKEN = "eyJ-test-token"
NOW = datetime(2026, 4, 15, 10, tzinfo=UTC)
HOME = 1


class FakeServer:
    """Stands in for Home Assistant's POST /api/states/<entity_id>: remembers what was set."""

    def __init__(self) -> None:
        self.sent: list[tuple[str, str, dict[str, Any]]] = []
        self.answer: client.Response | Exception = client.Response(200, b"{}")

    def __call__(self, url: str, token: str, body: dict[str, Any]) -> client.Response:
        if isinstance(self.answer, Exception):
            raise self.answer
        self.sent.append((url, token, body))
        return self.answer

    @property
    def states(self) -> dict[str, str]:
        """The latest state set for each entity."""
        return {url.rsplit("/", 1)[-1]: body["state"] for url, _, body in self.sent}


@pytest.fixture
def server(monkeypatch: pytest.MonkeyPatch) -> Iterator[FakeServer]:
    fake = FakeServer()
    monkeypatch.setattr(client, "post", fake)
    sharing.forget()
    yield fake
    sharing.forget()


def status(plant_id: int = 7, needs_it: bool = True, **fields: Any) -> CareStatus:
    values: dict[str, Any] = {
        "plant_name": "Monty",
        "care": "water",
        "due_on": date(2026, 4, 15),
        "url": "/plants/7",
        **fields,
    }
    return CareStatus(plant_id=plant_id, needs_it=needs_it, **values)


def share(*statuses: CareStatus, household_id: int = HOME, at: datetime = NOW) -> int:
    return sharing.share(BASE, TOKEN, household_id, list(statuses), now=at)


def test_each_plant_is_a_binary_sensor_named_after_it(server: FakeServer) -> None:
    assert share(status()) == 1

    [(url, token, body)] = server.sent
    assert url == f"{BASE}/api/states/binary_sensor.sunfleck_plant_7_needs_water"
    assert token == TOKEN
    assert body == {
        "state": "on",
        "attributes": {
            "friendly_name": "Monty needs water",
            "icon": "mdi:watering-can",
            "plant": "Monty",
            "due_on": "2026-04-15",
            "url": "/plants/7",
            "attribution": "Sunfleck",
        },
    }


def test_a_plant_that_doesnt_need_water_is_off(server: FakeServer) -> None:
    share(status(needs_it=False, due_on=None))

    [(_, _, body)] = server.sent
    assert (body["state"], body["attributes"]["due_on"]) == ("off", None)


def test_only_what_changed_is_sent(server: FakeServer) -> None:
    share(status(7), status(8, needs_it=False))

    sent = share(status(7), status(8, needs_it=True), at=NOW + timedelta(minutes=5))

    assert sent == 1
    assert server.states == {
        "binary_sensor.sunfleck_plant_7_needs_water": "on",
        "binary_sensor.sunfleck_plant_8_needs_water": "on",
    }
    assert len(server.sent) == 3


def test_everything_is_sent_again_every_hour(server: FakeServer) -> None:
    # Home Assistant forgets states set this way when it restarts.
    share(status())

    assert share(status(), at=NOW + timedelta(minutes=59)) == 0
    assert share(status(), at=NOW + timedelta(hours=1)) == 1


def test_a_renamed_plant_keeps_its_entity(server: FakeServer) -> None:
    share(status())
    share(status(plant_name="Monstera"), at=NOW + timedelta(minutes=5))

    assert [url for url, _, _ in server.sent] == [
        f"{BASE}/api/states/binary_sensor.sunfleck_plant_7_needs_water"
    ] * 2
    assert server.sent[-1][2]["attributes"]["friendly_name"] == "Monstera needs water"


def test_a_plant_no_longer_shared_becomes_unavailable_once(server: FakeServer) -> None:
    share(status(7), status(8))

    share(status(8), at=NOW + timedelta(minutes=5))
    share(status(8), at=NOW + timedelta(minutes=10))

    assert server.states["binary_sensor.sunfleck_plant_7_needs_water"] == "unavailable"
    assert len(server.sent) == 3


def test_another_households_plants_are_left_alone(server: FakeServer) -> None:
    # Two households using the same Home Assistant.
    share(status(7), household_id=1)

    share(status(8), household_id=2)

    assert server.states == {
        "binary_sensor.sunfleck_plant_7_needs_water": "on",
        "binary_sensor.sunfleck_plant_8_needs_water": "on",
    }


def test_a_new_server_address_gets_everything(server: FakeServer) -> None:
    share(status())

    sharing.share(f"{BASE}0", TOKEN, HOME, [status()], now=NOW + timedelta(minutes=5))

    assert len(server.sent) == 2


def test_the_token_never_goes_to_a_server_the_admin_moved_away_from(server: FakeServer) -> None:
    share(status(7), status(8))

    # A new Home Assistant, with its own token; Fern (8) left the list meanwhile.
    sharing.share(f"{BASE}0", "new-token", HOME, [status(7)], now=NOW + timedelta(minutes=5))
    # Fern isn't remembered any more, so nothing more is sent anywhere.
    sharing.share(f"{BASE}0", "new-token", HOME, [status(7)], now=NOW + timedelta(minutes=10))

    after_move = server.sent[2:]
    assert [(url, token) for url, token, _ in after_move] == [
        (f"{BASE}0/api/states/binary_sensor.sunfleck_plant_7_needs_water", "new-token")
    ]


def test_what_wasnt_sent_is_sent_next_time(server: FakeServer) -> None:
    server.answer = client.Response(401, b"no")
    with pytest.raises(client.HomeAssistantError) as error:
        share(status())
    assert error.value.problem == "invalid_api_key"

    server.answer = client.Response(201, b"{}")
    assert share(status(), at=NOW + timedelta(minutes=5)) == 1


def test_other_kinds_of_care_are_left_out(server: FakeServer) -> None:
    assert share(status(care="fertilize")) == 0


def test_the_body_is_sent_as_json_with_the_token(monkeypatch: pytest.MonkeyPatch) -> None:
    sent: list[urllib.request.Request] = []

    def urlopen(request: urllib.request.Request, timeout: float) -> BytesIO:
        sent.append(request)
        answer = BytesIO(b"{}")
        answer.status = 201  # type: ignore[attr-defined]  # as urllib's answers have
        return answer

    monkeypatch.setattr(urllib.request, "urlopen", urlopen)

    answer = client.post(f"{BASE}/api/states/x", TOKEN, {"state": "on"})

    assert answer == client.Response(201, b"{}")
    [request] = sent
    assert request.get_method() == "POST"
    assert json.loads(request.data) == {"state": "on"}  # type: ignore[arg-type]  # bytes, set above
    assert request.unredirected_hdrs == {"Authorization": f"Bearer {TOKEN}"}


def test_http_errors_are_answers_when_posting(monkeypatch: pytest.MonkeyPatch) -> None:
    def urlopen(request: urllib.request.Request, timeout: float) -> BytesIO:
        raise urllib.error.HTTPError(request.full_url, 400, "Bad", {}, BytesIO(b"bad"))  # type: ignore[arg-type]  # headers aren't read

    monkeypatch.setattr(urllib.request, "urlopen", urlopen)

    assert client.post(f"{BASE}/api/states/x", TOKEN, {}) == client.Response(400, b"bad")


def test_an_unreachable_server_is_unavailable(server: FakeServer) -> None:
    server.answer = urllib.error.URLError("Connection refused")

    with pytest.raises(client.HomeAssistantError) as error:
        share(status())

    assert error.value.problem == "unavailable"


# --- Through Sunfleck -------------------------------------------------------------------------


def test_sharing_is_off_unless_the_admin_turns_it_on() -> None:
    assert Settings().share_watering is False


@pytest.mark.django_db
def test_it_shares_only_when_turned_on(server: FakeServer, household: Household) -> None:
    plugin_services.update(household, "homeassistant", True, {"base_url": BASE, "token": TOKEN})

    registry.call("care_status", household, household_id=household.pk, statuses=[status()])
    assert server.sent == []

    plugin_services.update(
        household,
        "homeassistant",
        True,
        {"base_url": BASE, "token": "", "share_watering": True},
    )
    registry.call("care_status", household, household_id=household.pk, statuses=[status()])

    [(url, token, _)] = server.sent
    assert (url.rsplit("/", 1)[-1], token) == ("binary_sensor.sunfleck_plant_7_needs_water", TOKEN)
