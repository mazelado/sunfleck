from pathlib import Path
from typing import Any

import pytest
import yaml
from django.core.management import CommandError, call_command
from django.test import override_settings

from sunfleck.accounts.models import Household
from sunfleck.plants.tests.factories import PlantFactory
from sunfleck.taxonomy.dataset import DatasetError
from sunfleck.taxonomy.loader import load_care_data, loaded_version
from sunfleck.taxonomy.models import CareArchetype, CareDataset, Taxon
from sunfleck.taxonomy.selectors import SeedlingRules, seedling_rules
from sunfleck.taxonomy.signals import load_care_data_after_migrate


def _edit_genera(root: Path, change: Any) -> None:
    file = root / "genera.yaml"
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    change(data["genera"])
    file.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")


def _set_version(root: Path, version: str) -> None:
    (root / "dataset.yaml").write_text(f"version: {version}\n", encoding="utf-8")


@pytest.mark.django_db
def test_the_dataset_is_loaded_by_migrate() -> None:
    snake = Taxon.objects.get(scientific_name="Dracaena trifasciata")

    assert loaded_version() is not None
    assert CareArchetype.objects.count() == 31
    assert snake.archetype is not None
    assert snake.archetype.key == "low_light_tough"
    assert snake.synonyms == ["Sansevieria trifasciata"]
    assert "snake plant" in snake.search_text
    assert Taxon.objects.get(scientific_name="Dracaena").archetype.key == "dracaena"  # type: ignore[union-attr]


@pytest.mark.django_db
def test_the_rules_for_seedlings_are_loaded() -> None:
    assert seedling_rules() == SeedlingRules(
        dli=12.0,
        grow_light_hours=(14, 16),
        grow_light_distance_cm=(5, 10),
        hardening_days=14,
        first_hours_outside=(2, 3),
        last_hours_outside=(10, 12),
        warm_night_min_c=10.0,
        germination_days=(7, 14),
    )


@pytest.mark.django_db
def test_without_a_dataset_there_are_no_rules_for_seedlings() -> None:
    CareDataset.objects.all().delete()

    assert seedling_rules() is None


@pytest.mark.django_db
def test_a_new_version_of_the_rules_for_seedlings_is_loaded(dataset_copy: Path) -> None:
    file = dataset_copy / "seedlings.yaml"
    data = yaml.safe_load(file.read_text(encoding="utf-8"))
    data["hardening_off"]["days"] = 10
    file.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")
    _set_version(dataset_copy, "2099.1.0")

    load_care_data(dataset_copy)

    rules = seedling_rules()
    assert rules is not None
    assert rules.hardening_days == 10


@pytest.mark.django_db
def test_toxicity_is_loaded_and_species_take_their_genus(dataset_copy: Path) -> None:
    source = "https://example.org/toxic-plants/monstera"

    def change(genera: list[dict[str, Any]]) -> None:
        monstera = next(entry for entry in genera if entry["genus"] == "Monstera")
        monstera["toxicity"] = {"cats": "toxic", "dogs": "toxic", "sources": [source]}
        # Species take their genus's toxicity unless they have their own: clear deliciosa's
        # (it has one in the real dataset) so it exercises inheritance here, not its override.
        monstera["species"][0].pop("toxicity", None)
        monstera["species"][1]["toxicity"] = {"cats": "toxic", "sources": [source + "-vine"]}

    _edit_genera(dataset_copy, change)
    _set_version(dataset_copy, "2099.1.0")
    load_care_data(dataset_copy)

    genus = Taxon.objects.get(scientific_name="Monstera")
    assert genus.toxicity == {"cats": "toxic", "dogs": "toxic", "sources": [source]}
    assert Taxon.objects.get(scientific_name="Monstera deliciosa").toxicity == genus.toxicity
    assert Taxon.objects.get(scientific_name="Monstera adansonii").toxicity == {
        "cats": "toxic",
        "sources": [source + "-vine"],
    }
    # Not in the dataset: unknown.
    assert Taxon.objects.get(scientific_name="Lithops").toxicity == {}


@pytest.mark.django_db
def test_harm_to_people_is_kept_apart_from_toxicity_to_pets(dataset_copy: Path) -> None:
    harm = {"if_eaten": "low", "skin": True, "sources": ["https://example.org/monstera"]}

    def change(genera: list[dict[str, Any]]) -> None:
        monstera = next(entry for entry in genera if entry["genus"] == "Monstera")
        monstera["harmful_to_people"] = harm
        # Deliciosa has its own toxicity to pets, but none of its own for people: it still
        # takes its genus's, which it wouldn't if both were in one block.
        monstera["species"][0].pop("harmful_to_people", None)
        monstera["species"][0]["toxicity"] = {"cats": "toxic", "sources": ["https://example.org"]}

    _edit_genera(dataset_copy, change)
    _set_version(dataset_copy, "2099.1.0")
    load_care_data(dataset_copy)

    deliciosa = Taxon.objects.get(scientific_name="Monstera deliciosa")
    assert deliciosa.harmful_to_people == harm
    assert deliciosa.toxicity == {"cats": "toxic", "sources": ["https://example.org"]}
    # Not in the dataset: unknown.
    assert Taxon.objects.get(scientific_name="Lithops").harmful_to_people == {}


@pytest.mark.django_db
def test_crop_timing_is_loaded_and_species_take_their_genus(dataset_copy: Path) -> None:
    sow = {"steps": [{"action": "sow_outdoors", "after": "last_frost", "weeks": [0, 4]}]}

    def change(genera: list[dict[str, Any]]) -> None:
        zinnia = next(entry for entry in genera if entry["genus"] == "Zinnia")
        zinnia["species"] = [{"name": "Zinnia elegans"}]
        zinnia["crop"] = sow

    _edit_genera(dataset_copy, change)
    _set_version(dataset_copy, "2099.1.0")
    load_care_data(dataset_copy)

    assert Taxon.objects.get(scientific_name="Zinnia elegans").crop == sow
    # In the real dataset: tomatoes are sown indoors, then planted out.
    tomato = Taxon.objects.get(scientific_name="Solanum lycopersicum").crop
    assert [step["action"] for step in tomato["steps"]] == ["sow_indoors", "plant_out"]
    assert Taxon.objects.get(scientific_name="Monstera deliciosa").crop == {}


@pytest.mark.django_db
def test_the_same_version_is_not_loaded_twice(dataset_copy: Path) -> None:
    result = load_care_data(dataset_copy)

    assert not result.loaded


@pytest.mark.django_db
def test_a_new_version_updates_the_data(dataset_copy: Path, household: Household) -> None:
    kept = PlantFactory.create(
        household=household, taxon=Taxon.objects.get(scientific_name="Lithops")
    )

    def change(genera: list[dict[str, Any]]) -> None:
        monstera = next(entry for entry in genera if entry["genus"] == "Monstera")
        monstera["common_names"] = {"en": ["monstera"], "de": ["Fensterblatt"]}
        genera[:] = [entry for entry in genera if entry["genus"] not in ("Lithops", "Cereus")]

    _edit_genera(dataset_copy, change)
    _set_version(dataset_copy, "2099.1.0")

    result = load_care_data(dataset_copy)

    assert result.loaded
    assert loaded_version() == "2099.1.0"
    assert Taxon.objects.get(scientific_name="Monstera").common_names["de"] == ["Fensterblatt"]
    assert not Taxon.objects.filter(scientific_name="Cereus").exists()
    # A plant's species is kept even if the dataset drops it.
    kept.refresh_from_db()
    assert kept.taxon is not None
    assert kept.taxon.scientific_name == "Lithops"


@pytest.mark.django_db
def test_a_broken_dataset_changes_nothing(dataset_copy: Path) -> None:
    _set_version(dataset_copy, "2099.1.0")
    (dataset_copy / "archetypes/succulent.yaml").write_text("key: [unclosed", encoding="utf-8")
    before = loaded_version()

    with pytest.raises(DatasetError):
        load_care_data(dataset_copy)

    assert loaded_version() == before


@pytest.mark.django_db
def test_without_a_dataset_migrate_carries_on(tmp_path: Path, caplog: Any) -> None:
    with override_settings(CARE_DATA_DIR=tmp_path):
        load_care_data_after_migrate()

    assert "No care dataset" in caplog.text


@pytest.mark.django_db
def test_the_command_loads_reloads_and_reports_problems(dataset_copy: Path, capsys: Any) -> None:
    call_command("load_care_data")
    call_command("load_care_data", "--force")
    (dataset_copy / "dataset.yaml").write_text("version: soon\n", encoding="utf-8")

    with pytest.raises(CommandError, match="version must look like"):
        call_command("load_care_data", "--path", str(dataset_copy))

    output = capsys.readouterr().out
    assert "is already loaded" in output
    assert "Loaded care dataset" in output
