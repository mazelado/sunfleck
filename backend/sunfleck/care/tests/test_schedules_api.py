import json
from collections.abc import Callable, Iterator
from datetime import UTC, datetime
from typing import Any

import pytest
import time_machine
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care import schedules
from sunfleck.care.models import ScheduleMode
from sunfleck.care.tests.factories import builtin
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import CareArchetype

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db


def send(client: Client, method: str, url: str, data: Any = None) -> Any:
    return client.generic(method, url, json.dumps(data or {}), content_type="application/json")


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(datetime(2026, 4, 15, 10, tzinfo=UTC), tick=False):
        yield


@pytest.fixture
def monty(household: Household) -> Plant:
    return PlantFactory.create(
        household=household,
        location=LocationFactory.create(site__household=household),
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
    )


def test_the_suggested_routine(client_as: ClientAs, monty: Plant) -> None:
    suggestion = client_as(Role.VIEWER).get(f"/api/v1/plants/{monty.pk}/routine-suggestion")

    assert suggestion.status_code == 200
    water, fertilize, rotate, pests = suggestion.json()
    assert water | {"care_type": water["care_type"]["key"]} == {
        "care_type": "water",
        "mode": "predicted",
        "fixed_interval_days": None,
        "recommended": True,
        "interval_days": 7,
        "next_due": "2026-04-22",
        "factors": [
            {"code": "season", "multiplier": 1.0, "details": {"season": "spring", "days": 7}},
            {"code": "no_light_info", "multiplier": 1.0, "details": {"indoor": True}},
            {"code": "no_pot_size", "multiplier": 1.0, "details": {}},
            {"code": "not_logged", "multiplier": 1.0, "details": {"since": "2026-04-15"}},
        ],
    }
    assert (fertilize["interval_days"], fertilize["next_due"]) == (30, "2026-05-15")
    assert (rotate["care_type"]["key"], rotate["mode"], rotate["recommended"]) == (
        "rotate",
        "fixed",
        False,
    )
    assert pests["fixed_interval_days"] == 30


def test_accepting_the_routine_then_listing_schedules(client_as: ClientAs, monty: Plant) -> None:
    gardener = client_as(Role.GARDENER)
    water, rotate = builtin("water").pk, builtin("rotate").pk

    added = send(
        gardener,
        "POST",
        f"/api/v1/plants/{monty.pk}/routine",
        {
            "items": [
                {"care_type_id": water, "mode": "predicted"},
                {"care_type_id": rotate, "mode": "fixed", "fixed_interval_days": 10},
            ]
        },
    )
    listed = client_as(Role.VIEWER).get(f"/api/v1/plants/{monty.pk}/schedules")

    assert added.status_code == 201
    assert listed.json() == added.json()
    first = listed.json()[0]
    assert first | {"id": 0, "care_type": first["care_type"]["key"]} == {
        "id": 0,
        "plant_id": monty.pk,
        "care_type": "water",
        "mode": "predicted",
        "fixed_interval_days": None,
        "origin": "suggested",
        "enabled": True,
        "started_on": "2026-04-15",
        "snoozed_until": None,
        "due_on": "2026-04-22",
        "routine_suggestion": None,
        "routine_since": None,
        "change": None,
        "interval_days": 7,
        "next_due": "2026-04-22",
        "factors": first["factors"],
    }
    assert [s["interval_days"] for s in listed.json()] == [7, 10]


def test_a_schedule_says_why_its_interval_changed_until_the_care_is_done(
    client_as: ClientAs, monty: Plant
) -> None:
    gardener = client_as(Role.GARDENER)
    water = {"care_type_id": builtin("water").pk, "mode": "predicted"}
    with time_machine.travel(datetime(2026, 2, 20, 10, tzinfo=UTC), tick=False):
        send(gardener, "POST", f"/api/v1/plants/{monty.pk}/schedules", water)
    with time_machine.travel(datetime(2026, 3, 2, 10, tzinfo=UTC), tick=False):
        spring = gardener.get(f"/api/v1/plants/{monty.pk}/schedules").json()[0]
        send(
            gardener,
            "POST",
            f"/api/v1/plants/{monty.pk}/care-events",
            {"care_type_id": water["care_type_id"]},
        )
        watered = gardener.get(f"/api/v1/plants/{monty.pk}/schedules").json()[0]

    assert spring["change"] == {
        "from_days": 12,
        "to_days": 7,
        "changed_on": "2026-03-02",
        "factor": {
            "code": "season",
            "before": {
                "code": "season",
                "multiplier": 1.0,
                "details": {"season": "winter", "days": 12},
            },
            "after": {
                "code": "season",
                "multiplier": 1.0,
                "details": {"season": "spring", "days": 7},
            },
        },
    }
    assert watered["change"] is None


def test_a_refused_schedule_names_the_field(client_as: ClientAs, monty: Plant) -> None:
    response = send(
        client_as(Role.GARDENER),
        "POST",
        f"/api/v1/plants/{monty.pk}/routine",
        {"items": [{"care_type_id": builtin("rotate").pk, "mode": "predicted"}]},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "cannot_predict"
    assert response.json()["error"]["details"] == {"field": "mode"}


def test_gardeners_add_change_and_delete_schedules(client_as: ClientAs, monty: Plant) -> None:
    gardener = client_as(Role.GARDENER)

    created = send(
        gardener,
        "POST",
        f"/api/v1/plants/{monty.pk}/schedules",
        {"care_type_id": builtin("mist").pk, "mode": "fixed", "fixed_interval_days": 3},
    )
    url = f"/api/v1/care-schedules/{created.json()['id']}"
    changed = send(gardener, "PUT", url, {"mode": "fixed", "fixed_interval_days": 5})
    paused = send(
        gardener, "PUT", url, {"mode": "fixed", "fixed_interval_days": 5, "enabled": False}
    )
    deleted = send(gardener, "DELETE", url)

    assert created.status_code == 201
    assert (created.json()["origin"], created.json()["next_due"]) == ("manual", "2026-04-18")
    assert changed.json()["next_due"] == "2026-04-20"
    assert (paused.json()["enabled"], paused.json()["next_due"]) == (False, None)
    assert deleted.status_code == 204
    assert not monty.schedules.exists()


def test_changing_a_schedule_is_checked_too(client_as: ClientAs, monty: Plant) -> None:
    schedule = schedules.create_schedule(
        monty, schedules.ScheduleData(builtin("mist").pk, ScheduleMode.FIXED, 3)
    )

    response = send(
        client_as(Role.GARDENER),
        "PUT",
        f"/api/v1/care-schedules/{schedule.pk}",
        {"mode": "predicted"},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "cannot_predict"


def test_viewers_cant_change_schedules(client_as: ClientAs, monty: Plant) -> None:
    viewer = client_as(Role.VIEWER)
    schedule = schedules.create_schedule(
        monty, schedules.ScheduleData(builtin("mist").pk, ScheduleMode.FIXED, 3)
    )
    item = {"care_type_id": builtin("water").pk, "mode": "predicted"}

    responses = [
        send(viewer, "POST", f"/api/v1/plants/{monty.pk}/routine", {"items": [item]}),
        send(viewer, "POST", f"/api/v1/plants/{monty.pk}/schedules", item),
        send(viewer, "PUT", f"/api/v1/care-schedules/{schedule.pk}", {"mode": "fixed"}),
        send(viewer, "DELETE", f"/api/v1/care-schedules/{schedule.pk}"),
    ]

    assert [response.status_code for response in responses] == [403] * 4


def test_other_households_plants_and_schedules_are_hidden(client_as: ClientAs) -> None:
    theirs = PlantFactory.create()
    schedule = schedules.create_schedule(
        theirs, schedules.ScheduleData(builtin("mist").pk, ScheduleMode.FIXED, 3)
    )
    gardener = client_as(Role.GARDENER)

    responses = [
        gardener.get(f"/api/v1/plants/{theirs.pk}/schedules"),
        gardener.get(f"/api/v1/plants/{theirs.pk}/routine-suggestion"),
        send(gardener, "PUT", f"/api/v1/care-schedules/{schedule.pk}", {"mode": "fixed"}),
        send(gardener, "DELETE", f"/api/v1/care-schedules/{schedule.pk}"),
    ]

    assert [response.status_code for response in responses] == [404] * 4
    assert [response.json()["error"]["code"] for response in responses] == [
        "plant_not_found",
        "plant_not_found",
        "schedule_not_found",
        "schedule_not_found",
    ]


def test_a_schedules_history_shows_care_next_to_what_was_predicted(
    client_as: ClientAs, monty: Plant
) -> None:
    gardener = client_as(Role.GARDENER)
    item = {"care_type_id": builtin("water").pk, "mode": "predicted"}
    schedule = send(gardener, "POST", f"/api/v1/plants/{monty.pk}/schedules", item).json()
    assert schedule["next_due"] == "2026-04-22"
    with time_machine.travel(datetime(2026, 4, 24, 9, tzinfo=UTC), tick=False):
        logged = send(
            gardener,
            "POST",
            f"/api/v1/plants/{monty.pk}/care-events",
            {"care_type_id": builtin("water").pk, "feedback": "too_dry", "amount_ml": 250},
        ).json()

        history = client_as(Role.VIEWER).get(f"/api/v1/care-schedules/{schedule['id']}/history")

    assert history.status_code == 200
    (entry,) = history.json()
    assert entry["care_event"]["id"] == logged["id"]
    assert (entry["care_event"]["feedback"], entry["care_event"]["amount_ml"]) == ("too_dry", 250)
    assert {key: value for key, value in entry.items() if key != "care_event"} == {
        "done_on": "2026-04-24",
        "predicted": True,
        "predicted_due": "2026-04-22",
        "predicted_interval_days": 7,
        "days_from_due": 2,
    }


def test_other_households_schedule_history_is_hidden(client_as: ClientAs) -> None:
    schedule = schedules.create_schedule(
        PlantFactory.create(), schedules.ScheduleData(builtin("mist").pk, ScheduleMode.FIXED, 3)
    )

    response = client_as(Role.GARDENER).get(f"/api/v1/care-schedules/{schedule.pk}/history")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "schedule_not_found"


def test_a_watering_schedules_soil_summary(client_as: ClientAs, monty: Plant) -> None:
    schedule = schedules.create_schedule(
        monty, schedules.ScheduleData(builtin("water").pk, ScheduleMode.PREDICTED)
    )
    gardener = client_as(Role.GARDENER)
    for feedback in ("too_dry", "just_right", "just_right"):
        send(
            gardener,
            "POST",
            f"/api/v1/plants/{monty.pk}/care-events",
            {"care_type_id": builtin("water").pk, "feedback": feedback},
        )

    response = client_as(Role.VIEWER).get(f"/api/v1/care-schedules/{schedule.pk}/soil-summary")

    assert response.status_code == 200
    assert response.json() == {
        "recent": {
            "since": "2026-01-16",
            "until": "2026-04-15",
            "too_dry": 1,
            "just_right": 2,
            "still_wet": 0,
        },
        "earlier": {
            "since": "2025-10-18",
            "until": "2026-01-15",
            "too_dry": 0,
            "just_right": 0,
            "still_wet": 0,
        },
    }


def test_only_watering_has_a_soil_summary(client_as: ClientAs, monty: Plant) -> None:
    mist = schedules.create_schedule(
        monty, schedules.ScheduleData(builtin("mist").pk, ScheduleMode.FIXED, 3)
    )
    theirs = schedules.create_schedule(
        PlantFactory.create(), schedules.ScheduleData(builtin("water").pk, ScheduleMode.FIXED, 3)
    )
    gardener = client_as(Role.GARDENER)

    responses = [
        gardener.get(f"/api/v1/care-schedules/{mist.pk}/soil-summary"),
        gardener.get(f"/api/v1/care-schedules/{theirs.pk}/soil-summary"),
    ]

    assert [response.status_code for response in responses] == [422, 404]
    assert [response.json()["error"]["code"] for response in responses] == [
        "not_watering",
        "schedule_not_found",
    ]


def test_a_watering_schedules_year(client_as: ClientAs, monty: Plant) -> None:
    schedule = schedules.create_schedule(
        monty, schedules.ScheduleData(builtin("water").pk, ScheduleMode.PREDICTED)
    )
    send(
        client_as(Role.GARDENER),
        "POST",
        f"/api/v1/plants/{monty.pk}/care-events",
        {"care_type_id": builtin("water").pk, "feedback": "just_right"},
    )

    response = client_as(Role.VIEWER).get(f"/api/v1/care-schedules/{schedule.pk}/year")

    assert response.status_code == 200
    months = response.json()["months"]
    assert [month["month"] for month in months][::11] == ["2025-05-01", "2026-04-01"]
    april = months[-1]
    assert april == {
        "month": "2026-04-01",
        "waterings": 1,
        "typical_days": None,
        "predicted_days": april["predicted_days"],
        "too_dry": 0,
        "just_right": 1,
        "still_wet": 0,
        "in_flower_days": 0,
    }
    assert april["predicted_days"] > 0
    usage = response.json()["usage"]
    assert len(usage["water"]) == 12
    assert usage["fertilizers"] == []


def test_only_watering_has_a_year(client_as: ClientAs, monty: Plant) -> None:
    mist = schedules.create_schedule(
        monty, schedules.ScheduleData(builtin("mist").pk, ScheduleMode.FIXED, 3)
    )
    theirs = schedules.create_schedule(
        PlantFactory.create(), schedules.ScheduleData(builtin("water").pk, ScheduleMode.FIXED, 3)
    )
    gardener = client_as(Role.GARDENER)

    responses = [
        gardener.get(f"/api/v1/care-schedules/{mist.pk}/year"),
        gardener.get(f"/api/v1/care-schedules/{theirs.pk}/year"),
    ]

    assert [response.status_code for response in responses] == [422, 404]
    assert [response.json()["error"]["code"] for response in responses] == [
        "not_watering",
        "schedule_not_found",
    ]
