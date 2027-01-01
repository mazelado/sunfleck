import io
import json
import uuid
import zipfile
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from typing import Any

import pytest
import time_machine
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import Client
from PIL import Image

from sunfleck.accounts.models import Household, Membership, Role
from sunfleck.accounts.tests.factories import HouseholdFactory, MembershipFactory, UserFactory
from sunfleck.ai.models import Conversation, Message
from sunfleck.care import schedules
from sunfleck.care import services as care_services
from sunfleck.care.models import (
    CareEvent,
    CareSchedule,
    DoseUnit,
    Feedback,
    Fertilizer,
    FertilizerForm,
    FindingResponse,
    ScheduleAdjustment,
    ScheduleMode,
    Strength,
    WarningDismissal,
)
from sunfleck.care.tests.factories import builtin
from sunfleck.core import images
from sunfleck.dataio import exporter, importer, schema
from sunfleck.garden.models import Harvest, SeedPacket, Sowing
from sunfleck.notifications import services as notification_services
from sunfleck.places.models import LightSource, Location, LocationKind, Site
from sunfleck.plants import services as plant_services
from sunfleck.plants.models import Flowering, Photo, Plant, PlantLight, Wish
from sunfleck.plants.tests.factories import image_bytes
from sunfleck.plugins import services as plugin_services
from sunfleck.sensors import kinds
from sunfleck.sensors.models import (
    CareReading,
    LocationSensor,
    LocationSensorDay,
    PlantSensor,
    SensorDay,
)
from sunfleck.sensors.tests.factories import (
    CareReadingFactory,
    LocationSensorDayFactory,
    LocationSensorFactory,
    PlantSensorFactory,
    SensorDayFactory,
)
from sunfleck.taxonomy.models import CareArchetype, Taxon

ClientAs = Callable[[Role], Client]

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def frozen_time() -> Iterator[None]:
    with time_machine.travel(datetime(2026, 5, 10, 10, tzinfo=UTC), tick=False):
        yield


@pytest.fixture
def ada(member_of: Callable[[Role], Membership]) -> Membership:
    membership = member_of(Role.ADMIN)
    membership.user.email = "ada@example.com"
    membership.user.save()
    return membership


@pytest.fixture
def filled(household: Household, ada: Membership) -> Household:
    """A household with one of everything."""
    household.name = "Fern Gully"
    household.garden = True
    household.learn_water_amounts = False
    household.save()
    site = Site.objects.create(
        household=household,
        name="Home",
        latitude=52.37,
        longitude=4.89,
        timezone="Europe/Amsterdam",
        last_frost=date(2000, 4, 9),
        first_frost=date(2000, 10, 25),
        frost_source="estimated",
        frost_years=20,
    )
    room = Location.objects.create(
        site=site, name="Living room", kind=LocationKind.INDOOR, humidity="medium"
    )
    Location.objects.create(
        site=site,
        name="Garden",
        kind=LocationKind.OUTDOOR,
        exposure="shade",
        bed_type="raised",
        bed_width_cm=120,
        bed_length_cm=240,
    )
    window = LightSource.objects.create(location=room, kind="window", name="Bay", direction="S")
    LightSource.objects.create(
        location=room,
        kind="grow_light",
        name="Shelf",
        ppfd=200,
        on_time=time(7),
        off_time=time(19),
    )
    harvest = care_services.create_care_type(
        household, care_services.CareTypeData("Bottom water", "droplet", counts_as_watering=False)
    )
    monty = Plant.objects.create(
        household=household,
        location=room,
        nickname="Monty",
        taxon=Taxon.objects.get(scientific_name="Monstera deliciosa"),
        container_diameter_cm=17,
        container_height_cm=15,
        container_material="terracotta",
        pot_changed_at=datetime(2026, 3, 1, 9, tzinfo=UTC),
        acquired_on=date(2025, 3, 1),
        notes="From the market",
        sitter_note="Water from the bottom",
    )
    PlantLight.objects.create(plant=monty, light_source=window, distance_cm=80)
    leaf = plant_services.add_photo(monty, io.BytesIO(image_bytes()), 1000, caption="New leaf")
    plant_services.crop_photo(leaf, images.Crop(0.1, 0.2, 0.5, 0.5))
    plant_services.add_photo(monty, io.BytesIO(image_bytes(color="red")), 1000)
    Plant.objects.create(
        household=household,
        nickname="Mystery",
        care_profile=CareArchetype.objects.get(key="tropical_aroid"),
        status="dormant",
        status_since=date(2025, 11, 1),
        took_on=date(2025, 10, 1),
        parent=monty,
        propagation_method="cutting",
    )
    care_services.log_care(
        monty,
        care_services.CareEventData(
            builtin("water").pk,
            performed_at=datetime(2026, 5, 1, 9, tzinfo=UTC),
            feedback=Feedback.TOO_DRY,
            amount_ml=750,
            notes="Very dry",
        ),
        ada.user,
    )
    by_sitter = care_services.log_care(
        monty,
        care_services.CareEventData(harvest.pk, performed_at=datetime(2026, 5, 2, 9, tzinfo=UTC)),
        None,
    )
    # Logged by a plant sitter, through their link.
    CareEvent.objects.filter(pk=by_sitter.pk).update(sitter_name="Ana")
    water = schedules.create_schedule(
        monty, schedules.ScheduleData(builtin("water").pk, ScheduleMode.PREDICTED)
    )
    # Matched to how often Ada waters (see care/learning.py).
    CareSchedule.objects.filter(pk=water.pk).update(
        routine_multiplier=1.3, routine_set_on=date(2026, 5, 1)
    )
    schedules.create_schedule(
        monty, schedules.ScheduleData(harvest.pk, ScheduleMode.FIXED, fixed_interval_days=14)
    )
    plugin_services.update(household, "weather_openmeteo", True, {"frost_c": 3})
    plugin_services.update(household, "identify_plantnet", True, {"api_key": "secret-key"})
    notification_services.add_channel(ada.user, "Phone", "ntfy://ntfy.sh/secret-topic")
    Harvest.objects.create(
        plant=monty,
        harvested_on=date(2026, 8, 1),
        amount=Decimal("1.25"),
        unit="kg",
        notes="First ones",
        logged_by=ada.user,
    )
    Flowering.objects.create(
        plant=monty,
        started_on=date(2025, 6, 1),
        ended_on=date(2025, 7, 15),
        notes="Two spathes",
        logged_by=ada.user,
    )
    Flowering.objects.create(
        plant=monty, started_on=date(2026, 3, 1), confirmed_on=date(2026, 5, 30)
    )
    talk = Conversation.objects.create(
        plant=monty,
        title="Why are the leaves yellow?",
        started_by=ada.user,
        updated_at=datetime(2026, 8, 2, 10, tzinfo=UTC),
    )
    Message.objects.create(
        conversation=talk,
        role="question",
        text="Why are the leaves yellow?",
        asked_by=ada.user,
        created_at=datetime(2026, 8, 2, 10, tzinfo=UTC),
    )
    Message.objects.create(
        conversation=talk,
        role="answer",
        text="Probably too much water.",
        attribution="Suggested by AI (test)",
        created_at=datetime(2026, 8, 2, 10, tzinfo=UTC),
    )
    tomato_feed = Fertilizer.objects.create(
        household=household,
        name="Tomato feed",
        nitrogen=4,
        phosphorus=1.5,
        potassium=8,
        dose_amount=20,
        dose_unit=DoseUnit.MILLILITRES,
        dose_water_litres=4.5,
        notes="Once the first fruit has set",
        bottle_amount=500,
        bottle_opened_on=date(2026, 3, 1),
    )
    Fertilizer.objects.create(
        household=household, name="Granules", form=FertilizerForm.SLOW_RELEASE, lasts_weeks=12
    )
    CareEvent.objects.create(
        plant=monty,
        care_type=builtin("fertilize"),
        performed_at=datetime(2026, 5, 3, 9, tzinfo=UTC),
        fertilizer=tomato_feed,
        strength=Strength.HALF,
    )
    tomato_seeds = SeedPacket.objects.create(
        household=household,
        taxon=Taxon.objects.get(scientific_name="Solanum lycopersicum"),
        name="Tomato",
        variety="Gardener's Delight",
        quantity="about 20",
        sow_by=2028,
        notes="From Ana",
    )
    seedlings = Plant.objects.create(
        household=household,
        nickname="Tomato 'Gardener's Delight'",
        taxon=tomato_seeds.taxon,
        acquired_on=date(2026, 3, 1),
        propagation_method="seed",
    )
    Sowing.objects.create(
        plant=seedlings,
        seed=tomato_seeds,
        sown_on=date(2026, 3, 1),
        indoors=True,
        came_up_on=date(2026, 3, 9),
        hardening_from=date(2026, 4, 20),
        planted_out_on=date(2026, 5, 4),
    )
    Wish.objects.create(
        household=household,
        taxon=Taxon.objects.get(scientific_name="Monstera deliciosa"),
        name="Variegated monstera",
        link="https://plants.example.com/monstera",
        notes="Half-moon, not Thai Constellation",
    )
    soil = PlantSensorFactory.create(
        plant=monty, calibrated_since=datetime(2026, 4, 25, 18, tzinfo=UTC)
    )
    PlantSensor.objects.filter(pk=soil.pk).update(created_at=datetime(2026, 4, 20, 8, tzinfo=UTC))
    SensorDayFactory.create(sensor=soil, date=date(2026, 4, 30))
    SensorDayFactory.create(sensor=soil, date=date(2026, 5, 1), low=12.5, last=12.5)
    # Not read yet.
    PlantSensorFactory.create(
        plant=monty,
        kind=kinds.TEMPERATURE,
        sensor_id="sensor.living_room_temperature",
        name="Living room temperature",
        value=None,
        measured_at=None,
    )
    CareReadingFactory.create(
        event=CareEvent.objects.get(plant=monty, feedback=Feedback.TOO_DRY), value=12.5
    )
    return household


def export_bytes(household: Household) -> bytes:
    out = io.BytesIO()
    exporter.write(household, out)
    return out.getvalue()


def comparable(household: Household) -> dict[str, Any]:
    """The household's export, without what differs between households (ids, times)."""
    data = json.loads(exporter.build(household).model_dump_json())
    data.pop("exported_at")
    # Members are the target household's own; they're checked separately.
    data.pop("members")
    for plant in data["plants"]:
        for photo in plant["photos"]:
            photo.pop("image")
            photo.pop("thumbnail")
    # Refs are ids: renumber them in order of appearance, separately for each kind of object.
    numbers: dict[str, dict[int, int]] = {}
    kinds = {
        "location": "locations",
        "light_source": "light_sources",
        "cover_photo": "photos",
        "performed_by": "members",
        "parent": "plants",
        "fertilizer": "fertilizers",
        "seed": "seeds",
    }

    def number(kind: str, value: int) -> int:
        seen = numbers.setdefault(kind, {})
        return seen.setdefault(value, len(seen))

    def renumber(value: Any, kind: str = "") -> Any:
        if isinstance(value, list):
            return [renumber(item, kind) for item in value]
        if not isinstance(value, dict):
            return value
        result = {}
        for key, item in value.items():
            if key == "ref" and isinstance(item, int):
                result[key] = number(kind, item)
            elif key in kinds and isinstance(item, int):
                result[key] = number(kinds[key], item)
            elif key == "care_type":
                result[key] = renumber(item, "care_types")
            else:
                result[key] = renumber(item, key)
        return result

    return renumber(data)  # type: ignore[no-any-return]


def new_household() -> Household:
    household = HouseholdFactory.create(name="New")
    user = UserFactory.create(email="boss@example.com")
    MembershipFactory.create(household=household, user=user, role=Role.ADMIN)
    return household


def moved(member: Membership, to: Household) -> None:
    """As if the member had signed up on the new server, where the export is imported: the
    same email, in the new household (one database can't have both)."""
    Membership.objects.filter(pk=member.pk).update(household=to)


def test_an_export_imports_into_a_new_household_unchanged(
    filled: Household, ada: Membership
) -> None:
    target = new_household()
    data = export_bytes(filled)
    before = comparable(filled)
    moved(ada, target)

    summary = importer.import_into(target, io.BytesIO(data))

    target.refresh_from_db()
    assert (target.name, target.garden, target.collection) == ("Fern Gully", True, False)
    assert comparable(target) == before
    assert (summary.sites, summary.plants, summary.photos, summary.care_events) == (1, 3, 2, 3)
    fertilized = CareEvent.objects.get(plant__household=target, care_type=builtin("fertilize"))
    assert fertilized.fertilizer is not None
    assert (fertilized.fertilizer.name, fertilized.strength) == ("Tomato feed", "half")
    # Care is credited to the member with the same email.
    event = CareEvent.objects.get(plant__household=target, feedback=Feedback.TOO_DRY)
    assert (event.performed_by, event.amount_ml) == (ada.user, 750)
    assert summary.members_to_invite == []
    assert summary.plugins_needing_keys == ["Plant identification (Pl@ntNet)"]
    monty = Plant.objects.get(household=target, nickname="Monty")
    assert monty.cover_photo is not None
    assert monty.cover_photo.caption == "New leaf"
    assert monty.cover_photo.crop == images.Crop(0.1, 0.2, 0.5, 0.5)
    with monty.cover_photo.image.open("rb") as copy:
        original = Photo.objects.get(plant__household=filled, caption="New leaf")
        with original.image.open("rb") as source:
            assert copy.read() == source.read()


def test_exports_from_before_pot_heights_import(filled: Household) -> None:
    target = new_household()
    data = rewrite(export_bytes(filled), lambda e: first_plant(e).pop("container_height_cm"))

    importer.import_into(target, io.BytesIO(data))

    monty = Plant.objects.get(household=target, nickname="Monty")
    assert (monty.container_diameter_cm, monty.container_height_cm) == (17, None)


def test_exports_from_before_water_amounts_import(filled: Household) -> None:
    def drop_amounts(exported: dict[str, Any]) -> None:
        for event in first_plant(exported)["care_events"]:
            del event["amount_ml"]

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_amounts)))

    event = CareEvent.objects.get(plant__household=target, feedback=Feedback.TOO_DRY)
    assert event.amount_ml is None


def test_exports_from_before_garden_beds_import(filled: Household) -> None:
    def drop_beds(exported: dict[str, Any]) -> None:
        for location in exported["sites"][0]["locations"]:
            del location["bed_type"], location["bed_width_cm"], location["bed_length_cm"]

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_beds)))

    garden = Location.objects.get(site__household=target, name="Garden")
    assert (garden.bed_type, garden.bed_width_cm, garden.bed_length_cm) == ("", None, None)


def test_exports_from_before_harvests_import(filled: Household) -> None:
    target = new_household()
    data = rewrite(export_bytes(filled), lambda exported: first_plant(exported).pop("harvests"))

    importer.import_into(target, io.BytesIO(data))

    assert not Harvest.objects.filter(plant__household=target).exists()


def test_the_times_a_plant_flowered_are_kept(filled: Household, ada: Membership) -> None:
    target = new_household()
    data = export_bytes(filled)
    moved(ada, target)

    importer.import_into(target, io.BytesIO(data))

    found = Flowering.objects.filter(plant__household=target).order_by("started_on")
    assert [
        (item.started_on, item.ended_on, item.confirmed_on, item.notes, item.logged_by)
        for item in found
    ] == [
        (date(2025, 6, 1), date(2025, 7, 15), None, "Two spathes", ada.user),
        (date(2026, 3, 1), None, date(2026, 5, 30), "", None),
    ]


def test_exports_from_before_flowering_import(filled: Household) -> None:
    target = new_household()

    def drop_flowerings(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            plant.pop("flowerings")

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_flowerings)))

    assert Plant.objects.filter(household=target).count() == 3
    assert not Flowering.objects.filter(plant__household=target).exists()


def test_exports_from_before_conversations_import(filled: Household) -> None:
    target = new_household()
    data = rewrite(export_bytes(filled), lambda e: first_plant(e).pop("conversations"))

    importer.import_into(target, io.BytesIO(data))

    assert not Conversation.objects.filter(plant__household=target).exists()


def _sensors(household: Household) -> list[tuple[Any, ...]]:
    return list(
        PlantSensor.objects.filter(plant__household=household)
        .order_by("kind")
        .values_list(
            "kind",
            "plugin_id",
            "sensor_id",
            "name",
            "value",
            "measured_at",
            "created_at",
            "calibrated_since",
        )
    )


def _sensor_days(household: Household) -> list[tuple[Any, ...]]:
    return list(
        SensorDay.objects.filter(sensor__plant__household=household)
        .order_by("sensor__kind", "date")
        .values_list("sensor__kind", "date", "low", "high", "mean", "last", "count")
    )


def _care_readings(household: Household) -> list[tuple[Any, ...]]:
    return list(
        CareReading.objects.filter(event__plant__household=household)
        .order_by("event__performed_at", "kind")
        .values_list("event__feedback", "kind", "value", "measured_at")
    )


def test_sensors_their_summaries_and_readings_kept_with_care_are_kept(filled: Household) -> None:
    target = new_household()
    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    assert _sensors(target) == _sensors(filled)
    assert len(_sensors(target)) == 2
    assert _sensors(target)[0][-2:] == (
        datetime(2026, 4, 20, 8, tzinfo=UTC),
        datetime(2026, 4, 25, 18, tzinfo=UTC),
    )
    assert _sensor_days(target) == _sensor_days(filled)
    assert len(_sensor_days(target)) == 2
    assert _care_readings(target) == [
        ("too_dry", "soil_moisture", 12.5, datetime(2026, 5, 1, 8, 45, tzinfo=UTC))
    ]


# SQLite takes at most this many values in one query (SQLITE_MAX_VARIABLE_NUMBER).
SQLITE_MAX_VALUES = 32_766


def test_a_household_with_more_care_than_sqlite_lists_in_a_query_exports(
    household: Household,
) -> None:
    """Code review after 2.4, V1: the readings were prefetched with every care event's id in
    one query, which failed on SQLite past 32,766 care events."""
    plant = Plant.objects.create(household=household, nickname="Monty")
    water = builtin("water")
    start = datetime(2020, 1, 1, 9, tzinfo=UTC)
    CareEvent.objects.bulk_create(
        CareEvent(plant=plant, care_type=water, performed_at=start + timedelta(hours=hour))
        for hour in range(SQLITE_MAX_VALUES + 1)
    )
    last = CareEvent.objects.filter(plant=plant).latest("performed_at")
    CareReadingFactory.create(event=last, value=31.0)

    exported = exporter.build(household)

    events = exported.plants[0].care_events
    assert len(events) == SQLITE_MAX_VALUES + 1
    assert [reading.value for reading in events[-1].readings] == [31.0]
    assert all(not event.readings for event in events[:-1])


def test_exports_from_before_sensors_import(filled: Household) -> None:
    def drop_sensors(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            del plant["sensors"]
            for event in plant["care_events"]:
                del event["readings"]

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_sensors)))

    assert CareEvent.objects.filter(plant__household=target).count() == 3
    assert _sensors(target) == []
    assert _care_readings(target) == []


def test_a_rooms_sensors_and_their_summaries_are_kept(filled: Household) -> None:
    location = Location.objects.filter(site__household=filled).order_by("pk")[0]
    sensor = LocationSensorFactory.create(location=location)
    LocationSensor.objects.filter(pk=sensor.pk).update(
        created_at=datetime(2026, 4, 20, 8, tzinfo=UTC)
    )
    LocationSensorDayFactory.create(sensor=sensor)

    def kept(household: Household) -> list[tuple[Any, ...]]:
        return list(
            LocationSensorDay.objects.filter(
                sensor__location__site__household=household
            ).values_list(
                "sensor__location__name",
                "sensor__kind",
                "sensor__plugin_id",
                "sensor__sensor_id",
                "sensor__name",
                "sensor__value",
                "sensor__measured_at",
                "sensor__created_at",
                "date",
                "low",
                "high",
                "mean",
                "last",
                "count",
            )
        )

    target = new_household()
    importer.import_into(target, io.BytesIO(export_bytes(filled)))
    assert len(kept(target)) == 1
    assert kept(target) == kept(filled)


def test_exports_from_before_room_sensors_import(filled: Household) -> None:
    def drop_room_sensors(exported: dict[str, Any]) -> None:
        for site in exported["sites"]:
            for room in site["locations"]:
                del room["sensors"]

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_room_sensors)))

    assert Location.objects.filter(site__household=target).exists()
    assert not LocationSensor.objects.filter(location__site__household=target).exists()


def test_exports_from_before_calibration_import(filled: Household) -> None:
    def without_calibration(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            for sensor in plant["sensors"]:
                del sensor["calibrated_since"]

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), without_calibration)))

    assert len(_sensors(target)) == 2
    # Learning since the sensor was chosen.
    assert [sensor[-1] for sensor in _sensors(target)] == [None, None]


def test_exports_from_before_grow_light_distances_import(filled: Household) -> None:
    target = new_household()

    def without_distances(exported: dict[str, Any]) -> None:
        for location in exported["sites"][0]["locations"]:
            for light in location["light_sources"]:
                light.pop("ppfd_distance_cm")

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), without_distances)))

    lights = LightSource.objects.filter(location__site__household=target, kind="grow_light")
    assert lights.exists()
    assert {light.ppfd_distance_cm for light in lights} == {30}


def test_a_parent_after_its_offspring_imports(filled: Household) -> None:
    target = new_household()
    data = rewrite(export_bytes(filled), lambda exported: exported["plants"].reverse())

    importer.import_into(target, io.BytesIO(data))

    mystery = Plant.objects.get(household=target, nickname="Mystery")
    assert mystery.parent is not None
    assert (mystery.parent.nickname, mystery.propagation_method) == ("Monty", "cutting")


def test_exports_from_before_lineage_import(filled: Household) -> None:
    target = new_household()

    def without_lineage(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            plant.pop("parent")
            plant.pop("propagation_method")

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), without_lineage)))

    mystery = Plant.objects.get(household=target, nickname="Mystery")
    assert (mystery.parent, mystery.propagation_method) == (None, "")


def test_exports_from_before_the_area_switches_turn_every_area_on(filled: Household) -> None:
    def drop_areas(exported: dict[str, Any]) -> None:
        del exported["garden"], exported["collection"]

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_areas)))

    target.refresh_from_db()
    assert (target.garden, target.collection) == (True, True)


def test_exports_from_before_learning_water_amounts_import(filled: Household) -> None:
    def drop_learning(exported: dict[str, Any]) -> None:
        del exported["learn_water_amounts"]
        for plant in exported["plants"]:
            del plant["pot_changed_at"]

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_learning)))

    target.refresh_from_db()
    assert target.learn_water_amounts is True
    assert Plant.objects.get(household=target, nickname="Monty").pot_changed_at is None


def test_exports_from_before_seeds_import(filled: Household) -> None:
    target = new_household()

    def drop_seeds(exported: dict[str, Any]) -> None:
        del exported["seeds"]
        # Sowings came later (2.1).
        for plant in exported["plants"]:
            del plant["sowing"]

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_seeds)))

    assert not SeedPacket.objects.filter(household=target).exists()


def _sowings(household: Household) -> list[tuple[Any, ...]]:
    return list(
        Sowing.objects.filter(plant__household=household).values_list(
            "plant__nickname",
            "seed__name",
            "sown_on",
            "indoors",
            "came_up_on",
            "hardening_from",
            "planted_out_on",
        )
    )


def test_sowings_are_kept_with_their_seeds(filled: Household) -> None:
    target = new_household()

    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    assert _sowings(target) == _sowings(filled)
    assert Sowing.objects.get(plant__household=target).seed.household == target  # type: ignore[union-attr]


def test_exports_from_before_sowings_import(filled: Household) -> None:
    target = new_household()

    def drop_sowings(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            plant.pop("sowing")
        for seed in exported["seeds"]:
            seed.pop("ref")

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_sowings)))

    assert not Sowing.objects.filter(plant__household=target).exists()
    assert SeedPacket.objects.filter(household=target).count() == 1


def test_a_sowing_whose_seeds_were_deleted_is_kept(filled: Household) -> None:
    target = new_household()
    SeedPacket.objects.filter(household=filled).delete()

    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    assert Sowing.objects.get(plant__household=target).seed is None


def test_exports_from_before_fertilizers_import(filled: Household) -> None:
    target = new_household()

    def drop_fertilizers(exported: dict[str, Any]) -> None:
        del exported["fertilizers"]
        for plant in exported["plants"]:
            for event in plant["care_events"]:
                del event["fertilizer"]
                del event["strength"]

    data = rewrite(export_bytes(filled), drop_fertilizers)

    importer.import_into(target, io.BytesIO(data))

    assert not Fertilizer.objects.filter(household=target).exists()
    fertilized = CareEvent.objects.get(plant__household=target, care_type=builtin("fertilize"))
    assert (fertilized.fertilizer, fertilized.strength) == (None, "")


def test_a_fertilizers_bottle_is_kept(filled: Household) -> None:
    target = new_household()

    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    feed = Fertilizer.objects.get(household=target, name="Tomato feed")
    assert (feed.bottle_amount, feed.bottle_opened_on) == (500, date(2026, 3, 1))


def test_exports_from_before_bottles_import(filled: Household) -> None:
    target = new_household()

    def drop_bottles(exported: dict[str, Any]) -> None:
        for fertilizer in exported["fertilizers"]:
            del fertilizer["bottle_amount"]
            del fertilizer["bottle_opened_on"]

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_bottles)))

    feed = Fertilizer.objects.get(household=target, name="Tomato feed")
    assert (feed.bottle_amount, feed.bottle_opened_on) == (None, None)


def test_a_sitters_care_and_note_are_kept(filled: Household) -> None:
    target = new_household()

    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    monty = Plant.objects.get(household=target, nickname="Monty")
    assert monty.sitter_note == "Water from the bottom"
    by_sitter = CareEvent.objects.get(plant=monty, sitter_name="Ana")
    assert by_sitter.performed_by is None


def test_the_apps_id_for_care_is_kept(filled: Household) -> None:
    care_id = uuid.UUID("0b6f6f6a-3c1e-4c55-9d0c-6f1f1b2a7e10")
    CareEvent.objects.filter(plant__household=filled, notes="Very dry").update(client_id=care_id)
    target = new_household()

    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    monty = Plant.objects.get(household=target, nickname="Monty")
    kept = CareEvent.objects.get(plant=monty, client_id=care_id)
    assert kept.notes == "Very dry"
    # The same export imported again elsewhere on this server: the ids don't get in the way.
    importer.import_into(HouseholdFactory.create(), io.BytesIO(export_bytes(filled)))
    assert CareEvent.objects.filter(client_id=care_id).count() == 3


def test_exports_from_before_the_apps_ids_import(filled: Household) -> None:
    target = new_household()

    def drop_ids(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            for event in plant["care_events"]:
                del event["client_id"]

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_ids)))

    assert CareEvent.objects.filter(plant__household=target).count() == 3
    assert not CareEvent.objects.filter(plant__household=target, client_id__isnull=False).exists()


def test_an_export_with_an_id_twice_for_a_plant_is_invalid(filled: Household) -> None:
    target = new_household()
    care_id = "0b6f6f6a-3c1e-4c55-9d0c-6f1f1b2a7e10"

    def twice(exported: dict[str, Any]) -> None:
        monty = next(plant for plant in exported["plants"] if plant["nickname"] == "Monty")
        for event in monty["care_events"]:
            event["client_id"] = care_id

    with pytest.raises(importer.DataImportError) as error:
        importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), twice)))

    assert error.value.code == "invalid_export"
    assert not CareEvent.objects.filter(plant__household=target).exists()


def test_exports_from_before_plant_sitters_import(filled: Household) -> None:
    target = new_household()

    def drop_sitters(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            plant.pop("sitter_note")
            for event in plant["care_events"]:
                del event["sitter_name"]

    data = rewrite(export_bytes(filled), drop_sitters)

    importer.import_into(target, io.BytesIO(data))

    monty = Plant.objects.get(household=target, nickname="Monty")
    assert monty.sitter_note == ""
    assert not CareEvent.objects.filter(plant=monty).exclude(sitter_name="").exists()


def test_when_a_plants_status_changed_is_kept(filled: Household) -> None:
    target = new_household()

    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    mystery = Plant.objects.get(household=target, nickname="Mystery")
    assert mystery.status_since == date(2025, 11, 1)
    assert mystery.took_on == date(2025, 10, 1)


def test_exports_from_before_status_days_import(filled: Household) -> None:
    target = new_household()

    def drop_status_days(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            plant.pop("status_since")

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_status_days)))

    mystery = Plant.objects.get(household=target, nickname="Mystery")
    assert (mystery.status, mystery.status_since) == ("dormant", None)


def test_exports_from_before_the_day_a_cutting_took_import(filled: Household) -> None:
    target = new_household()

    def drop_took(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            plant.pop("took_on")

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_took)))

    mystery = Plant.objects.get(household=target, nickname="Mystery")
    assert (mystery.status, mystery.took_on) == ("dormant", None)


def test_a_new_plants_tips_go_with_it(filled: Household) -> None:
    Plant.objects.filter(household=filled, nickname="Mystery").update(first_weeks_tips=True)
    target = new_household()

    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    tips = dict(Plant.objects.filter(household=target).values_list("nickname", "first_weeks_tips"))
    assert tips["Mystery"] is True
    assert sum(tips.values()) == 1


def test_exports_from_before_first_weeks_tips_import_without_them(filled: Household) -> None:
    Plant.objects.filter(household=filled).update(first_weeks_tips=True)
    target = new_household()

    def drop_tips(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            plant.pop("first_weeks_tips")

    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_tips)))

    assert not Plant.objects.filter(household=target, first_weeks_tips=True).exists()


def test_warnings_put_aside_go_with_the_plant(filled: Household) -> None:
    mystery = Plant.objects.get(household=filled, nickname="Mystery")
    WarningDismissal.objects.create(plant=mystery, kind="still_here", dismissed_on=date(2026, 4, 2))
    target = new_household()

    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    assert list(
        WarningDismissal.objects.filter(plant__household=target).values_list(
            "plant__nickname", "kind", "dismissed_on"
        )
    ) == [("Mystery", "still_here", date(2026, 4, 2))]


def test_exports_from_before_warnings_import_without_any_put_aside(filled: Household) -> None:
    def drop(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            plant.pop("warnings_put_aside")

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop)))

    assert not WarningDismissal.objects.filter(plant__household=target).exists()


def test_what_was_tried_goes_with_the_plant(filled: Household) -> None:
    mystery = Plant.objects.get(household=filled, nickname="Mystery")
    FindingResponse.objects.create(
        plant=mystery, code="drying_out", kind="tried", on=date(2026, 3, 20), note="Plastic pot"
    )
    FindingResponse.objects.create(
        plant=mystery, code="not_fed", kind="put_aside", on=date(2026, 4, 1)
    )
    target = new_household()

    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    assert list(
        FindingResponse.objects.filter(plant__household=target)
        .order_by("on")
        .values_list("plant__nickname", "code", "kind", "on", "note")
    ) == [
        ("Mystery", "drying_out", "tried", date(2026, 3, 20), "Plastic pot"),
        ("Mystery", "not_fed", "put_aside", date(2026, 4, 1), ""),
    ]


def test_exports_from_before_findings_import_without_anything_tried(filled: Household) -> None:
    def drop(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            plant.pop("finding_responses")

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop)))

    assert not FindingResponse.objects.filter(plant__household=target).exists()


def test_exports_from_before_the_wishlist_import(filled: Household) -> None:
    target = new_household()
    data = rewrite(export_bytes(filled), lambda exported: exported.pop("wishlist"))

    importer.import_into(target, io.BytesIO(data))

    assert not Wish.objects.filter(household=target).exists()


def test_exports_from_before_routines_import(filled: Household) -> None:
    def drop_routines(exported: dict[str, Any]) -> None:
        for schedule in first_plant(exported)["schedules"]:
            del schedule["routine_multiplier"], schedule["routine_set_on"]

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_routines)))

    water = CareSchedule.objects.get(plant__household=target, care_type__key="water")
    assert (water.routine_multiplier, water.routine_set_on) == (1.0, None)


def _past_predictions(household: Household) -> list[tuple[Any, ...]]:
    return list(
        ScheduleAdjustment.objects.filter(schedule__plant__household=household)
        .order_by("calculated_at", "schedule__care_type__name", "pk")
        .values_list("schedule__care_type__name", "calculated_at", "interval_days", "next_due")
    )


def test_past_predictions_are_kept_to_compare_care_with(filled: Household) -> None:
    target = new_household()
    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    assert _past_predictions(target) == _past_predictions(filled) != []


def test_exports_from_before_past_predictions_import(filled: Household) -> None:
    def drop_predictions(exported: dict[str, Any]) -> None:
        for plant in exported["plants"]:
            for schedule in plant["schedules"]:
                del schedule["predictions"]

    target = new_household()
    importer.import_into(target, io.BytesIO(rewrite(export_bytes(filled), drop_predictions)))

    assert CareSchedule.objects.filter(plant__household=target).exists()
    assert _past_predictions(target) == []


def test_imported_schedules_are_predicted_from_the_imported_care(filled: Household) -> None:
    target = new_household()
    importer.import_into(target, io.BytesIO(export_bytes(filled)))

    water = CareSchedule.objects.get(plant__household=target, care_type__key="water")
    original = CareSchedule.objects.get(plant__household=filled, care_type__key="water")
    assert water.calculated_on is None
    today = date(2026, 5, 10)
    assert schedules.refresh(water, today).next_due == schedules.refresh(original, today).next_due


def test_secrets_and_passwords_are_left_out(filled: Household) -> None:
    data = export_bytes(filled)

    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        text = archive.read(schema.DATA_FILE).decode()
        names = archive.namelist()
    assert "secret-key" not in text
    assert "secret-topic" not in text
    assert "password" not in text
    assert "ntfy" not in text
    assert len([name for name in names if name.startswith("photos/")]) == 4
    exported = json.loads(text)
    assert exported["format"] == "sunfleck-export"
    assert exported["format_version"] == 1
    plantnet = next(p for p in exported["plugins"] if p["id"] == "identify_plantnet")
    assert plantnet["settings"] == {}


def test_members_without_an_account_are_listed_to_invite(
    filled: Household, ada: Membership, member_of: Callable[[Role], Membership]
) -> None:
    gardener = member_of(Role.GARDENER)
    target = new_household()

    summary = importer.import_into(target, io.BytesIO(export_bytes(filled)))

    assert summary.members_to_invite == [ada.user.email, gardener.user.email]
    event = CareEvent.objects.get(plant__household=target, feedback=Feedback.TOO_DRY)
    assert event.performed_by is None


def test_unknown_species_and_care_profiles_are_left_unset(filled: Household) -> None:
    data = export_bytes(filled)
    Taxon.objects.filter(scientific_name="Monstera deliciosa").delete()
    CareArchetype.objects.filter(key="tropical_aroid").delete()
    target = new_household()

    summary = importer.import_into(target, io.BytesIO(data))

    assert summary.unknown_species == ["Monstera deliciosa"]
    assert summary.unknown_care_profiles == ["tropical_aroid"]
    assert Plant.objects.get(household=target, nickname="Monty").taxon is None


def test_only_an_empty_household_can_import(filled: Household) -> None:
    with pytest.raises(importer.DataImportError) as error:
        importer.import_into(filled, io.BytesIO(export_bytes(filled)))

    assert error.value.code == "household_not_empty"


def rewrite(data: bytes, change: Callable[[dict[str, Any]], None], drop: str = "") -> bytes:
    """The export with its data changed (and a file left out)."""
    source = zipfile.ZipFile(io.BytesIO(data))
    exported = json.loads(source.read(schema.DATA_FILE))
    change(exported)
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w") as archive:
        archive.writestr(schema.DATA_FILE, json.dumps(exported))
        for name in source.namelist():
            if name not in (schema.DATA_FILE, drop):
                archive.writestr(name, source.read(name))
    return out.getvalue()


def first_plant(exported: dict[str, Any]) -> dict[str, Any]:
    plant: dict[str, Any] = next(p for p in exported["plants"] if p["nickname"] == "Monty")
    return plant


def seedlings(exported: dict[str, Any]) -> dict[str, Any]:
    plant: dict[str, Any] = next(p for p in exported["plants"] if p["sowing"] is not None)
    return plant


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (lambda e: first_plant(e).update(status="flying"), "plant 'Monty'"),
        (lambda e: e["sites"][0].update(timezone="Mars/Olympus"), "unknown time zone"),
        (lambda e: first_plant(e).update(location=999), "unknown location"),
        (lambda e: first_plant(e).update(parent=999), "unknown parent"),
        (lambda e: first_plant(e).update(propagation_method="grafting"), "plant 'Monty'"),
        (
            lambda e: first_plant(e)["care_events"][0]["care_type"].update(key="dance"),
            "unknown care type",
        ),
        (lambda e: e["plants"][0].pop("nickname"), "plants.0.nickname"),
        (lambda e: e["fertilizers"][0].update(form="spray"), "fertilizer 'Tomato feed'"),
        (
            lambda e: first_plant(e)["care_events"][0].update(fertilizer=999),
            "unknown fertilizer 999",
        ),
        (
            lambda e: first_plant(e)["care_events"][0].update(strength="double"),
            "care of 'Monty'",
        ),
        (
            lambda e: e["fertilizers"][1].update(dose_amount=5, dose_unit="g"),
            "fertilizer 'Granules': Only a liquid or soluble fertilizer has a dose.",
        ),
        (
            lambda e: first_plant(e)["schedules"][1].update(fixed_interval_days=0),
            "schedule of 'Monty'",
        ),
        (
            lambda e: first_plant(e)["schedules"][0]["predictions"][0].update(interval_days=-1),
            "past prediction for 'Monty'",
        ),
        (lambda e: first_plant(e)["sensors"][0].update(kind="k" * 33), "sensor of 'Monty'"),
        (
            lambda e: first_plant(e)["sensors"][0]["days"][0].update(count=-1),
            "sensor of 'Monty'",
        ),
        # Two of a kind: refused by the database.
        (lambda e: first_plant(e)["sensors"][1].update(kind="soil_moisture"), "export: "),
        (
            lambda e: first_plant(e)["care_events"][0]["readings"][0].update(kind="k" * 33),
            "reading kept with care of 'Monty'",
        ),
        (lambda e: seedlings(e)["sowing"].update(seed=999), "unknown seeds 999"),
        # Up before it was sown: refused by the database.
        (lambda e: seedlings(e)["sowing"].update(came_up_on="2026-02-01"), "export: "),
    ],
)
def test_invalid_exports_import_nothing(
    filled: Household, change: Callable[[dict[str, Any]], None], expected: str
) -> None:
    target = new_household()
    data = rewrite(export_bytes(filled), change)

    with pytest.raises(importer.DataImportError) as error:
        importer.import_into(target, io.BytesIO(data))

    assert error.value.code == "invalid_export"
    assert expected in str(error.value)
    assert importer.is_empty(target)
    assert not Photo.objects.filter(plant__household=target).exists()


def test_a_missing_photo_imports_nothing_and_leaves_no_files(filled: Household) -> None:
    target = new_household()
    original = export_bytes(filled)
    last_photo = zipfile.ZipFile(io.BytesIO(original)).namelist()[-1]
    saved: list[str] = []
    real_save = importer._Importer.save_file

    def save_file(self: Any, file_field: Any, name: str, content: bytes) -> None:
        real_save(self, file_field, name, content)
        saved.append(file_field.name)

    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(importer._Importer, "save_file", save_file)
        with pytest.raises(importer.DataImportError) as error:
            importer.import_into(target, io.BytesIO(rewrite(original, lambda e: None, last_photo)))

    assert "is missing" in str(error.value)
    assert saved  # some photos were saved before the missing one...
    storage = Photo._meta.get_field("image").storage
    assert not any(storage.exists(name) for name in saved)  # ...and removed again


def test_files_that_arent_exports_are_refused(household: Household) -> None:
    target = new_household()
    newer = io.BytesIO()
    with zipfile.ZipFile(newer, "w") as archive:
        archive.writestr(
            schema.DATA_FILE,
            json.dumps(
                {
                    "format": "sunfleck-export",
                    "format_version": 99,
                    "app_version": "9.0",
                    "exported_at": "2030-01-01T00:00:00Z",
                    "care_dataset": None,
                    "household": "Future",
                }
            ),
        )

    for content, code in [
        (b"not a zip", "not_an_export"),
        (newer.getvalue(), "export_too_new"),
    ]:
        with pytest.raises(importer.DataImportError) as error:
            importer.import_into(target, io.BytesIO(content))
        assert error.value.code == code


# --- API and commands -------------------------------------------------------------------------


def test_admins_download_an_export(filled: Household, ada: Membership) -> None:
    client = Client()
    client.force_login(ada.user)

    response = client.get("/api/v1/export")

    assert response.status_code == 200
    assert response["Content-Type"] == "application/zip"
    assert 'filename="sunfleck-export-2026-05-10.zip"' in response["Content-Disposition"]
    content = b"".join(response.streaming_content)  # type: ignore[attr-defined]
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        assert json.loads(archive.read(schema.DATA_FILE))["household"] == "Fern Gully"


def test_admins_import_an_export(filled: Household) -> None:
    target = new_household()
    client = Client()
    client.force_login(target.memberships.get().user)
    upload = SimpleUploadedFile("export.zip", export_bytes(filled), "application/zip")

    before = client.get("/api/v1/import").json()
    response = client.post("/api/v1/import", {"file": upload})
    after = client.get("/api/v1/import").json()

    assert before == {"allowed": True}
    assert response.status_code == 200
    assert response.json()["plants"] == 3
    assert response.json()["plugins_needing_keys"] == ["Plant identification (Pl@ntNet)"]
    assert after == {"allowed": False}
    again = client.post(
        "/api/v1/import",
        {"file": SimpleUploadedFile("export.zip", export_bytes(filled), "application/zip")},
    )
    assert again.status_code == 409
    assert again.json()["error"]["code"] == "household_not_empty"


def test_only_admins_export_and_import(client_as: ClientAs) -> None:
    gardener = client_as(Role.GARDENER)

    assert gardener.get("/api/v1/export").status_code == 403
    assert gardener.get("/api/v1/import").status_code == 403
    assert gardener.post("/api/v1/import", {}).status_code in (403, 422)


def test_the_commands_export_and_import(
    filled: Household, ada: Membership, tmp_path: Any, capsys: pytest.CaptureFixture[str]
) -> None:
    path = tmp_path / "export.zip"
    target = new_household()

    call_command("export_household", str(path), household=filled.pk)
    before = comparable(filled)
    moved(ada, target)
    call_command("import_household", str(path), household=target.pk)

    output = capsys.readouterr().out
    assert "Exported Fern Gully: 3 plants, 2 photos" in output
    assert "Imported 1 sites, 3 plants, 2 photos and 3 care events" in output
    assert "Enter the API keys again for: Plant identification (Pl@ntNet)" in output
    target.refresh_from_db()
    assert comparable(target) == before


GPS_IFD = 0x8825


def jpeg_with_gps() -> bytes:
    """A phone photo that says where it was taken."""
    exif = Image.Exif()
    gps = exif.get_ifd(GPS_IFD)
    gps[1], gps[2] = "N", (52.0, 22.0, 30.0)
    buffer = io.BytesIO()
    Image.new("RGB", (640, 480), "green").save(buffer, "JPEG", exif=exif)
    assert Image.open(io.BytesIO(buffer.getvalue())).getexif().get_ifd(GPS_IFD)
    return buffer.getvalue()


def with_photo(data: bytes, name: str, content: bytes) -> bytes:
    """The export with the cover photo of Monty replaced by `content`, stored as `name`."""
    exported = json.loads(zipfile.ZipFile(io.BytesIO(data)).read(schema.DATA_FILE))
    photo = first_plant(exported)["photos"][0]
    old = photo["image"]
    photo["image"] = name
    out = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(data)) as source, zipfile.ZipFile(out, "w") as archive:
        archive.writestr(schema.DATA_FILE, json.dumps(exported))
        for entry in source.namelist():
            if entry not in (schema.DATA_FILE, old):
                archive.writestr(entry, source.read(entry))
        archive.writestr(name, content)
    return out.getvalue()


def test_imported_photos_lose_their_metadata_and_become_webp(filled: Household) -> None:
    target = new_household()
    data = with_photo(export_bytes(filled), "photos/1.html", jpeg_with_gps())

    importer.import_into(target, io.BytesIO(data))

    photo = Photo.objects.get(plant__household=target, plant__nickname="Monty", caption="New leaf")
    assert str(photo.image.name).endswith(".webp")
    with photo.image.open("rb") as stored, Image.open(stored) as image:
        assert image.format == "WEBP"
        assert not image.getexif().get_ifd(GPS_IFD)
        assert (photo.width, photo.height) == image.size == (640, 480)


def test_an_oversized_photo_is_an_invalid_export(
    filled: Household, monkeypatch: pytest.MonkeyPatch
) -> None:
    target = new_household()
    data = with_photo(export_bytes(filled), "photos/huge.jpg", jpeg_with_gps())
    # Stands in for a photo with more pixels than Pillow will open.
    monkeypatch.setattr(Image, "MAX_IMAGE_PIXELS", 640 * 480 // 4)

    with pytest.raises(importer.DataImportError) as error:
        importer.import_into(target, io.BytesIO(data))

    assert error.value.code == "invalid_export"
    assert "too many pixels" in str(error.value)
    assert importer.is_empty(target)
    assert not Photo.objects.filter(plant__household=target).exists()
