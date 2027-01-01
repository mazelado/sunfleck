"""Exporting a household: its places, plants, photos, care history and settings, as a ZIP file.

Account passwords and secrets (notification addresses, plugins' API keys) are left out.
"""

import shutil
import zipfile
from collections import defaultdict
from collections.abc import Iterable
from pathlib import PurePosixPath
from typing import IO

from django.db.models import Prefetch
from django.utils import timezone

from sunfleck import __version__
from sunfleck.accounts.models import Household
from sunfleck.ai.models import Conversation
from sunfleck.care.models import (
    CareEvent,
    CareSchedule,
    CareType,
    Fertilizer,
    FindingResponse,
    ScheduleAdjustment,
    WarningDismissal,
)
from sunfleck.dataio import schema
from sunfleck.garden.models import Harvest, SeedPacket
from sunfleck.places.models import Site
from sunfleck.plants.models import Flowering, Photo, Plant, Wish
from sunfleck.plugins import services as plugin_services
from sunfleck.sensors.models import (
    CareReading,
    DaySummary,
    LocationSensor,
    LocationSensorDay,
    PlantSensor,
    SensorDay,
)
from sunfleck.taxonomy.models import CareDataset

COPY_CHUNK_BYTES = 1024 * 1024


def _care_type(care_type: CareType) -> schema.CareTypeRef:
    if care_type.household_id is None:
        return schema.CareTypeRef(key=care_type.key)
    return schema.CareTypeRef(ref=care_type.pk)


def _photo_name(photo: Photo, field: str) -> str:
    suffix = PurePosixPath(getattr(photo, field).name).suffix or ".webp"
    return f"photos/{photo.pk}{'-thumb' if field == 'thumbnail' else ''}{suffix}"


def _sites(household: Household) -> list[schema.Site]:
    sites = Site.objects.filter(household=household).prefetch_related(
        "locations__light_sources",
        Prefetch(
            "locations__sensors",
            queryset=LocationSensor.objects.order_by("kind", "pk").prefetch_related(
                Prefetch("days", queryset=LocationSensorDay.objects.order_by("date", "pk"))
            ),
        ),
    )
    return [
        schema.Site(
            ref=site.pk,
            name=site.name,
            latitude=site.latitude,
            longitude=site.longitude,
            timezone=site.timezone,
            last_frost=site.last_frost,
            first_frost=site.first_frost,
            frost_source=site.frost_source,
            frost_years=site.frost_years,
            locations=[
                schema.Location(
                    ref=location.pk,
                    name=location.name,
                    kind=location.kind,
                    temperature_min_c=location.temperature_min_c,
                    temperature_max_c=location.temperature_max_c,
                    humidity=location.humidity,
                    exposure=location.exposure,
                    bed_type=location.bed_type,
                    bed_width_cm=location.bed_width_cm,
                    bed_length_cm=location.bed_length_cm,
                    light_sources=[
                        schema.LightSource(
                            ref=light.pk,
                            kind=light.kind,
                            name=light.name,
                            direction=light.direction,
                            ppfd=light.ppfd,
                            ppfd_distance_cm=light.ppfd_distance_cm,
                            on_time=light.on_time,
                            off_time=light.off_time,
                            enabled=light.enabled,
                        )
                        for light in location.light_sources.all()
                    ],
                    sensors=[
                        schema.LocationSensor(
                            kind=sensor.kind,
                            plugin_id=sensor.plugin_id,
                            sensor_id=sensor.sensor_id,
                            name=sensor.name,
                            value=sensor.value,
                            measured_at=sensor.measured_at,
                            created_at=sensor.created_at,
                            days=_sensor_days(sensor.days.all()),
                        )
                        for sensor in location.sensors.all()
                    ],
                )
                for location in site.locations.all()
            ],
        )
        for site in sites
    ]


def _sensor_days(days: Iterable[DaySummary]) -> list[schema.SensorDay]:
    return [
        schema.SensorDay(
            date=day.date,
            low=day.low,
            high=day.high,
            mean=day.mean,
            last=day.last,
            count=day.count,
        )
        for day in days
    ]


def _sowing(plant: Plant) -> schema.Sowing | None:
    sowing = getattr(plant, "sowing", None)  # None when it has none
    if sowing is None:
        return None
    return schema.Sowing(
        seed=sowing.seed_id,
        sown_on=sowing.sown_on,
        indoors=sowing.indoors,
        came_up_on=sowing.came_up_on,
        hardening_from=sowing.hardening_from,
        planted_out_on=sowing.planted_out_on,
    )


def _plant(plant: Plant, readings: dict[int, list[CareReading]]) -> schema.Plant:
    return schema.Plant(
        ref=plant.pk,
        nickname=plant.nickname,
        location=plant.location_id,
        species=plant.taxon.scientific_name if plant.taxon else None,
        care_profile=plant.care_profile.key if plant.care_profile else None,
        status=plant.status,
        status_since=plant.status_since,
        took_on=plant.took_on,
        first_weeks_tips=plant.first_weeks_tips,
        loss_cause=plant.loss_cause,
        container_diameter_cm=plant.container_diameter_cm,
        container_height_cm=plant.container_height_cm,
        container_material=plant.container_material,
        soil_type=plant.soil_type,
        pot_changed_at=plant.pot_changed_at,
        acquired_on=plant.acquired_on,
        notes=plant.notes,
        sitter_note=plant.sitter_note,
        sowing=_sowing(plant),
        created_at=plant.created_at,
        parent=plant.parent_id,
        propagation_method=plant.propagation_method,
        cover_photo=plant.cover_photo_id,
        lights=[
            schema.PlantLight(light_source=link.light_source_id, distance_cm=link.distance_cm)
            for link in plant.light_links.all()
        ],
        photos=[
            schema.Photo(
                ref=photo.pk,
                image=_photo_name(photo, "image"),
                thumbnail=_photo_name(photo, "thumbnail"),
                width=photo.width,
                height=photo.height,
                taken_at=photo.taken_at,
                caption=photo.caption,
                crop_x=photo.crop_x,
                crop_y=photo.crop_y,
                crop_width=photo.crop_width,
                crop_height=photo.crop_height,
            )
            for photo in plant.photos.all()
        ],
        care_events=[
            schema.CareEvent(
                care_type=_care_type(event.care_type),
                performed_at=event.performed_at,
                performed_by=event.performed_by_id,
                sitter_name=event.sitter_name,
                client_id=event.client_id,
                notes=event.notes,
                feedback=event.feedback,
                amount_ml=event.amount_ml,
                fertilizer=event.fertilizer_id,
                strength=event.strength,
                skipped=event.skipped,
                estimated=event.estimated,
                readings=[
                    schema.CareReading(
                        kind=reading.kind, value=reading.value, measured_at=reading.measured_at
                    )
                    for reading in readings.get(event.pk, [])
                ],
            )
            for event in plant.care_events.all()  # prefetched by build()
        ],
        warnings_put_aside=[
            schema.WarningPutAside(kind=item.kind, dismissed_on=item.dismissed_on)
            for item in plant.warning_dismissals.all()
        ],
        finding_responses=[
            schema.FindingResponse(code=item.code, kind=item.kind, on=item.on, note=item.note)
            for item in plant.finding_responses.all()
        ],
        harvests=[
            schema.Harvest(
                harvested_on=harvest.harvested_on,
                amount=harvest.amount,
                unit=harvest.unit,
                notes=harvest.notes,
                logged_by=harvest.logged_by_id,
            )
            for harvest in plant.harvests.all()
        ],
        flowerings=[
            schema.Flowering(
                started_on=flowering.started_on,
                ended_on=flowering.ended_on,
                confirmed_on=flowering.confirmed_on,
                notes=flowering.notes,
                logged_by=flowering.logged_by_id,
            )
            for flowering in plant.flowerings.all()
        ],
        conversations=[
            schema.Conversation(
                title=conversation.title,
                started_by=conversation.started_by_id,
                created_at=conversation.created_at,
                updated_at=conversation.updated_at,
                messages=[
                    schema.Message(
                        role=message.role,
                        text=message.text,
                        asked_by=message.asked_by_id,
                        attribution=message.attribution,
                        created_at=message.created_at,
                    )
                    for message in conversation.messages.all()
                ],
            )
            for conversation in plant.conversations.all()
        ],
        sensors=[
            schema.PlantSensor(
                kind=sensor.kind,
                plugin_id=sensor.plugin_id,
                sensor_id=sensor.sensor_id,
                name=sensor.name,
                value=sensor.value,
                measured_at=sensor.measured_at,
                created_at=sensor.created_at,
                calibrated_since=sensor.calibrated_since,
                days=_sensor_days(sensor.days.all()),
            )
            for sensor in plant.sensors.all()
        ],
        schedules=[
            schema.Schedule(
                care_type=_care_type(item.care_type),
                mode=item.mode,
                fixed_interval_days=item.fixed_interval_days,
                origin=item.origin,
                enabled=item.enabled,
                started_on=item.started_on,
                snoozed_until=item.snoozed_until,
                routine_multiplier=item.routine_multiplier,
                routine_set_on=item.routine_set_on,
                predictions=[
                    schema.Prediction(
                        calculated_at=adjustment.calculated_at,
                        interval_days=adjustment.interval_days,
                        next_due=adjustment.next_due,
                        factors=adjustment.factors,
                    )
                    for adjustment in item.adjustments.all()
                ],
            )
            for item in plant.schedules.all()
        ],
    )


def _readings_by_event(household: Household) -> dict[int, list[CareReading]]:
    """The sensor readings kept with the household's care, by care event.

    Read in a query of their own, by household, not prefetched with the care events: a
    prefetch lists every care event's id in the query, and SQLite takes at most 32,766 values
    in one, so a household with more care than that couldn't export.
    """
    found: dict[int, list[CareReading]] = defaultdict(list)
    for reading in CareReading.objects.filter(event__plant__household=household).order_by(
        "event_id", "kind", "pk"
    ):
        found[reading.event_id].append(reading)
    return found


def build(household: Household) -> schema.Export:
    """The household's data, as it's written to `sunfleck.json`."""
    dataset = CareDataset.objects.first()
    plants = (
        Plant.objects.filter(household=household)
        .select_related("taxon", "care_profile", "sowing")
        # Oldest first, so that importing creates them in the same order.
        # Everything of each plant in one query per kind, not per plant.
        .prefetch_related(
            "light_links",
            Prefetch("photos", queryset=Photo.objects.order_by("taken_at", "pk")),
            Prefetch(
                "care_events",
                queryset=CareEvent.objects.select_related("care_type").order_by(
                    "performed_at", "pk"
                ),
            ),
            Prefetch("harvests", queryset=Harvest.objects.order_by("harvested_on", "pk")),
            Prefetch("flowerings", queryset=Flowering.objects.order_by("started_on", "pk")),
            Prefetch("warning_dismissals", queryset=WarningDismissal.objects.order_by("kind")),
            Prefetch("finding_responses", queryset=FindingResponse.objects.order_by("on", "pk")),
            Prefetch(
                "conversations",
                queryset=Conversation.objects.order_by("created_at", "pk").prefetch_related(
                    "messages"
                ),
            ),
            Prefetch(
                "sensors",
                queryset=PlantSensor.objects.order_by("kind", "pk").prefetch_related(
                    Prefetch("days", queryset=SensorDay.objects.order_by("date", "pk"))
                ),
            ),
            Prefetch(
                "schedules",
                queryset=CareSchedule.objects.select_related("care_type").prefetch_related(
                    Prefetch(
                        "adjustments",
                        queryset=ScheduleAdjustment.objects.order_by("calculated_at", "pk"),
                    )
                ),
            ),
        )
        .order_by("pk")
    )
    readings = _readings_by_event(household)
    states = plugin_services.states(household)
    return schema.Export(
        format=schema.FORMAT,
        format_version=schema.FORMAT_VERSION,
        app_version=__version__,
        exported_at=timezone.now(),
        care_dataset=dataset.version if dataset else None,
        household=household.name,
        garden=household.garden,
        collection=household.collection,
        learn_water_amounts=household.learn_water_amounts,
        members=[
            schema.Member(
                ref=membership.user_id,
                email=membership.user.email,
                display_name=membership.user.display_name,
                role=membership.role,
            )
            for membership in household.memberships.select_related("user").order_by("pk")
        ],
        care_types=[
            schema.CustomCareType(
                ref=care_type.pk,
                name=care_type.name,
                icon=care_type.icon,
                affects_prediction=care_type.affects_prediction,
                counts_as_watering=care_type.counts_as_watering,
            )
            for care_type in CareType.objects.filter(household=household).order_by("pk")
        ],
        fertilizers=[
            schema.Fertilizer(
                ref=fertilizer.pk,
                name=fertilizer.name,
                form=fertilizer.form,
                nitrogen=fertilizer.nitrogen,
                phosphorus=fertilizer.phosphorus,
                potassium=fertilizer.potassium,
                dose_amount=fertilizer.dose_amount,
                dose_unit=fertilizer.dose_unit,
                dose_water_litres=fertilizer.dose_water_litres,
                lasts_weeks=fertilizer.lasts_weeks,
                bottle_amount=fertilizer.bottle_amount,
                bottle_opened_on=fertilizer.bottle_opened_on,
                notes=fertilizer.notes,
            )
            for fertilizer in Fertilizer.objects.filter(household=household).order_by("pk")
        ],
        sites=_sites(household),
        plants=[_plant(plant, readings) for plant in plants],
        seeds=[
            schema.Seed(
                ref=packet.pk,
                name=packet.name,
                species=packet.taxon.scientific_name if packet.taxon else None,
                variety=packet.variety,
                quantity=packet.quantity,
                sow_by=packet.sow_by,
                notes=packet.notes,
            )
            for packet in SeedPacket.objects.filter(household=household)
            .select_related("taxon")
            .order_by("pk")
        ],
        wishlist=[
            schema.Wish(
                name=wish.name,
                species=wish.taxon.scientific_name if wish.taxon else None,
                link=wish.link,
                notes=wish.notes,
            )
            for wish in Wish.objects.filter(household=household).select_related("taxon")
        ],
        plugins=[
            schema.PluginSettings(
                id=plugin_id,
                enabled=state.enabled,
                settings=state.settings.model_dump(
                    mode="json", exclude=plugin_services.secret_fields(state.info.settings_schema)
                )
                if state.settings
                else {},
            )
            for plugin_id, state in states.items()
        ],
    )


def write(household: Household, out: IO[bytes]) -> schema.Export:
    """Write the household's export (a ZIP file) to `out`."""
    data = build(household)
    with zipfile.ZipFile(out, "w") as archive:
        archive.writestr(
            schema.DATA_FILE, data.model_dump_json(indent=2), compress_type=zipfile.ZIP_DEFLATED
        )
        for photo in Photo.objects.filter(plant__household=household):
            for field in ("image", "thumbnail"):
                # Copied in chunks, so a large photo isn't held in memory whole. Photos are
                # compressed already, so they're stored as they are.
                with (
                    getattr(photo, field).open("rb") as file,
                    archive.open(_photo_name(photo, field), "w") as copy,
                ):
                    shutil.copyfileobj(file, copy, COPY_CHUNK_BYTES)
    return data
