import csv
import io
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

import pytest
from django.test import Client

from sunfleck.accounts.models import Household, Membership, Role, UnitSystem
from sunfleck.accounts.tests.factories import UserFactory
from sunfleck.care import services
from sunfleck.care.care_log import care_log_rows, safe
from sunfleck.care.services import FertilizerData
from sunfleck.care.tests.factories import CareEventFactory, builtin
from sunfleck.places.tests.factories import LocationFactory
from sunfleck.plants.tests.factories import PlantFactory

pytestmark = pytest.mark.django_db

HEADINGS = [
    "Date",
    "Time",
    "Plant",
    "Care",
    "Skipped",
    "Estimated",
    "Water (ml)",
    "Fertilizer",
    "Strength",
    "Soil",
    "Who",
    "Notes",
]


def _read(lines: Any) -> list[list[str]]:
    text = "".join(lines)
    assert text.startswith("﻿")
    return list(csv.reader(io.StringIO(text.removeprefix("﻿"))))


@pytest.mark.parametrize(
    ("value", "written"),
    [
        ('=HYPERLINK("http://x")', '\'=HYPERLINK("http://x")'),
        ("+1", "'+1"),
        ("-2", "'-2"),
        ("@SUM(A1)", "'@SUM(A1)"),
        ("\tTab", "'\tTab"),
        ("Monty", "Monty"),
        ("", ""),
    ],
)
def test_a_cell_never_runs_as_a_formula(value: str, written: str) -> None:
    assert safe(value) == written


def test_every_care_oldest_first_where_the_plant_grows(household: Household) -> None:
    ada = UserFactory.create(display_name="Ada")
    monty = PlantFactory.create(
        household=household, nickname="Monty", location=LocationFactory.create()
    )  # in Amsterdam
    feed = services.create_fertilizer(household, FertilizerData("Tomato feed"))
    CareEventFactory.create(
        plant=monty,
        performed_at=datetime(2026, 4, 2, 22, 30, tzinfo=UTC),  # 00:30 on the 3rd there
        performed_by=ada,
        feedback="too_dry",
        amount_ml=400,
        notes="=1+1",
    )
    CareEventFactory.create(
        plant=monty,
        care_type=builtin("fertilize"),
        performed_at=datetime(2026, 4, 9, 8, tzinfo=UTC),
        fertilizer=feed,
        strength="half",
        sitter_name="Ana",
    )
    CareEventFactory.create(
        plant=monty, performed_at=datetime(2026, 3, 1, 8, tzinfo=UTC), estimated=True
    )
    CareEventFactory.create(
        plant=monty, performed_at=datetime(2026, 4, 12, 8, tzinfo=UTC), skipped=True
    )
    CareEventFactory.create(plant=PlantFactory.create(nickname="Elsewhere"))

    rows = _read(care_log_rows(household, UserFactory.create()))

    assert rows == [
        HEADINGS,
        ["2026-03-01", "09:00", "Monty", "Water", "", "yes", "", "", "", "", "", ""],
        ["2026-04-03", "00:30", "Monty", "Water", "", "", "400", "", "", "Too dry", "Ada", "'=1+1"],
        [
            "2026-04-09",
            "10:00",
            "Monty",
            "Fertilize",
            "",
            "",
            "",
            "Tomato feed",
            "Half strength",
            "",
            "Ana (plant sitter)",
            "",
        ],
        ["2026-04-12", "10:00", "Monty", "Water", "yes", "", "", "", "", "", "", ""],
    ]


def test_water_is_in_the_persons_units(household: Household) -> None:
    plant = PlantFactory.create(household=household, nickname="Monty")
    CareEventFactory.create(plant=plant, amount_ml=500)

    rows = _read(care_log_rows(household, UserFactory.create(unit_system=UnitSystem.IMPERIAL)))

    assert rows[0][6] == "Water (fl oz)"
    assert rows[1][6] == "16.9"


def test_any_member_downloads_it_in_a_few_queries(
    household: Household,
    member_of: Callable[[Role], Membership],
    django_assert_max_num_queries: Any,
) -> None:
    for number in range(30):
        plant = PlantFactory.create(household=household, nickname=f"Plant {number}")
        CareEventFactory.create(plant=plant)
    client = Client()
    client.force_login(member_of(Role.VIEWER).user)

    # 8 for the log, 7 for counting the download in the shared cache (by default a database table),
    # and 1 for the time zone of a plant without a place: its household's, or as this household
    # has none, the default (remembered for a minute afterwards).
    with django_assert_max_num_queries(16):
        response = client.get("/api/v1/household/care-log.csv")
        body = b"".join(response.streaming_content).decode()  # type: ignore[attr-defined]  # a streaming response

    assert response.status_code == 200
    assert response["Content-Type"] == "text/csv; charset=utf-8"
    assert response["Content-Disposition"].startswith('attachment; filename="sunfleck-care-log-')
    assert len(_read([body])) == 31


def test_signed_out_visitors_get_nothing() -> None:
    assert Client().get("/api/v1/household/care-log.csv").status_code == 401
