"""Trying what a finding suggests, or putting it aside: the soil answers before and since, the
follow-up once it's no longer true, and a repotting counted as trying it."""

from collections.abc import Callable, Iterator
from datetime import timedelta
from typing import Any

import pytest
import time_machine
from django.db.models import Q
from django.test import Client

from sunfleck.accounts.models import Household, Role
from sunfleck.care import tried
from sunfleck.care.findings import Finding, plant_findings, worth_a_look
from sunfleck.care.models import Feedback, FindingResponse, FindingResponseKind
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.care.tests.test_findings import NOW, TODAY, kept, predicted, watered
from sunfleck.care.tried import Answers, Tried
from sunfleck.core import limits
from sunfleck.places.models import Location
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.models import Plant
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.models import CareArchetype

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(NOW, tick=False):
        yield


@pytest.fixture
def monty(household: Household) -> Plant:
    room: Location = LocationFactory.create(site__household=household, name="Hall")
    plant = PlantFactory.create(
        household=household,
        location=room,
        nickname="Monty",
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
    )
    Plant.objects.filter(pk=plant.pk).update(created_at=NOW - timedelta(days=180))
    plant.refresh_from_db()
    return plant


def respond(plant: Plant, code: str, kind: str, days_ago: int, note: str = "") -> None:
    FindingResponse.objects.create(
        plant=plant, code=code, kind=kind, on=TODAY - timedelta(days=days_ago), note=note
    )


def finding(plant: Plant, code: str) -> Finding | None:
    return next((f for f in plant_findings(plant).findings if f.code == code), None)


def test_tried_shows_the_soil_answers_before_and_since(monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 30, 25, feedback=Feedback.TOO_DRY)
    watered(monty, 14, 7, 2, feedback=Feedback.TOO_DRY)
    respond(monty, "drying_out", FindingResponseKind.TRIED, 10, note="Bigger saucer")

    found = finding(monty, "drying_out")

    assert found is not None
    assert found.still_true
    assert found.tried == Tried(
        on=TODAY - timedelta(days=10),
        note="Bigger saucer",
        before=Answers(too_dry=3),
        since=Answers(too_dry=2),
    )


def test_tried_and_no_longer_true_is_shown_so_its_seen(monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 30, 25, 20, feedback=Feedback.TOO_DRY)
    watered(monty, 14, 7, feedback=Feedback.JUST_RIGHT)
    respond(monty, "drying_out", FindingResponseKind.TRIED, 18)

    found = finding(monty, "drying_out")

    assert found is not None
    assert not found.still_true
    assert found.details == {}
    assert found.tried is not None
    assert found.tried.before == Answers(too_dry=3)
    assert found.tried.since == Answers(just_right=2)


def test_tried_is_followed_up_for_sixty_days(monty: Plant) -> None:
    kept(monty, "fertilize", 14)
    respond(monty, "not_fed", FindingResponseKind.TRIED, 60)

    found = finding(monty, "not_fed")

    assert found is not None
    assert found.tried is None


def test_a_finding_not_about_watering_has_no_soil_answers_to_compare(monty: Plant) -> None:
    kept(monty, "water", 7)
    kept(monty, "fertilize", 14)
    respond(monty, "not_fed", FindingResponseKind.TRIED, 3)

    found = finding(monty, "not_fed")

    assert found is not None
    assert found.tried == Tried(on=TODAY - timedelta(days=3))


def test_put_aside_for_thirty_days(monty: Plant) -> None:
    kept(monty, "fertilize", 14)
    respond(monty, "not_fed", FindingResponseKind.PUT_ASIDE, 29)
    assert finding(monty, "not_fed") is None

    with time_machine.travel(NOW + timedelta(days=1), tick=False):
        assert finding(monty, "not_fed") is not None


def test_the_latest_response_counts(monty: Plant) -> None:
    kept(monty, "fertilize", 14)
    respond(monty, "not_fed", FindingResponseKind.PUT_ASIDE, 5)
    respond(monty, "not_fed", FindingResponseKind.TRIED, 2)

    found = finding(monty, "not_fed")

    assert found is not None
    assert found.tried is not None


def test_repotting_counts_as_trying_what_a_pot_would_fix(monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 30, 25, feedback=Feedback.TOO_DRY)
    CareEventFactory.create(
        plant=monty, care_type=builtin("repot"), performed_at=NOW - timedelta(days=12)
    )
    watered(monty, 7, 2, feedback=Feedback.TOO_DRY)

    found = finding(monty, "drying_out")

    assert found is not None
    assert found.tried == Tried(
        on=TODAY - timedelta(days=12),
        repotted=True,
        before=Answers(too_dry=2),
        since=Answers(too_dry=2),
    )


def test_an_answer_after_repotting_counts_rather_than_the_repotting(monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 30, 25, 7, feedback=Feedback.TOO_DRY)
    CareEventFactory.create(
        plant=monty, care_type=builtin("repot"), performed_at=NOW - timedelta(days=12)
    )
    respond(monty, "drying_out", FindingResponseKind.PUT_ASIDE, 5)

    assert finding(monty, "drying_out") is None


def test_repotting_doesnt_count_for_soil_that_stays_wet(monty: Plant) -> None:
    predicted(monty)
    watered(monty, 40, 32, 24, 16, 8, feedback=Feedback.STILL_WET)
    CareEventFactory.create(
        plant=monty, care_type=builtin("repot"), performed_at=NOW - timedelta(days=12)
    )

    found = finding(monty, "at_limit")

    assert found is not None
    assert found.tried is None


def test_a_repotting_that_worked_is_shown_as_no_longer_true(monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 40, 35, 30, feedback=Feedback.TOO_DRY)
    CareEventFactory.create(
        plant=monty, care_type=builtin("repot"), performed_at=NOW - timedelta(days=25)
    )
    watered(monty, 20, 10, 3, feedback=Feedback.JUST_RIGHT)

    found = finding(monty, "drying_out")

    assert found is not None
    assert not found.still_true
    assert found.tried == Tried(
        on=TODAY - timedelta(days=25),
        repotted=True,
        before=Answers(too_dry=3),
        since=Answers(just_right=3),
    )


def test_a_repotting_for_soil_that_wasnt_drying_out_says_nothing(monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 40, 35, feedback=Feedback.TOO_DRY)
    watered(monty, 30, feedback=Feedback.JUST_RIGHT)
    CareEventFactory.create(
        plant=monty, care_type=builtin("repot"), performed_at=NOW - timedelta(days=25)
    )
    watered(monty, 20, 10, 3, feedback=Feedback.JUST_RIGHT)

    assert plant_findings(monty).findings == []


def test_a_finding_that_cant_be_checked_any_more_isnt_shown_as_gone(monty: Plant) -> None:
    feeding = kept(monty, "fertilize", 14)
    respond(monty, "not_fed", FindingResponseKind.TRIED, 5)
    feeding.delete()

    assert plant_findings(monty).findings == []


def test_an_answer_from_earlier_that_day_counts_as_before(monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 30, 25, feedback=Feedback.TOO_DRY)
    CareEventFactory.create(
        plant=monty,
        care_type=builtin("water"),
        performed_at=NOW - timedelta(hours=3),
        feedback=Feedback.TOO_DRY,
    )
    respond(monty, "drying_out", FindingResponseKind.TRIED, 0)  # made now, at 10:00

    found = finding(monty, "drying_out")

    assert found is not None
    assert found.tried is not None
    assert (found.tried.before, found.tried.since) == (Answers(too_dry=3), Answers())


def test_worth_a_look_leaves_out_what_was_put_aside(household: Household, monty: Plant) -> None:
    kept(monty, "fertilize", 14)
    assert [item.codes for item in worth_a_look(household)] == [["not_fed"]]

    respond(monty, "not_fed", FindingResponseKind.PUT_ASIDE, 0)

    assert worth_a_look(household) == []


def url(plant: Plant) -> str:
    return f"/api/v1/plants/{plant.pk}/findings/respond"


def test_a_gardener_notes_what_they_tried(client_as: ClientAs, monty: Plant) -> None:
    kept(monty, "fertilize", 14)

    response = client_as(Role.GARDENER).post(
        url(monty),
        {"code": "not_fed", "kind": "tried", "note": "Fed at half strength"},
        content_type="application/json",
    )

    assert response.status_code == 200
    [found] = response.json()["findings"]
    assert found["tried"] == {
        "on": "2026-04-15",
        "note": "Fed at half strength",
        "repotted": False,
        "before": None,
        "since": None,
    }
    assert found["still_true"] is True


def test_putting_aside_answers_without_it(client_as: ClientAs, monty: Plant) -> None:
    kept(monty, "fertilize", 14)

    response = client_as(Role.GARDENER).post(
        url(monty), {"code": "not_fed", "kind": "put_aside"}, content_type="application/json"
    )

    assert response.json()["findings"] == []


def test_bringing_back_what_was_put_aside(client_as: ClientAs, monty: Plant) -> None:
    kept(monty, "water", 7)
    watered(monty, 14, 7, 2, feedback=Feedback.TOO_DRY)
    respond(monty, "drying_out", FindingResponseKind.TRIED, 3, note="Bigger saucer")
    respond(monty, "drying_out", FindingResponseKind.PUT_ASIDE, 0)
    back = f"/api/v1/plants/{monty.pk}/findings/bring-back"
    gardener = client_as(Role.GARDENER)

    # The second time there's nothing to undo: what was tried before stays.
    for _ in range(2):
        response = gardener.post(back, {"code": "drying_out"}, content_type="application/json")
        found = {item["code"]: item for item in response.json()["findings"]}
        assert found["drying_out"]["tried"]["note"] == "Bigger saucer"


def test_viewers_cant_bring_back(client_as: ClientAs, monty: Plant) -> None:
    respond(monty, "drying_out", FindingResponseKind.PUT_ASIDE, 0)

    response = client_as(Role.VIEWER).post(
        f"/api/v1/plants/{monty.pk}/findings/bring-back",
        {"code": "drying_out"},
        content_type="application/json",
    )

    assert response.status_code == 403
    assert FindingResponse.objects.count() == 1


def test_only_findings_that_can_be_tried(client_as: ClientAs, monty: Plant) -> None:
    response = client_as(Role.GARDENER).post(
        url(monty), {"code": "routine", "kind": "tried"}, content_type="application/json"
    )

    assert response.status_code == 422


def test_viewers_cant_respond(client_as: ClientAs, monty: Plant) -> None:
    response = client_as(Role.VIEWER).post(
        url(monty), {"code": "not_fed", "kind": "tried"}, content_type="application/json"
    )

    assert response.status_code == 403
    assert not FindingResponse.objects.exists()


def test_not_for_another_households_plant(client_as: ClientAs) -> None:
    response = client_as(Role.ADMIN).post(
        url(PlantFactory.create()),
        {"code": "not_fed", "kind": "tried"},
        content_type="application/json",
    )

    assert response.status_code == 404


def test_only_the_latest_response_for_each_finding_is_read(
    monty: Plant, django_assert_num_queries: Any
) -> None:
    for days_ago in range(40, 0, -1):
        respond(monty, "not_fed", FindingResponseKind.PUT_ASIDE, days_ago, note="x" * 200)
    respond(monty, "low_light", FindingResponseKind.TRIED, 3)

    latest = list(tried._latest(Q(plant=monty)))

    assert sorted((r.code, r.on) for r in latest) == [
        ("low_light", TODAY - timedelta(days=3)),
        ("not_fed", TODAY - timedelta(days=1)),
    ]
    with django_assert_num_queries(1):
        assert tried.put_aside([monty.pk], {monty.pk: TODAY}) == {(monty.pk, "not_fed")}


def test_responding_is_limited_per_member(
    client_as: ClientAs, monty: Plant, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(limits, "FINDING_RESPONSES_PER_MINUTE", 2)
    client = client_as(Role.GARDENER)

    statuses = [
        client.post(
            url(monty), {"code": "not_fed", "kind": "tried"}, content_type="application/json"
        ).status_code
        for _ in range(3)
    ]

    assert statuses == [200, 200, 429]
    assert FindingResponse.objects.count() == 2
