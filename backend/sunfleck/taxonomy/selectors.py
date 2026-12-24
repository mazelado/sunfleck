"""Read queries for plant names and care profiles."""

from dataclasses import dataclass

from sunfleck.prediction.symptoms import Symptom, symptoms_from
from sunfleck.taxonomy.models import CareArchetype, CareDataset, Taxon, TaxonRank, fold

MIN_QUERY_LENGTH = 2


@dataclass(frozen=True)
class SearchHit:
    taxon: Taxon
    # The name that matched best, when it isn't the scientific name: a common or older name.
    matched_name: str | None


def _score(name: str, query: str) -> int | None:
    """How well `name` matches `query` (folded): 0 exactly, 1 at its start, 2 at a word's start,
    3 inside."""
    name = fold(name)
    if name == query:
        return 0
    if name.startswith(query):
        return 1
    if any(word.startswith(query) for word in name.replace("-", " ").split()):
        return 2
    return 3 if query in name else None


def search_taxa(query: str, limit: int = 20) -> list[SearchHit]:
    """Genera and species whose scientific, older, or common name (in any language) matches
    `query`, best matches first. Case and accents don't matter."""
    query = " ".join(fold(query).split())
    if len(query) < MIN_QUERY_LENGTH:
        return []
    ranked = []
    for taxon in Taxon.objects.select_related("archetype").filter(search_text__contains=query):
        scored = [
            (score, name)
            for name in taxon.all_names()
            if (score := _score(name, query)) is not None
        ]
        if not scored:  # matched across two names in search_text; not a real match
            continue
        score, name = min(scored, key=lambda pair: (pair[0], len(pair[1])))
        ranked.append((score, len(name), taxon.scientific_name, taxon, name))
    ranked.sort(key=lambda row: row[:3])
    return [
        SearchHit(taxon, None if name == taxon.scientific_name else name)
        for *_, taxon, name in ranked[:limit]
    ]


def kinds_of(taxon: Taxon) -> list[Taxon]:
    """A genus's species in the dataset; none for a species."""
    if taxon.rank != TaxonRank.GENUS:
        return []
    return list(Taxon.objects.filter(genus=taxon.genus, rank=TaxonRank.SPECIES))


def kinds_with_profile(archetype: CareArchetype) -> list[Taxon]:
    """The genera with a care profile, and the species that have it though their genus doesn't
    (rosemary, in Salvia): naming a genus's other species too would only repeat it."""
    taxa = list(archetype.taxa.all())
    genera = {taxon.genus for taxon in taxa if taxon.rank == TaxonRank.GENUS}
    return [taxon for taxon in taxa if taxon.rank == TaxonRank.GENUS or taxon.genus not in genera]


def kinds_known_harmful(taxon: Taxon) -> tuple[list[Taxon], list[Taxon]]:
    """For a genus the dataset doesn't call toxic itself: its species known to be toxic to pets,
    and those known to harm people. A source about one species says nothing about the others, so
    the genus isn't flagged, but "not known" alone would hide what is known."""
    if taxon.rank != TaxonRank.GENUS or (taxon.toxicity and taxon.harmful_to_people):
        return [], []
    species = kinds_of(taxon)
    return (
        [] if taxon.toxicity else [each for each in species if each.toxicity],
        [] if taxon.harmful_to_people else [each for each in species if each.harmful_to_people],
    )


@dataclass(frozen=True)
class SeedlingRules:
    """The rules for raising seedlings indoors and planting them out (seedlings.yaml in the
    care dataset), the same for every crop sown indoors. Ranges are (fewest, most)."""

    # The light seedlings need (mol/m²/day), and the grow light suggested when there's less.
    dli: float
    grow_light_hours: tuple[int, int]
    grow_light_distance_cm: tuple[int, int]
    # Hardening off: how many days before planting out, and the hours outside on its first and
    # last days.
    hardening_days: int
    first_hours_outside: tuple[int, int]
    last_hours_outside: tuple[int, int]
    # Crops planted out after the last frost wait for nights at least this warm (°C).
    warm_night_min_c: float
    # How long seeds usually take to come up, for crops without their own.
    germination_days: tuple[int, int]


def seedling_rules() -> SeedlingRules | None:
    """The loaded dataset's rules for seedlings; None if no dataset is loaded."""
    dataset = CareDataset.objects.first()
    if dataset is None or not dataset.seedlings:
        return None
    data = dataset.seedlings
    light, hardening = data["light"], data["hardening_off"]
    return SeedlingRules(
        dli=float(light["dli"]),
        grow_light_hours=_pair(light["grow_light_hours"]),
        grow_light_distance_cm=_pair(light["grow_light_distance_cm"]),
        hardening_days=hardening["days"],
        first_hours_outside=_pair(hardening["first_hours_outside"]),
        last_hours_outside=_pair(hardening["last_hours_outside"]),
        warm_night_min_c=float(data["warm_nights"]["min_c"]),
        germination_days=_pair(data["germination"]["days"]),
    )


def _pair(values: list[int]) -> tuple[int, int]:
    return values[0], values[1]


def symptom_guide() -> list[Symptom]:
    """The loaded dataset's symptom guide (symptoms.yaml), in its order; empty if none."""
    dataset = CareDataset.objects.first()
    return symptoms_from(dataset.symptoms) if dataset else []
