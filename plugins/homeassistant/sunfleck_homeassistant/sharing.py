"""Sharing whether each plant needs water with Home Assistant, as a binary sensor per plant
(`binary_sensor.sunfleck_plant_<id>_needs_water`), with POST /api/states/<entity_id>.

Home Assistant doesn't keep states set this way across its restarts. So each state is sent
again every hour, even unchanged; in between, only what changed is sent. What was sent is
remembered in the worker's memory: after the worker restarts, everything is sent again.
"""

import threading
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sunfleck.plugins import CareStatus

from sunfleck_homeassistant import client

RESEND_EVERY = timedelta(hours=1)
WATER = "water"


def entity_id(plant_id: int) -> str:
    """The plant's entity, by its id so that it stays the same when the plant is renamed."""
    return f"binary_sensor.sunfleck_plant_{plant_id}_needs_water"


@dataclass(frozen=True)
class Sent:
    base_url: str
    state: dict[str, Any]
    at: datetime


# What was last sent for each household's plants: {(household id, plant id): Sent}.
_sent: dict[tuple[int, int], Sent] = {}
_lock = threading.Lock()


def state_of(status: CareStatus) -> dict[str, Any]:
    """The entity's state and attributes, as Home Assistant takes them."""
    return {
        "state": "on" if status.needs_it else "off",
        "attributes": {
            "friendly_name": f"{status.plant_name} needs water",
            "icon": "mdi:watering-can",
            "plant": status.plant_name,
            "due_on": status.due_on.isoformat() if status.due_on else None,
            "url": status.url,
            "attribution": "Sunfleck",
        },
    }


def share(
    base_url: str,
    token: str,
    household_id: int,
    statuses: Sequence[CareStatus],
    now: datetime | None = None,
) -> int:
    """Send Home Assistant the states that changed, or weren't sent in the last hour; mark
    the plants no longer in `statuses` as unavailable, once. How many states were sent.

    Raises:
        client.HomeAssistantError: If Home Assistant can't be reached or refuses. What wasn't
            sent is sent next time.
    """
    now = now or datetime.now(UTC)
    current = {status.plant_id: status for status in statuses if status.care == WATER}
    sent = 0
    with _lock:
        for plant_id, status in current.items():
            key = (household_id, plant_id)
            state = state_of(status)
            last = _sent.get(key)
            unchanged = last is not None and (last.base_url, last.state) == (base_url, state)
            if unchanged and last is not None and now - last.at < RESEND_EVERY:
                continue
            client.set_state(base_url, token, entity_id(plant_id), state)
            _sent[key] = Sent(base_url, state, now)
            sent += 1
        gone = [key for key in _sent if key[0] == household_id and key[1] not in current]
        for key in gone:
            last = _sent[key]
            # A server the Admin has since moved away from is left as it is: the token is only
            # ever sent to the server it was saved with.
            if last.base_url == base_url:
                unavailable = {"state": "unavailable", "attributes": last.state["attributes"]}
                client.set_state(base_url, token, entity_id(key[1]), unavailable)
                sent += 1
            del _sent[key]
    return sent


def forget() -> None:
    """Forget what was sent (for tests): everything is sent again."""
    with _lock:
        _sent.clear()
