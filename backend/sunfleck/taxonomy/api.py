"""Taxonomy API: search for genera and species, and read care profiles.

Reference data from the care dataset (data/care), shared by all households. Anyone signed in
can read it; nobody changes it through the API.
"""

from collections.abc import Iterable
from typing import Any, Literal

from django.db.models import Count, Q
from django.http import HttpRequest
from ninja import File, Query, Router, Schema
from ninja.files import UploadedFile
from ninja.security import django_auth
from pydantic import Field

from sunfleck.accounts.models import Role, User
from sunfleck.accounts.permissions import require_role
from sunfleck.core import limits
from sunfleck.core.errors import ApiError
from sunfleck.taxonomy import identify as identification
from sunfleck.taxonomy import suggest as suggestions
from sunfleck.taxonomy.models import (
    CareArchetype,
    Taxon,
    TaxonRank,
    translated,
    translated_names,
)
from sunfleck.taxonomy.selectors import (
    kinds_known_harmful,
    kinds_of,
    kinds_with_profile,
    search_taxa,
)

router = Router(tags=["taxonomy"], auth=django_auth)

Setting = Literal["indoor", "outdoor", "either"]
LetDry = Literal["keep_moist", "top_quarter", "top_third", "top_half", "mostly", "completely"]
HumidityLevel = Literal["low", "medium", "medium_high", "high"]
OutdoorExposure = Literal["full_sun", "part_shade", "shade"]

# --- Schemas ----------------------------------------------------------------------------------


class CareProfileRef(Schema):
    key: str
    name: str


class SeasonalDays(Schema):
    spring: int | None
    summer: int | None
    autumn: int | None
    winter: int | None


class WateringOut(Schema):
    interval_days: SeasonalDays = Field(
        description="Typical days between waterings; null: only in long dry spells, or not "
        "while dormant."
    )
    let_dry: LetDry


class LightOut(Schema):
    dli_min: float
    dli_ideal: float
    dli_max: float
    outdoor_exposure: list[OutdoorExposure]


class TemperatureOut(Schema):
    min: float
    ideal_min: float
    ideal_max: float
    max: float


class FertilizingOut(Schema):
    interval_days: int
    pause_months_north: list[int]
    strength: Literal["full", "half", "quarter"] | None = Field(
        default=None,
        description="How strong to mix a liquid feed, compared with its label, where the "
        "profile's sources say so.",
    )


class CareProfileSummaryOut(Schema):
    key: str
    name: str
    description: str
    setting: Setting
    genus_count: int
    example_names: list[str] = Field(
        default=[], description="A few plants with this profile, by their most common names."
    )


class KindOut(Schema):
    id: int
    scientific_name: str
    common_name: str | None


class CareProfileOut(Schema):
    key: str
    name: str
    description: str
    notes: str | None
    setting: Setting
    examples: list[str]
    watering: WateringOut
    light: LightOut
    humidity: HumidityLevel
    temperature_c: TemperatureOut
    fertilizing: FertilizingOut | None = Field(description="null: don't fertilize.")
    dormancy_months_north: list[int]
    status: Literal["draft", "reviewed"]
    sources: list[str]
    genera: list[str] = Field(description="The genera with this care profile.")
    kinds: list[KindOut] = Field(
        default=[],
        description="Those genera, and the species that have this profile unlike their genus.",
    )


class ToxicityOut(Schema):
    """Known toxicity to pets, as a source states it. None means unknown, never "safe"."""

    cats: bool = Field(description="Known to be toxic to cats.")
    dogs: bool = Field(description="Known to be toxic to dogs.")
    sources: list[str] = Field(description="The page of each source that says so.")
    note: str | None


class HarmToPeopleOut(Schema):
    """Known harm to people, as a source states it. None means unknown, never "safe"."""

    if_eaten: Literal["low", "medium", "high"] | None = Field(
        description="How serious it is if eaten; None when only touching it is known to harm."
    )
    skin: bool = Field(description="Touching it, or its sap, irritates skin or causes an allergy.")
    sources: list[str] = Field(description="The page of each source that says so.")
    note: str | None


class HarmfulKindsOut(Schema):
    """A genus's species known to be harmful, where nothing is known about the genus itself."""

    to_pets: list[KindOut]
    to_people: list[KindOut]


class CropStepOut(Schema):
    action: Literal["sow_indoors", "sow_outdoors", "plant_out"]
    after: Literal["last_frost", "first_frost"] = Field(description="The frost date it's timed by.")
    weeks: list[int] = Field(
        description="The first and last week, from the frost date (negative is before it).",
        min_length=2,
        max_length=2,
    )


class CropOut(Schema):
    """When to sow, plant out and harvest, from the site's typical frost dates."""

    steps: list[CropStepOut]
    harvest_days: list[int] | None = Field(
        description="Days from the last step to the first harvest, fewest and most; none for "
        "flowers.",
    )
    also_sow_outdoors: bool = Field(
        default=False,
        description="Sown indoors here, but it can also be sown straight in the garden, after "
        "the last frost.",
    )
    note: str | None


class SpeciesOut(Schema):
    id: int
    scientific_name: str
    rank: TaxonRank
    family: str
    common_name: str | None = Field(description="The most common name in your language.")
    common_names: list[str]
    synonyms: list[str] = Field(description="Older names.")
    note: str | None
    care_profile: CareProfileRef | None
    toxicity: ToxicityOut | None = None
    harmful_to_people: HarmToPeopleOut | None = None
    crop: CropOut | None = None
    harmful_kinds: HarmfulKindsOut | None = Field(
        default=None, description="Only when reading one genus, not in lists or searches."
    )
    kinds: list[KindOut] = Field(
        default=[],
        description="A genus's species in the guide. Only when reading one genus, not in lists "
        "or searches.",
    )


class SpeciesHitOut(SpeciesOut):
    matched_name: str | None = Field(
        description="The common or older name that matched, if it wasn't the scientific name."
    )


class IdentifyAvailableOut(Schema):
    available: bool = Field(description="Whether a plugin that identifies plants is on.")


class CareProfileSuggestionAvailableOut(Schema):
    available: bool = Field(description="Whether an AI plugin is on to suggest care profiles.")


class CareProfileSuggestionIn(Schema):
    name: str = Field(min_length=1, max_length=150, description="What the plant is called.")
    taxon_id: int | None = Field(default=None, description="Its genus or species, if known.")
    indoor: bool | None = Field(default=None, description="Whether it grows indoors.")


class CareProfileRefOut(Schema):
    key: str
    name: str


class CareProfileSuggestionOut(Schema):
    profile: CareProfileRefOut
    confidence: str = Field(description="high, medium or low.")
    reason: str
    attribution: str = Field(description="Which AI suggested it, shown with the suggestion.")


class CandidateOut(Schema):
    scientific_name: str
    score: float = Field(description="How likely it is, from 0 to 1.")
    family: str
    common_names: list[str]
    species: SpeciesOut | None = Field(
        description="The species in the care guide or, if it isn't there, its genus."
    )
    exact: bool = Field(description="Whether `species` is this species rather than its genus.")


class IdentificationOut(Schema):
    attribution: str = Field(description="Who identified it, to show with the results.")
    candidates: list[CandidateOut] = Field(description="Most likely first; may be empty.")
    remaining: int | None = Field(description="Identifications left today, if known.")


class SearchQuery(Schema):
    q: str = Field(min_length=1, max_length=100)
    limit: int = Field(default=20, ge=1, le=50)


# --- Conversions ------------------------------------------------------------------------------


def language(request: HttpRequest) -> str:
    """The signed-in person's language, for names and descriptions."""
    user = request.user
    return user.locale if isinstance(user, User) else "en"


def care_profile_ref(archetype: CareArchetype | None, lang: str) -> CareProfileRef | None:
    """A care profile's key and name. Also used by the plants API."""
    if archetype is None:
        return None
    return CareProfileRef(key=archetype.key, name=translated(archetype.name, lang))


def species_out(taxon: Taxon, lang: str) -> SpeciesOut:
    names = translated_names(taxon.common_names, lang)
    return SpeciesOut(
        id=taxon.pk,
        scientific_name=taxon.scientific_name,
        rank=TaxonRank(taxon.rank),
        family=taxon.family,
        common_name=names[0] if names else None,
        common_names=names,
        synonyms=taxon.synonyms,
        note=translated(taxon.note, lang) or None,
        care_profile=care_profile_ref(taxon.archetype, lang),
        toxicity=toxicity_out(taxon, lang),
        harmful_to_people=harm_to_people_out(taxon, lang),
        crop=crop_out(taxon, lang),
    )


def crop_out(taxon: Taxon, lang: str) -> CropOut | None:
    crop = taxon.crop
    if not crop:
        return None
    harvest = crop.get("harvest_days")
    return CropOut(
        steps=[
            CropStepOut(action=step["action"], after=step["after"], weeks=list(step["weeks"]))
            for step in crop["steps"]
        ],
        harvest_days=list(harvest) if harvest else None,
        also_sow_outdoors=bool(crop.get("also_sow_outdoors")),
        note=translated(crop.get("note", {}), lang) or None,
    )


def harm_to_people_out(taxon: Taxon, lang: str) -> HarmToPeopleOut | None:
    """Also used by the plants API."""
    harm = taxon.harmful_to_people
    if not harm:
        return None
    return HarmToPeopleOut(
        if_eaten=harm.get("if_eaten"),
        skin=harm.get("skin") is True,
        sources=list(harm.get("sources", [])),
        note=translated(harm.get("note", {}), lang) or None,
    )


def _kinds_out(taxa: Iterable[Taxon], lang: str) -> list[KindOut]:
    return [
        KindOut(
            id=taxon.pk,
            scientific_name=taxon.scientific_name,
            common_name=next(iter(translated_names(taxon.common_names, lang)), None),
        )
        for taxon in taxa
    ]


def harmful_kinds_out(taxon: Taxon, lang: str) -> HarmfulKindsOut | None:
    """Makes a query for a genus, so it's not for lists. Also used by the plants API."""
    to_pets, to_people = (_kinds_out(kinds, lang) for kinds in kinds_known_harmful(taxon))
    if not to_pets and not to_people:
        return None
    return HarmfulKindsOut(to_pets=to_pets, to_people=to_people)


def toxicity_out(taxon: Taxon, lang: str) -> ToxicityOut | None:
    """Also used by the plants API."""
    toxicity = taxon.toxicity
    if not toxicity:
        return None
    return ToxicityOut(
        cats=toxicity.get("cats") == "toxic",
        dogs=toxicity.get("dogs") == "toxic",
        sources=list(toxicity.get("sources", [])),
        note=translated(toxicity.get("note", {}), lang) or None,
    )


def _profile_out(archetype: CareArchetype, lang: str, kinds: list[Taxon]) -> CareProfileOut:
    profile: dict[str, Any] = archetype.profile
    return CareProfileOut(
        key=archetype.key,
        name=translated(profile["name"], lang),
        description=translated(profile["description"], lang),
        notes=translated(profile.get("notes", {}), lang) or None,
        setting=profile["setting"],
        examples=profile["examples"],
        watering=WateringOut(**profile["watering"]),
        light=LightOut(**{"outdoor_exposure": [], **profile["light"]}),
        humidity=profile["humidity"],
        temperature_c=TemperatureOut(**profile["temperature_c"]),
        fertilizing=FertilizingOut(**profile["fertilizing"]) if profile["fertilizing"] else None,
        dormancy_months_north=profile.get("dormancy_months_north", []),
        status=profile["status"],
        sources=profile["sources"],
        genera=[kind.scientific_name for kind in kinds if kind.rank == TaxonRank.GENUS],
        kinds=_kinds_out(kinds, lang),
    )


# --- Endpoints --------------------------------------------------------------------------------


@router.get("/species", response=list[SpeciesHitOut])
def search_species(request: HttpRequest, search: Query[SearchQuery]) -> list[SpeciesHitOut]:
    """Genera and species by scientific, older, or common name (in any language), best
    matches first. At least 2 characters; shorter searches find nothing."""
    require_role(request, Role.VIEWER)
    lang = language(request)
    return [
        SpeciesHitOut(**species_out(hit.taxon, lang).model_dump(), matched_name=hit.matched_name)
        for hit in search_taxa(search.q, search.limit)
    ]


@router.get("/species/{taxon_id}", response=SpeciesOut)
def get_species(request: HttpRequest, taxon_id: int) -> SpeciesOut:
    require_role(request, Role.VIEWER)
    taxon = Taxon.objects.select_related("archetype").filter(pk=taxon_id).first()
    if taxon is None:
        raise ApiError(404, "species_not_found", "This species isn't in the list.")
    lang = language(request)
    species = species_out(taxon, lang)
    species.harmful_kinds = harmful_kinds_out(taxon, lang)
    species.kinds = _kinds_out(kinds_of(taxon), lang)
    return species


@router.get("/care-profiles", response=list[CareProfileSummaryOut])
def list_care_profiles(request: HttpRequest) -> list[CareProfileSummaryOut]:
    """Every care profile, by name. A short, fixed-size list."""
    require_role(request, Role.VIEWER)
    lang = language(request)
    profiles = CareArchetype.objects.annotate(
        genus_count=Count("taxa", filter=Q(taxa__rank=TaxonRank.GENUS))
    )
    names = {
        taxon.scientific_name: next(
            iter(translated_names(taxon.common_names, lang)), taxon.scientific_name
        )
        for taxon in Taxon.objects.filter(
            scientific_name__in={name for each in profiles for name in each.profile["examples"]}
        )
    }
    summaries = [
        CareProfileSummaryOut(
            key=archetype.key,
            name=translated(archetype.name, lang),
            description=translated(archetype.profile["description"], lang),
            setting=archetype.profile["setting"],
            genus_count=archetype.genus_count,
            # Two genera can share a name, such as coneflowers.
            example_names=list(
                dict.fromkeys(names.get(name, name) for name in archetype.profile["examples"])
            )[:3],
        )
        for archetype in profiles
    ]
    return sorted(summaries, key=lambda summary: summary.name.lower())


@router.get("/care-profiles/{key}", response=CareProfileOut)
def get_care_profile(request: HttpRequest, key: str) -> CareProfileOut:
    require_role(request, Role.VIEWER)
    archetype = CareArchetype.objects.filter(key=key).first()
    if archetype is None:
        raise ApiError(404, "care_profile_not_found", "This care profile doesn't exist.")
    return _profile_out(archetype, language(request), kinds_with_profile(archetype))


@router.get("/care-profile-suggestions", response=CareProfileSuggestionAvailableOut)
def suggest_available(request: HttpRequest) -> CareProfileSuggestionAvailableOut:
    """Whether care profiles can be suggested with AI (an AI plugin is on)."""
    household = require_role(request, Role.VIEWER).household
    return CareProfileSuggestionAvailableOut(available=suggestions.available(household))


@router.post("/care-profile-suggestions", response=CareProfileSuggestionOut)
def suggest_care_profile(
    request: HttpRequest, data: CareProfileSuggestionIn
) -> CareProfileSuggestionOut:
    """Ask the household's AI plugin which built-in care profile fits a plant best, and why.

    Sends the plant's name, its species (if known) and whether it grows indoors, with the
    list of care profiles. The suggestion is only shown: choosing it is up to the person."""
    household = require_role(request, Role.GARDENER).household
    limits.per_member(request, "ai", limits.AI_PER_MINUTE)
    taxon = Taxon.objects.filter(pk=data.taxon_id).first() if data.taxon_id else None
    lang = language(request)
    found = suggestions.suggest(household, data.name, taxon, data.indoor, lang)
    return CareProfileSuggestionOut(
        profile=CareProfileRefOut(key=found.profile.key, name=translated(found.profile.name, lang)),
        confidence=found.confidence,
        reason=found.reason,
        attribution=found.attribution,
    )


@router.get("/identify", response=IdentifyAvailableOut)
def identify_available(request: HttpRequest) -> IdentifyAvailableOut:
    """Whether plants can be identified from photos (a plugin for it is on)."""
    household = require_role(request, Role.VIEWER).household
    return IdentifyAvailableOut(available=identification.available(household))


@router.post("/identify", response=IdentificationOut)
def identify(request: HttpRequest, photos: File[list[UploadedFile]]) -> IdentificationOut:
    """Identify a plant from 1 to 5 photos of it, through a plugin such as Pl@ntNet.

    The photos are sent without their metadata (such as where they were taken) and aren't
    kept by Sunfleck."""
    household = require_role(request, Role.GARDENER).household
    limits.per_member(request, "identify", limits.IDENTIFY_PER_MINUTE)
    lang = language(request)
    result = identification.identify(
        household, [(photo, photo.size or 0) for photo in photos], lang
    )
    return IdentificationOut(
        attribution=result.attribution,
        candidates=[
            CandidateOut(
                scientific_name=match.candidate.scientific_name,
                score=match.candidate.score,
                family=match.candidate.family,
                common_names=list(match.candidate.common_names),
                species=species_out(match.taxon, lang) if match.taxon else None,
                exact=match.exact,
            )
            for match in result.matches
        ],
        remaining=result.remaining,
    )
