"""Plants, the light that reaches each of them, their photos, and when they flowered.

All measurements are stored in metric units (cm); the app converts them for display.
"""

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import F, Q
from django.utils.translation import gettext_lazy as _

from sunfleck.accounts.models import Household, User
from sunfleck.core import images
from sunfleck.places.models import LightSource, Location
from sunfleck.taxonomy.models import CareArchetype, Taxon


class PlantStatus(models.TextChoices):
    ACTIVE = "active", _("Active")
    DORMANT = "dormant", _("Dormant")
    # A cutting, division or seedling that hasn't taken yet.
    PROPAGATING = "propagating", _("Propagating")
    GIFTED = "gifted", _("Given away")
    DECEASED = "deceased", _("Died")


# Plants that are looked after: they get care, schedules and reminders.
CARED_FOR = [PlantStatus.ACTIVE, PlantStatus.DORMANT, PlantStatus.PROPAGATING]


class PropagationMethod(models.TextChoices):
    """How a plant was grown from another one."""

    CUTTING = "cutting", _("Cutting")
    DIVISION = "division", _("Division")
    OFFSET = "offset", _("Offset or pup")
    SEED = "seed", _("Seed")
    LAYERING = "layering", _("Layering")
    OTHER = "other", _("Other")


class ContainerMaterial(models.TextChoices):
    """What the plant grows in. Porous pots (terracotta, fabric) dry out faster."""

    PLASTIC = "plastic", _("Plastic")
    TERRACOTTA = "terracotta", _("Terracotta")
    GLAZED_CERAMIC = "glazed_ceramic", _("Glazed ceramic")
    FABRIC = "fabric", _("Fabric")
    METAL = "metal", _("Metal")
    WOOD = "wood", _("Wood")
    OTHER = "other", _("Other")
    IN_GROUND = "in_ground", _("In the ground")


class LossCause(models.TextChoices):
    """What the household thinks a plant died of (since 2.4): for themselves, never a verdict."""

    NOT_SURE = "not_sure", _("Not sure")
    TOO_MUCH_WATER = "too_much_water", _("Too much water")
    TOO_LITTLE_WATER = "too_little_water", _("Too little water")
    LIGHT = "light", _("Light")
    COLD_OR_HEAT = "cold_or_heat", _("Cold or heat")
    PESTS_OR_DISEASE = "pests_or_disease", _("Pests or disease")
    OLD_AGE = "old_age", _("Old age")
    ACCIDENT = "accident", _("An accident")
    OTHER = "other", _("Other")


class SoilType(models.TextChoices):
    POTTING_MIX = "potting_mix", _("Potting mix")
    AROID_MIX = "aroid_mix", _("Chunky aroid mix")
    CACTUS_MIX = "cactus_mix", _("Cactus and succulent mix")
    ORCHID_BARK = "orchid_bark", _("Orchid bark")
    SPHAGNUM = "sphagnum", _("Sphagnum moss")
    SEMI_HYDRO = "semi_hydro", _("Semi-hydro (LECA, pon)")
    WATER = "water", _("Water")
    GARDEN_SOIL = "garden_soil", _("Garden soil")
    OTHER = "other", _("Other")


class Plant(models.Model):
    """An individual plant."""

    household = models.ForeignKey(Household, on_delete=models.CASCADE, related_name="plants")
    # Deleting a location keeps its plants; they just have no location until they're moved.
    location = models.ForeignKey(
        Location, on_delete=models.SET_NULL, null=True, blank=True, related_name="plants"
    )
    nickname = models.CharField(_("name"), max_length=100)
    taxon = models.ForeignKey(
        Taxon,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="plants",
        verbose_name=_("species"),
    )
    # The care profile chosen for this plant; without one, its species' profile applies.
    care_profile = models.ForeignKey(
        CareArchetype,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="plants",
        verbose_name=_("care profile"),
    )
    status = models.CharField(
        _("status"), max_length=16, choices=PlantStatus.choices, default=PlantStatus.ACTIVE
    )
    # The day its status last changed (given away, died, ...), where it grows. None if it
    # hasn't changed since it was added, or not since before 2.2, which didn't keep it.
    status_since = models.DateField(_("since"), null=True, blank=True)
    # For a plant that died: what the household thinks happened, if they want to say (2.4).
    loss_cause = models.CharField(
        _("what happened"), max_length=16, choices=LossCause.choices, blank=True
    )
    container_diameter_cm = models.PositiveIntegerField(
        _("pot diameter (cm)"),
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(500)],
    )
    container_height_cm = models.PositiveIntegerField(
        _("pot height (cm)"),
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(500)],
    )
    container_material = models.CharField(
        _("pot material"), max_length=16, choices=ContainerMaterial.choices, blank=True
    )
    soil_type = models.CharField(_("soil"), max_length=16, choices=SoilType.choices, blank=True)
    # When its pot (or the bed it grows in) was last changed for another by editing the plant:
    # water given before then says nothing about this one. Logged repotting has its own date.
    pot_changed_at = models.DateTimeField(_("pot changed at"), null=True, blank=True)
    acquired_on = models.DateField(_("acquired on"), null=True, blank=True)
    # Lineage: the plant this one was grown from, and how. Deleting the parent keeps the
    # method ("a cutting"), so it isn't mistaken for a bought plant.
    parent = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="offspring",
        verbose_name=_("grown from"),
    )
    propagation_method = models.CharField(
        _("how it was grown"), max_length=16, choices=PropagationMethod.choices, blank=True
    )
    # The day it took: when it went from Propagating to Active or Dormant (since 2.6). None
    # while it's propagating, if it never was, or if it took before 2.6.
    took_on = models.DateField(_("took on"), null=True, blank=True)
    notes = models.TextField(_("notes"), blank=True)
    # Whether its page shows the first-weeks tips (since 2.3): set when it's added from the
    # form, having just arrived, and cleared when they're closed for good. False for plants
    # grown at home, imported, or from before 2.3.
    first_weeks_tips = models.BooleanField(_("tips for its first weeks"), default=False)
    # For a plant sitter, on their page: "Water from the bottom", "the one on the left".
    sitter_note = models.CharField(_("note for a plant sitter"), max_length=500, blank=True)
    cover_photo = models.ForeignKey(
        "Photo", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    light_sources = models.ManyToManyField(
        LightSource, through="PlantLight", related_name="plants", blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _("plant")
        verbose_name_plural = _("plants")
        ordering = ["nickname", "id"]

    def __str__(self) -> str:
        return self.nickname

    @property
    def effective_care_profile(self) -> CareArchetype | None:
        """The chosen care profile, else the species' profile."""
        return self.care_profile or (self.taxon.archetype if self.taxon else None)


class PlantLight(models.Model):
    """A window or grow light that reaches a plant.

    The light source belongs to the plant's location and can reach several plants; how far
    each plant is from a window is stored here.
    """

    plant = models.ForeignKey(Plant, on_delete=models.CASCADE, related_name="light_links")
    light_source = models.ForeignKey(
        LightSource, on_delete=models.CASCADE, related_name="plant_links"
    )
    # How far the plant is from the window, or below the grow light.
    distance_cm = models.PositiveIntegerField(
        _("distance from the light (cm)"),
        null=True,
        blank=True,
        validators=[MaxValueValidator(10_000)],
    )

    class Meta:
        verbose_name = _("light reaching a plant")
        verbose_name_plural = _("light reaching plants")
        ordering = ["light_source__kind", "light_source_id"]
        constraints = [
            models.UniqueConstraint(
                fields=["plant", "light_source"], name="plant_light_unique_per_plant"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.light_source} → {self.plant}"


def photo_path(photo: "Photo", filename: str) -> str:
    """Store each household's photos in its own folder: photos/<household id>/<file>."""
    return f"photos/{photo.plant.household_id}/{filename}"


class Photo(models.Model):
    """A photo of a plant, resized, with its metadata (EXIF) removed.

    Photos are private to the household, so they're served through the API with a permission
    check rather than as public media files.
    """

    plant = models.ForeignKey(Plant, on_delete=models.CASCADE, related_name="photos")
    image = models.ImageField(_("image"), upload_to=photo_path)
    thumbnail = models.ImageField(_("thumbnail"), upload_to=photo_path)
    width = models.PositiveIntegerField()
    height = models.PositiveIntegerField()
    taken_at = models.DateTimeField(_("taken at"))
    caption = models.CharField(_("caption"), max_length=200, blank=True)
    # The part of the photo its thumbnail (and the plant's cover) shows, as fractions of its
    # width and height; all of it when not set. The photo itself is always kept whole.
    crop_x = models.FloatField(null=True, blank=True)
    crop_y = models.FloatField(null=True, blank=True)
    crop_width = models.FloatField(null=True, blank=True)
    crop_height = models.FloatField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _("photo")
        verbose_name_plural = _("photos")
        ordering = ["-taken_at", "-id"]

    def __str__(self) -> str:
        return self.caption or f"{self.plant} ({self.taken_at:%Y-%m-%d})"

    @property
    def crop(self) -> images.Crop | None:
        if self.crop_x is None or self.crop_y is None:
            return None
        if self.crop_width is None or self.crop_height is None:
            return None
        return images.Crop(self.crop_x, self.crop_y, self.crop_width, self.crop_height)


class Flowering(models.Model):
    """A time a plant was in flower: from the day it started, to the day it ended (empty while
    it's in flower). Something the plant does, not care given to it (the Xerochrysum plan)."""

    plant = models.ForeignKey(Plant, on_delete=models.CASCADE, related_name="flowerings")
    started_on = models.DateField(_("in flower from"))
    ended_on = models.DateField(_("finished flowering on"), null=True, blank=True)
    # The day someone last said it's still in flower, so the page asks again only 12 weeks on.
    confirmed_on = models.DateField(_("still in flower on"), null=True, blank=True)
    notes = models.TextField(_("notes"), blank=True)
    logged_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _("flowering")
        verbose_name_plural = _("flowerings")
        ordering = ["-started_on", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(ended_on__isnull=True) | Q(ended_on__gte=F("started_on")),
                name="flowering_ends_after_it_starts",
            ),
            # At most one period still open per plant.
            models.UniqueConstraint(
                fields=["plant"],
                condition=Q(ended_on__isnull=True),
                name="flowering_one_open_per_plant",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.plant} · {self.started_on}"


class Wish(models.Model):
    """A plant the household would like to have."""

    household = models.ForeignKey(Household, on_delete=models.CASCADE, related_name="wishlist")
    name = models.CharField(_("name"), max_length=100)
    taxon = models.ForeignKey(
        Taxon,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name=_("species"),
    )
    # Where to get it, e.g. a shop's page.
    link = models.URLField(_("link"), max_length=500, blank=True)
    notes = models.TextField(_("notes"), blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _("wish")
        verbose_name_plural = _("wishlist")
        ordering = ["name", "id"]

    def __str__(self) -> str:
        return self.name
