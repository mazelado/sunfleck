"""Importing an export into a household that has no places or plants yet, e.g. when moving to
a new server or restoring a backup.

Accounts aren't created: care is credited to the members who already have an account in the
household (by email), and the others can be invited again. Secrets weren't exported, so
notification channels and plugins' API keys have to be set up again.
"""

import io
import uuid
import warnings
import zipfile
from dataclasses import dataclass, field
from typing import IO, Any
from zoneinfo import available_timezones

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.db import IntegrityError, models, transaction
from PIL import Image, UnidentifiedImageError
from pydantic import ValidationError as SchemaError

from sunfleck.accounts.models import Household, User
from sunfleck.ai.models import Conversation, Message
from sunfleck.care import services as care_services
from sunfleck.care.models import (
    CareEvent,
    CareSchedule,
    CareType,
    DoseUnit,
    Fertilizer,
    FertilizerForm,
    FindingResponse,
    ScheduleAdjustment,
    WarningDismissal,
)
from sunfleck.core.images import (
    IMAGE_MAX_EDGE,
    IMAGE_QUALITY,
    MAX_UPLOAD_BYTES,
    THUMBNAIL_MAX_EDGE,
    THUMBNAIL_QUALITY,
    ImageError,
    clean_webp,
)
from sunfleck.dataio import schema
from sunfleck.garden.models import Harvest, SeedPacket, Sowing
from sunfleck.places.models import LightSource, Location, Site
from sunfleck.plants.models import Flowering, Photo, Plant, PlantLight, Wish
from sunfleck.plugins import services as plugin_services
from sunfleck.plugins.registry import registry
from sunfleck.sensors.models import (
    CareReading,
    LocationSensor,
    LocationSensorDay,
    PlantSensor,
    SensorDay,
)
from sunfleck.taxonomy.models import CareArchetype, Taxon

MAX_DATA_BYTES = 200 * 1024 * 1024
PHOTO_FORMATS = {"WEBP", "JPEG", "PNG"}


class DataImportError(Exception):
    """The file can't be imported. `code` is stable and shown to API clients."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


@dataclass
class Summary:
    """What was imported, and what needs attention."""

    sites: int = 0
    plants: int = 0
    photos: int = 0
    care_events: int = 0
    # Members of the exported household without an account here, to invite again.
    members_to_invite: list[str] = field(default_factory=list)
    # Species and care profiles this server's care dataset doesn't have; left unset.
    unknown_species: list[str] = field(default_factory=list)
    unknown_care_profiles: list[str] = field(default_factory=list)
    # Plugins whose API keys (not exported) have to be entered again, or that aren't installed.
    plugins_needing_keys: list[str] = field(default_factory=list)
    plugins_not_installed: list[str] = field(default_factory=list)


def _invalid(where: str, problem: object) -> DataImportError:
    return DataImportError("invalid_export", f"{where}: {problem}")


def _check(instance: models.Model, where: str) -> None:
    """Check field values (choices, lengths, limits) as a form would; relations are set by the
    importer itself, and the database checks the rest."""
    relations = [f.name for f in instance._meta.concrete_fields if f.is_relation]
    try:
        instance.full_clean(exclude=relations, validate_unique=False, validate_constraints=False)
    except ValidationError as exc:
        raise _invalid(where, "; ".join(exc.messages)) from exc


class _Importer:
    def __init__(self, household: Household, archive: zipfile.ZipFile) -> None:
        self.household = household
        self.archive = archive
        self.names = set(archive.namelist())
        self.summary = Summary()
        self.saved_files: list[tuple[Any, str]] = []
        self.care_types: dict[int, CareType] = {}
        self.fertilizers: dict[int, Fertilizer] = {}
        self.builtin = {c.key: c for c in CareType.objects.filter(household__isnull=True)}
        self.locations: dict[int, Location] = {}
        self.lights: dict[int, LightSource] = {}
        self.members: dict[int, User] = {}
        self.plants: dict[int, Plant] = {}
        self.seeds: dict[int, SeedPacket] = {}

    # --- Lookups --------------------------------------------------------------------------

    def care_type(self, ref: schema.CareTypeRef, where: str) -> CareType:
        found = (
            self.builtin.get(ref.key)
            if ref.key
            else self.care_types.get(ref.ref)
            if ref.ref is not None
            else None
        )
        if found is None:
            raise _invalid(where, f"unknown care type {ref.key or ref.ref}")
        return found

    def fertilizer(self, ref: int | None, where: str) -> Fertilizer | None:
        if ref is None:
            return None
        found = self.fertilizers.get(ref)
        if found is None:
            raise _invalid(where, f"unknown fertilizer {ref}")
        return found

    # --- Parts ----------------------------------------------------------------------------

    def import_members(self, members: list[schema.Member]) -> None:
        here = {
            m.user.email.lower(): m.user for m in self.household.memberships.select_related("user")
        }
        for member in members:
            user = here.get(member.email.lower())
            if user:
                self.members[member.ref] = user
            else:
                self.summary.members_to_invite.append(member.email)

    def import_care_types(self, care_types: list[schema.CustomCareType]) -> None:
        for item in care_types:
            care_type = CareType(
                household=self.household,
                name=item.name,
                icon=item.icon,
                affects_prediction=item.affects_prediction,
                counts_as_watering=item.counts_as_watering,
            )
            _check(care_type, f"care type {item.name!r}")
            care_type.save()
            self.care_types[item.ref] = care_type

    def import_fertilizers(self, fertilizers: list[schema.Fertilizer]) -> None:
        for item in fertilizers:
            where = f"fertilizer {item.name!r}"
            fertilizer = Fertilizer(
                household=self.household,
                name=item.name,
                form=item.form,
                nitrogen=item.nitrogen,
                phosphorus=item.phosphorus,
                potassium=item.potassium,
                dose_amount=item.dose_amount,
                dose_unit=item.dose_unit,
                dose_water_litres=item.dose_water_litres,
                lasts_weeks=item.lasts_weeks,
                notes=item.notes,
                bottle_amount=item.bottle_amount,
                bottle_opened_on=item.bottle_opened_on if item.bottle_amount else None,
            )
            _check(fertilizer, where)
            try:
                care_services.check_fertilizer(
                    care_services.FertilizerData(
                        name=item.name,
                        form=FertilizerForm(item.form),
                        nitrogen=item.nitrogen,
                        phosphorus=item.phosphorus,
                        potassium=item.potassium,
                        dose_amount=item.dose_amount,
                        dose_unit=DoseUnit(item.dose_unit) if item.dose_unit else None,
                        dose_water_litres=item.dose_water_litres,
                        lasts_weeks=item.lasts_weeks,
                        bottle_amount=item.bottle_amount,
                    )
                )
            except care_services.CareError as exc:
                raise _invalid(where, exc) from exc
            fertilizer.save()
            self.fertilizers[item.ref] = fertilizer

    def import_sites(self, sites: list[schema.Site]) -> None:
        zones = available_timezones()
        for item in sites:
            if item.timezone not in zones:
                raise _invalid(f"site {item.name!r}", f"unknown time zone {item.timezone}")
            site = Site(
                household=self.household,
                name=item.name,
                latitude=item.latitude,
                longitude=item.longitude,
                timezone=item.timezone,
                last_frost=item.last_frost,
                first_frost=item.first_frost,
                frost_source=item.frost_source,
                frost_years=item.frost_years,
            )
            _check(site, f"site {item.name!r}")
            site.save()
            self.summary.sites += 1
            for loc in item.locations:
                location = Location(
                    site=site,
                    name=loc.name,
                    kind=loc.kind,
                    temperature_min_c=loc.temperature_min_c,
                    temperature_max_c=loc.temperature_max_c,
                    humidity=loc.humidity,
                    exposure=loc.exposure,
                    bed_type=loc.bed_type,
                    bed_width_cm=loc.bed_width_cm,
                    bed_length_cm=loc.bed_length_cm,
                )
                _check(location, f"location {loc.name!r}")
                location.save()
                self.locations[loc.ref] = location
                for light_item in loc.light_sources:
                    light = LightSource(
                        location=location,
                        kind=light_item.kind,
                        name=light_item.name,
                        direction=light_item.direction,
                        ppfd=light_item.ppfd,
                        ppfd_distance_cm=light_item.ppfd_distance_cm,
                        on_time=light_item.on_time,
                        off_time=light_item.off_time,
                        enabled=light_item.enabled,
                    )
                    _check(light, f"light {light_item.name!r}")
                    light.save()
                    self.lights[light_item.ref] = light
                for sensor_item in loc.sensors:
                    where = f"sensor of {loc.name!r}"
                    self.import_sensor(
                        LocationSensor(location=location), LocationSensorDay, sensor_item, where
                    )

    def read_photo(self, name: str, where: str) -> bytes:
        if name not in self.names:
            raise _invalid(where, f"{name} is missing")
        if self.archive.getinfo(name).file_size > MAX_UPLOAD_BYTES:
            raise _invalid(where, f"{name} is too large")
        content = self.archive.read(name)
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            try:
                with Image.open(io.BytesIO(content)) as image:
                    image_format = image.format
                    image.verify()
            except (Image.DecompressionBombWarning, Image.DecompressionBombError) as exc:
                raise _invalid(where, f"{name} has too many pixels") from exc
            except (UnidentifiedImageError, OSError) as exc:
                raise _invalid(where, f"{name} isn't an image") from exc
        if image_format not in PHOTO_FORMATS:
            raise _invalid(where, f"{name} isn't a WebP, JPEG or PNG image")
        return content

    def delete_saved_files(self) -> None:
        for storage, name in self.saved_files:
            storage.delete(name)

    def save_file(self, file_field: Any, name: str, content: bytes) -> None:
        file_field.save(name, ContentFile(content), save=False)
        self.saved_files.append((file_field.storage, file_field.name))

    def import_photos(self, plant: Plant, item: schema.Plant) -> None:
        for photo_item in item.photos:
            where = f"photo of {item.nickname!r}"
            photo = Photo(
                plant=plant,
                width=photo_item.width,
                height=photo_item.height,
                taken_at=photo_item.taken_at,
                caption=photo_item.caption,
                # The thumbnail in the export already shows the crop.
                crop_x=photo_item.crop_x,
                crop_y=photo_item.crop_y,
                crop_width=photo_item.crop_width,
                crop_height=photo_item.crop_height,
            )
            name = uuid.uuid4().hex
            for field_name, path, suffix, max_edge, quality in (
                ("image", photo_item.image, "", IMAGE_MAX_EDGE, IMAGE_QUALITY),
                (
                    "thumbnail",
                    photo_item.thumbnail,
                    "-thumbnail",
                    THUMBNAIL_MAX_EDGE,
                    THUMBNAIL_QUALITY,
                ),
            ):
                # Stored as uploads are: a WebP without metadata (such as where it was taken),
                # named by Sunfleck, whatever the archive called it.
                try:
                    stored = clean_webp(self.read_photo(path, where), max_edge, quality)
                except ImageError as exc:
                    raise _invalid(where, f"{path}: {exc}") from exc
                self.save_file(getattr(photo, field_name), f"{name}{suffix}.webp", stored.data)
                if field_name == "image":
                    photo.width, photo.height = stored.width, stored.height
            photo.save()
            self.summary.photos += 1
            if photo_item.ref == item.cover_photo:
                plant.cover_photo = photo
                plant.save(update_fields=["cover_photo"])

    def link_parents(self, items: list[schema.Plant]) -> None:
        """Link plants to the ones they were grown from, once all are imported (a parent can
        come after its offspring)."""
        for item in items:
            if item.parent is None:
                continue
            parent = self.plants.get(item.parent)
            if parent is None:
                raise _invalid(f"plant {item.nickname!r}", f"unknown parent {item.parent}")
            Plant.objects.filter(pk=self.plants[item.ref].pk).update(parent=parent)

    def import_plant(self, item: schema.Plant) -> None:
        where = f"plant {item.nickname!r}"
        taxon = None
        if item.species:
            taxon = Taxon.objects.filter(scientific_name=item.species).first()
            if taxon is None:
                self.summary.unknown_species.append(item.species)
        care_profile = None
        if item.care_profile:
            care_profile = CareArchetype.objects.filter(key=item.care_profile).first()
            if care_profile is None:
                self.summary.unknown_care_profiles.append(item.care_profile)
        if item.location is not None and item.location not in self.locations:
            raise _invalid(where, f"unknown location {item.location}")
        plant = Plant(
            household=self.household,
            location=self.locations.get(item.location) if item.location is not None else None,
            nickname=item.nickname,
            taxon=taxon,
            care_profile=care_profile,
            status=item.status,
            status_since=item.status_since,
            took_on=item.took_on,
            first_weeks_tips=item.first_weeks_tips,
            loss_cause=item.loss_cause,
            container_diameter_cm=item.container_diameter_cm,
            container_height_cm=item.container_height_cm,
            container_material=item.container_material,
            soil_type=item.soil_type,
            pot_changed_at=item.pot_changed_at,
            acquired_on=item.acquired_on,
            notes=item.notes,
            sitter_note=item.sitter_note,
            propagation_method=item.propagation_method,
        )
        _check(plant, where)
        plant.save()
        Plant.objects.filter(pk=plant.pk).update(created_at=item.created_at)
        self.plants[item.ref] = plant
        self.summary.plants += 1

        for link in item.lights:
            light = self.lights.get(link.light_source)
            if light is None or light.location_id != plant.location_id:
                raise _invalid(where, f"unknown light {link.light_source}")
            PlantLight.objects.create(plant=plant, light_source=light, distance_cm=link.distance_cm)

        self.import_photos(plant, item)

        events = []
        for event_item in item.care_events:
            event = CareEvent(
                plant=plant,
                care_type=self.care_type(event_item.care_type, where),
                performed_at=event_item.performed_at,
                performed_by=self.members.get(event_item.performed_by)
                if event_item.performed_by is not None
                else None,
                sitter_name=event_item.sitter_name,
                client_id=event_item.client_id,
                notes=event_item.notes,
                feedback=event_item.feedback,
                amount_ml=event_item.amount_ml,
                fertilizer=self.fertilizer(event_item.fertilizer, where),
                strength=event_item.strength,
                skipped=event_item.skipped,
                estimated=event_item.estimated,
            )
            _check(event, f"care of {item.nickname!r}")
            events.append(event)
        # In bulk: plugins aren't told about care logged long ago.
        CareEvent.objects.bulk_create(events)
        self.summary.care_events += len(events)
        readings = []
        for event, event_item in zip(events, item.care_events, strict=True):
            for reading_item in event_item.readings:
                reading = CareReading(
                    event=event,
                    kind=reading_item.kind,
                    value=reading_item.value,
                    measured_at=reading_item.measured_at,
                )
                _check(reading, f"reading kept with care of {item.nickname!r}")
                readings.append(reading)
        CareReading.objects.bulk_create(readings)

        for harvest_item in item.harvests:
            harvest = Harvest(
                plant=plant,
                harvested_on=harvest_item.harvested_on,
                amount=harvest_item.amount,
                unit=harvest_item.unit,
                notes=harvest_item.notes,
                logged_by=self.members.get(harvest_item.logged_by)
                if harvest_item.logged_by is not None
                else None,
            )
            _check(harvest, f"harvest of {item.nickname!r}")
            harvest.save()

        for flowering_item in item.flowerings:
            flowering = Flowering(
                plant=plant,
                started_on=flowering_item.started_on,
                ended_on=flowering_item.ended_on,
                confirmed_on=flowering_item.confirmed_on,
                notes=flowering_item.notes,
                logged_by=self.members.get(flowering_item.logged_by)
                if flowering_item.logged_by is not None
                else None,
            )
            _check(flowering, f"flowering of {item.nickname!r}")
            flowering.save()

        for aside in item.warnings_put_aside:
            dismissal = WarningDismissal(
                plant=plant, kind=aside.kind, dismissed_on=aside.dismissed_on
            )
            _check(dismissal, f"warning put aside for {item.nickname!r}")
            dismissal.save()

        for response_item in item.finding_responses:
            response = FindingResponse(
                plant=plant,
                code=response_item.code,
                kind=response_item.kind,
                on=response_item.on,
                note=response_item.note,
            )
            _check(response, f"response to a finding for {item.nickname!r}")
            response.save()

        for conversation_item in item.conversations:
            self.import_conversation(plant, conversation_item)

        for sensor_item in item.sensors:
            self.import_sensor(
                PlantSensor(plant=plant, calibrated_since=sensor_item.calibrated_since),
                SensorDay,
                sensor_item,
                f"sensor of {plant.nickname!r}",
            )

        for schedule_item in item.schedules:
            schedule = CareSchedule(
                plant=plant,
                care_type=self.care_type(schedule_item.care_type, where),
                mode=schedule_item.mode,
                fixed_interval_days=schedule_item.fixed_interval_days,
                origin=schedule_item.origin,
                enabled=schedule_item.enabled,
                started_on=schedule_item.started_on,
                snoozed_until=schedule_item.snoozed_until,
                routine_multiplier=schedule_item.routine_multiplier,
                routine_set_on=schedule_item.routine_set_on,
                # Recalculated when first read, from the imported care history.
                calculated_on=None,
            )
            _check(schedule, f"schedule of {item.nickname!r}")
            schedule.save()
            adjustments = [
                ScheduleAdjustment(
                    schedule=schedule,
                    calculated_at=prediction.calculated_at,
                    interval_days=prediction.interval_days,
                    next_due=prediction.next_due,
                    factors=prediction.factors,
                )
                for prediction in schedule_item.predictions
            ]
            for adjustment in adjustments:
                _check(adjustment, f"past prediction for {item.nickname!r}")
            ScheduleAdjustment.objects.bulk_create(adjustments)

    def import_conversation(self, plant: Plant, item: schema.Conversation) -> None:
        where = f"conversation about {plant.nickname!r}"
        conversation = Conversation(
            plant=plant,
            title=item.title,
            started_by=self.member(item.started_by),
            updated_at=item.updated_at,
        )
        _check(conversation, where)
        conversation.save()
        Conversation.objects.filter(pk=conversation.pk).update(created_at=item.created_at)
        messages = []
        for message_item in item.messages:
            message = Message(
                conversation=conversation,
                role=message_item.role,
                text=message_item.text,
                asked_by=self.member(message_item.asked_by),
                attribution=message_item.attribution,
                created_at=message_item.created_at,
            )
            _check(message, where)
            messages.append(message)
        Message.objects.bulk_create(messages)

    def import_sensor[D: (SensorDay, LocationSensorDay)](
        self,
        sensor: PlantSensor | LocationSensor,
        day_model: type[D],
        item: schema.LocationSensor,
        where: str,
    ) -> None:
        """Fill in and save a plant's or a room's new `sensor`, with its days."""
        # The sensor's id is the plugin's own: with the same source (e.g. the same Home
        # Assistant), it keeps working; otherwise the plugin won't find it when reading.
        sensor.kind = item.kind
        sensor.plugin_id = item.plugin_id
        sensor.sensor_id = item.sensor_id
        sensor.name = item.name
        sensor.value = item.value
        sensor.measured_at = item.measured_at
        _check(sensor, where)
        sensor.save()
        type(sensor)._default_manager.filter(pk=sensor.pk).update(created_at=item.created_at)
        days = [day_model(sensor_id=sensor.pk, **day.model_dump()) for day in item.days]
        for day in days:
            _check(day, where)
        day_model._default_manager.bulk_create(days)

    def member(self, ref: int | None) -> User | None:
        return self.members.get(ref) if ref is not None else None

    def import_plugins(self, plugins: list[schema.PluginSettings]) -> None:
        for item in plugins:
            info = registry.plugins.get(item.id)
            if info is None:
                if item.enabled:
                    self.summary.plugins_not_installed.append(item.id)
                continue
            try:
                plugin_services.update(self.household, item.id, item.enabled, item.settings)
            except plugin_services.PluginError:
                # Settings from another version of the plugin: keep its defaults.
                plugin_services.update(self.household, item.id, item.enabled, {})
            if item.enabled and plugin_services.secret_fields(info.settings_schema):
                self.summary.plugins_needing_keys.append(info.name)

    def species(self, scientific_name: str | None) -> Taxon | None:
        """The species with this name; None, noted as unknown, if it isn't in the dataset."""
        if not scientific_name:
            return None
        taxon = Taxon.objects.filter(scientific_name=scientific_name).first()
        if taxon is None and scientific_name not in self.summary.unknown_species:
            self.summary.unknown_species.append(scientific_name)
        return taxon

    def import_wishlist(self, wishlist: list[schema.Wish]) -> None:
        for item in wishlist:
            wish = Wish(
                household=self.household,
                taxon=self.species(item.species),
                name=item.name,
                link=item.link,
                notes=item.notes,
            )
            _check(wish, f"wish {item.name!r}")
            wish.save()

    def import_seeds(self, seeds: list[schema.Seed]) -> None:
        for item in seeds:
            taxon = self.species(item.species)
            packet = SeedPacket(
                household=self.household,
                taxon=taxon,
                name=item.name,
                variety=item.variety,
                quantity=item.quantity,
                sow_by=item.sow_by,
                notes=item.notes,
            )
            _check(packet, f"seeds {item.name!r}")
            packet.save()
            if item.ref is not None:
                self.seeds[item.ref] = packet

    def import_sowings(self, items: list[schema.Plant]) -> None:
        """Each plant's sowing, once the seeds it refers to are imported."""
        for item in items:
            if item.sowing is None:
                continue
            where = f"sowing of {item.nickname!r}"
            seed = None
            if item.sowing.seed is not None:
                seed = self.seeds.get(item.sowing.seed)
                if seed is None:
                    raise _invalid(where, f"unknown seeds {item.sowing.seed}")
            sowing = Sowing(
                plant=self.plants[item.ref],
                seed=seed,
                sown_on=item.sowing.sown_on,
                indoors=item.sowing.indoors,
                came_up_on=item.sowing.came_up_on,
                hardening_from=item.sowing.hardening_from,
                planted_out_on=item.sowing.planted_out_on,
            )
            _check(sowing, where)
            sowing.save()

    def run(self, data: schema.Export) -> Summary:
        self.household.name = data.household
        self.household.garden = data.garden
        self.household.collection = data.collection
        self.household.learn_water_amounts = data.learn_water_amounts
        _check(self.household, "household")
        self.household.save(
            update_fields=["name", "garden", "collection", "learn_water_amounts", "updated_at"]
        )
        self.import_members(data.members)
        self.import_care_types(data.care_types)
        self.import_fertilizers(data.fertilizers)
        self.import_sites(data.sites)
        for plant in data.plants:
            self.import_plant(plant)
        self.link_parents(data.plants)
        self.import_seeds(data.seeds)
        self.import_sowings(data.plants)
        self.import_wishlist(data.wishlist)
        self.import_plugins(data.plugins)
        return self.summary


def read(file: IO[bytes]) -> tuple[zipfile.ZipFile, schema.Export]:
    """Open an export and read its data.

    Raises:
        DataImportError: If it isn't a Sunfleck export this version can read.
    """
    try:
        archive = zipfile.ZipFile(file)
        info = archive.getinfo(schema.DATA_FILE)
    except (zipfile.BadZipFile, KeyError) as exc:
        raise DataImportError("not_an_export", "This file isn't a Sunfleck export.") from exc
    if info.file_size > MAX_DATA_BYTES:
        raise DataImportError("not_an_export", "This file isn't a Sunfleck export.")
    try:
        data = schema.Export.model_validate_json(archive.read(schema.DATA_FILE))
    except SchemaError as exc:
        error = exc.errors()[0]
        where = ".".join(str(part) for part in error["loc"])
        raise _invalid(where, error["msg"]) from exc
    if data.format_version > schema.FORMAT_VERSION:
        raise DataImportError(
            "export_too_new", "This export is from a newer version of Sunfleck. Update first."
        )
    return archive, data


def is_empty(household: Household) -> bool:
    return not (
        household.sites.exists()
        or household.plants.exists()
        or household.seeds.exists()
        or household.wishlist.exists()
        or CareType.objects.filter(household=household).exists()
        or household.fertilizers.exists()
    )


def import_into(household: Household, file: IO[bytes]) -> Summary:
    """Import an export into the household, which must have no places, plants or care types
    of its own yet. Nothing is imported if anything in the file is wrong.

    Raises:
        DataImportError: If the household isn't empty, or the file isn't a valid export.
    """
    not_empty = DataImportError(
        "household_not_empty",
        "Exports can only be imported into a household without places or plants yet.",
    )
    if not is_empty(household):  # before reading the file, to say so at once
        raise not_empty
    archive, data = read(file)
    importer = _Importer(household, archive)
    try:
        with transaction.atomic():
            # Again, with the household locked: of two imports started together, the second
            # waits here for the first, and then finds the household no longer empty.
            Household.objects.select_for_update().filter(pk=household.pk).first()
            if not is_empty(household):
                raise not_empty
            return importer.run(data)
    except IntegrityError as exc:
        importer.delete_saved_files()
        raise _invalid("export", exc) from exc
    except BaseException:
        importer.delete_saved_files()
        raise
