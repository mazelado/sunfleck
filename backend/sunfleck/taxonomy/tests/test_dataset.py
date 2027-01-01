from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
import yaml
from django.conf import settings

from sunfleck.taxonomy.dataset import DatasetError, load_dataset

Edit = Callable[[Path], None]


def _edit_yaml(file: Path, change: Callable[[Any], None]) -> None:
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    change(data)
    file.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")


def _genus(data: dict[str, Any], name: str) -> dict[str, Any]:
    genus: dict[str, Any] = next(entry for entry in data["genera"] if entry["genus"] == name)
    return genus


# --- The real dataset -------------------------------------------------------------------------


def test_the_dataset_is_valid() -> None:
    dataset = load_dataset(settings.CARE_DATA_DIR)

    assert len(dataset.archetypes) >= 25
    assert len(dataset.genera) >= 150
    assert dataset.archetypes["tropical_aroid"]["name"]["en"] == "Tropical aroid"


def test_every_care_profile_is_used_by_a_genus_or_species() -> None:
    dataset = load_dataset(settings.CARE_DATA_DIR)

    used = {entry["archetype"] for entry in dataset.genera} | {
        species["archetype"]
        for entry in dataset.genera
        for species in entry.get("species", [])
        if "archetype" in species
    }

    assert set(dataset.archetypes) - used == set()


def test_well_known_plants_have_the_expected_profile() -> None:
    dataset = load_dataset(settings.CARE_DATA_DIR)
    profile = {entry["genus"]: entry["archetype"] for entry in dataset.genera}
    species = {
        s["name"]: s.get("archetype", entry["archetype"])
        for entry in dataset.genera
        for s in entry.get("species", [])
    }

    assert profile["Monstera"] == "tropical_aroid"
    assert profile["Echeveria"] == "succulent"
    assert profile["Dracaena"] == "dracaena"
    assert species["Dracaena trifasciata"] == "low_light_tough"  # unlike other dracaenas
    assert species["Salvia rosmarinus"] == "rosemary"  # unlike other salvias
    assert species["Allium schoenoprasum"] == "leafy_herb"  # chives, not a bulb to admire
    assert profile["Impatiens"] == "bedding_annual"  # New Guinea impatiens take sun
    assert species["Impatiens walleriana"] == "shade_bedding"  # busy Lizzie needs shade


def test_every_profile_is_reviewed() -> None:
    dataset = load_dataset(settings.CARE_DATA_DIR)

    drafts = {key for key, profile in dataset.archetypes.items() if profile["status"] != "reviewed"}

    assert drafts == set()


def test_crops_sown_indoors_are_checked_against_sources() -> None:
    dataset = load_dataset(settings.CARE_DATA_DIR)
    entries = [
        (entry.get("name") or entry["genus"], entry.get("crop"))
        for genus in dataset.genera
        for entry in [genus, *genus.get("species", [])]
    ]

    drafts = {
        name
        for name, crop in entries
        if crop
        and any(step["action"] == "sow_indoors" for step in crop["steps"])
        and not crop.get("sources")
    }

    # Chives had no source of their own in the seed-starting review (November 2026).
    assert drafts == {"Allium schoenoprasum"}


def test_seedling_rules_are_as_the_review_decided() -> None:
    seedlings = load_dataset(settings.CARE_DATA_DIR).seedlings

    # docs/care-review-2026-11-seed-starting.md, decisions 3 and 5, and its hardening off.
    assert seedlings["light"]["dli"] == 12
    assert seedlings["hardening_off"]["days"] == 14
    assert seedlings["warm_nights"]["min_c"] == 10
    assert seedlings["germination"]["days"] == [7, 14]


def test_border_perennials_are_not_fed() -> None:
    dataset = load_dataset(settings.CARE_DATA_DIR)

    assert dataset.archetypes["shade_perennial"]["fertilizing"] is None
    assert dataset.archetypes["sun_perennial"]["fertilizing"] is None


# --- Mistakes the checks catch ----------------------------------------------------------------


def _set(path: list[str], value: Any) -> Callable[[Any], None]:
    def change(data: Any) -> None:
        for key in path[:-1]:
            data = data[key]
        data[path[-1]] = value

    return change


@pytest.mark.parametrize(
    ("edit", "expected"),
    [
        (
            lambda root: _edit_yaml(
                root / "archetypes/succulent.yaml", _set(["humidity"], "soggy")
            ),
            "archetypes/succulent.yaml: humidity: 'soggy' is not one of",
        ),
        (
            lambda root: _edit_yaml(
                root / "archetypes/succulent.yaml", _set(["light", "dli_min"], 50)
            ),
            "archetypes/succulent.yaml: light: dli_min ≤ dli_ideal ≤ dli_max must hold",
        ),
        (
            lambda root: _edit_yaml(
                root / "archetypes/succulent.yaml", _set(["temperature_c", "max"], 0)
            ),
            "temperature_c: min ≤ ideal_min ≤ ideal_max ≤ max must hold",
        ),
        (
            lambda root: _edit_yaml(root / "archetypes/succulent.yaml", _set(["key"], "cactus")),
            "key must match the file name (succulent)",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(archetype="jungle"),
            ),
            "Monstera: unknown care profile 'jungle'",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Ficus")["species"][0].update(name="Monstera lyrata"),
            ),
            "Monstera lyrata doesn't belong to the genus Ficus",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Ficus").update(synonyms=["Monstera"]),
            ),
            "Monstera appears twice (genus Monstera and synonym of Ficus)",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(archetype="succulent"),
            ),
            "archetypes/tropical_aroid.yaml: example Monstera isn't a genus or species with this "
            "profile",
        ),
        (
            lambda root: _edit_yaml(
                root / "archetypes" / "rosemary.yaml",
                _set(["examples"], ["Salvia officinalis"]),
            ),
            "archetypes/rosemary.yaml: example Salvia officinalis isn't a genus or species with "
            "this profile",
        ),
        (
            # Toxicity is only ever "toxic", from a source: never "safe".
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(
                    toxicity={"cats": "safe", "sources": ["https://example.org/monstera"]}
                ),
            ),
            "toxicity/cats: 'toxic' was expected",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(toxicity={"cats": "toxic"}),
            ),
            "'sources' is a required property",
        ),
        (
            # Harm to people: a level or skin, from a source; never "none" or "safe".
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(
                    harmful_to_people={"if_eaten": "none", "sources": ["https://example.org"]}
                ),
            ),
            "'none' is not one of",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(
                    harmful_to_people={"sources": ["https://example.org"]}
                ),
            ),
            "harmful_to_people",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(
                    crop={
                        "steps": [
                            {"action": "sow_outdoors", "after": "last_frost", "weeks": [4, 2]}
                        ]
                    }
                ),
            ),
            "Monstera: crop step sow_outdoors: weeks must be in order",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(
                    crop={"steps": [{"action": "prune", "after": "last_frost", "weeks": [1, 2]}]}
                ),
            ),
            "'prune' is not one of",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(
                    crop={
                        "steps": [
                            {"action": "sow_indoors", "after": "last_frost", "weeks": [-6, -4]}
                        ],
                        "germination_days": [14, 7],
                    }
                ),
            ),
            "Monstera: crop germination_days must be in order",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(
                    crop={
                        "steps": [
                            {"action": "sow_outdoors", "after": "last_frost", "weeks": [0, 4]}
                        ],
                        "seedling_dli": 15,
                    }
                ),
            ),
            "Monstera: crop seedling_dli is only for crops sown indoors",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(
                    crop={
                        "steps": [
                            {"action": "sow_outdoors", "after": "last_frost", "weeks": [0, 4]}
                        ],
                        "also_sow_outdoors": True,
                    }
                ),
            ),
            "Monstera: crop also_sow_outdoors is only for crops sown indoors",
        ),
        (
            lambda root: _edit_yaml(
                root / "genera.yaml",
                lambda data: _genus(data, "Monstera").update(
                    crop={
                        "steps": [
                            {"action": "sow_indoors", "after": "last_frost", "weeks": [-6, -4]}
                        ],
                        "sources": ["a seed packet"],
                    }
                ),
            ),
            "does not match '^https://'",
        ),
        (
            lambda root: _edit_yaml(
                root / "seedlings.yaml", _set(["light", "grow_light_hours"], [16, 14])
            ),
            "seedlings.yaml: light: grow_light_hours must be in order",
        ),
        (
            lambda root: _edit_yaml(
                root / "seedlings.yaml", _set(["hardening_off", "last_hours_outside"], [2, 3])
            ),
            "seedlings.yaml: hardening_off: first_hours_outside must be fewer than "
            "last_hours_outside",
        ),
        (
            lambda root: _edit_yaml(root / "seedlings.yaml", _set(["warm_nights"], {"min_c": 10})),
            "seedlings.yaml: warm_nights: 'sources' is a required property",
        ),
        (
            lambda root: _edit_yaml(
                root / "symptoms.yaml",
                lambda data: data["symptoms"].append(dict(data["symptoms"][0])),
            ),
            "symptoms.yaml: symptom yellow_lower_leaves appears twice",
        ),
        (
            lambda root: _edit_yaml(
                root / "symptoms.yaml",
                lambda data: data["symptoms"][0]["causes"].append(
                    dict(data["symptoms"][0]["causes"][0])
                ),
            ),
            "symptoms.yaml: yellow_lower_leaves: cause too_much_water appears twice",
        ),
        (
            lambda root: _edit_yaml(
                root / "symptoms.yaml",
                lambda data: data["symptoms"][0]["causes"][0].update(signals=["moon_phase"]),
            ),
            "symptoms.yaml: symptoms/0/causes/0/signals/0: 'moon_phase' is not one of",
        ),
        (
            lambda root: _edit_yaml(
                root / "symptoms.yaml", lambda data: data["symptoms"][0].update(sources=[])
            ),
            "symptoms.yaml: symptoms/0/sources: [] is too short",
        ),
        (
            lambda root: (root / "seedlings.yaml").unlink(),
            "seedlings.yaml: can't be read",
        ),
        (
            lambda root: _edit_yaml(root / "dataset.yaml", _set(["version"], "latest")),
            "dataset.yaml: version must look like 2026.10.0",
        ),
        (
            lambda root: (root / "archetypes/succulent.yaml").write_text("key: [unclosed"),
            "archetypes/succulent.yaml: can't be read",
        ),
    ],
)
def test_mistakes_are_reported_with_the_file(dataset_copy: Path, edit: Edit, expected: str) -> None:
    edit(dataset_copy)

    with pytest.raises(DatasetError) as exc_info:
        load_dataset(dataset_copy)

    assert any(expected in problem for problem in exc_info.value.problems), exc_info.value.problems


def test_every_problem_is_reported_at_once(dataset_copy: Path) -> None:
    _edit_yaml(dataset_copy / "archetypes/succulent.yaml", _set(["humidity"], "soggy"))
    _edit_yaml(dataset_copy / "dataset.yaml", _set(["version"], "latest"))

    with pytest.raises(DatasetError) as exc_info:
        load_dataset(dataset_copy)

    assert len(exc_info.value.problems) == 2
    assert "2 problem(s)" in str(exc_info.value)
