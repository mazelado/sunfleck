"""Reading and checking the care dataset (data/care, CC BY-SA 4.0).

The dataset is plain YAML so that plant enthusiasts can edit it. This module checks it
thoroughly, so mistakes are caught by the test suite rather than in someone's garden.
"""

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml
from jsonschema import Draft202012Validator

VERSION_PATTERN = re.compile(r"^\d{4}\.\d{1,2}\.\d+$")


class DatasetError(Exception):
    """The dataset has problems; `problems` lists each one, naming the file."""

    def __init__(self, problems: list[str]) -> None:
        super().__init__(
            f"The care dataset has {len(problems)} problem(s):\n" + "\n".join(problems)
        )
        self.problems = problems


@dataclass(frozen=True)
class Dataset:
    version: str
    # Care profiles by key, as in archetypes/<key>.yaml.
    archetypes: dict[str, dict[str, Any]]
    # The entries of genera.yaml, each with its species.
    genera: list[dict[str, Any]]
    # Rules for raising seedlings, as in seedlings.yaml.
    seedlings: dict[str, Any]
    # The symptom guide, as in symptoms.yaml.
    symptoms: dict[str, Any]


def load_dataset(path: Path) -> Dataset:
    """Read the dataset in `path` and check it.

    Raises:
        DatasetError: Listing every problem found, not just the first.
    """
    problems: list[str] = []
    manifest = _read_yaml(path / "dataset.yaml", path, problems)
    version = str(manifest.get("version", "")) if isinstance(manifest, dict) else ""
    if not VERSION_PATTERN.match(version):
        problems.append("dataset.yaml: version must look like 2026.10.0")

    archetype_schema = _validator(path / "schema" / "archetype.schema.json")
    archetypes: dict[str, dict[str, Any]] = {}
    archetype_files = sorted((path / "archetypes").glob("*.yaml"))
    for file in archetype_files:
        data = _read_yaml(file, path, problems)
        if not _matches_schema(archetype_schema, data, _name(file, path), problems):
            continue
        if data["key"] != file.stem:
            problems.append(f"{_name(file, path)}: key must match the file name ({file.stem})")
        problems += [f"{_name(file, path)}: {problem}" for problem in _check_archetype(data)]
        archetypes[data["key"]] = data

    genera_file = path / "genera.yaml"
    genera_data = _read_yaml(genera_file, path, problems)
    genera: list[dict[str, Any]] = []
    if _matches_schema(
        _validator(path / "schema" / "genera.schema.json"), genera_data, "genera.yaml", problems
    ):
        genera = genera_data["genera"]
        # Refer to every profile file, even one with its own problems, so that a typo in one
        # profile doesn't also produce an error for each genus that uses it.
        known = {file.stem for file in archetype_files}
        problems += [f"genera.yaml: {problem}" for problem in _check_genera(genera, known)]

    seedlings_data = _read_yaml(path / "seedlings.yaml", path, problems)
    seedlings: dict[str, Any] = {}
    if _matches_schema(
        _validator(path / "schema" / "seedlings.schema.json"),
        seedlings_data,
        "seedlings.yaml",
        problems,
    ):
        seedlings = seedlings_data
        problems += [f"seedlings.yaml: {problem}" for problem in _check_seedlings(seedlings)]

    symptoms_data = _read_yaml(path / "symptoms.yaml", path, problems)
    symptoms: dict[str, Any] = {}
    if _matches_schema(
        _validator(path / "schema" / "symptoms.schema.json"),
        symptoms_data,
        "symptoms.yaml",
        problems,
    ):
        symptoms = symptoms_data
        problems += [f"symptoms.yaml: {problem}" for problem in _check_symptoms(symptoms)]

    problems += _check_examples(archetypes, genera)
    if problems:
        raise DatasetError(problems)
    return Dataset(
        version=version,
        archetypes=archetypes,
        genera=genera,
        seedlings=seedlings,
        symptoms=symptoms,
    )


def _name(file: Path, root: Path) -> str:
    return str(file.relative_to(root))


def _read_yaml(file: Path, root: Path, problems: list[str]) -> Any:
    try:
        return yaml.safe_load(file.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as exc:
        problems.append(f"{_name(file, root)}: can't be read: {exc}")
        return None


def _validator(schema_file: Path) -> Draft202012Validator:
    return Draft202012Validator(json.loads(schema_file.read_text(encoding="utf-8")))


def _matches_schema(
    validator: Draft202012Validator, data: Any, file: str, problems: list[str]
) -> bool:
    errors = sorted(validator.iter_errors(data), key=lambda error: list(error.path))
    for error in errors:
        where = "/".join(str(part) for part in error.path) or "(top level)"
        problems.append(f"{file}: {where}: {error.message}")
    return not errors


def _check_archetype(data: dict[str, Any]) -> list[str]:
    problems = []
    light = data["light"]
    if not light["dli_min"] <= light["dli_ideal"] <= light["dli_max"]:
        problems.append("light: dli_min ≤ dli_ideal ≤ dli_max must hold")
    temperature = data["temperature_c"]
    order = [temperature[key] for key in ("min", "ideal_min", "ideal_max", "max")]
    if order != sorted(order):
        problems.append("temperature_c: min ≤ ideal_min ≤ ideal_max ≤ max must hold")
    return problems


def _check_genera(genera: list[dict[str, Any]], archetypes: set[str]) -> list[str]:
    problems = []
    seen: dict[str, str] = {}

    def claim(name: str, owner: str) -> None:
        if name in seen:
            problems.append(f"{name} appears twice ({seen[name]} and {owner})")
        seen[name] = owner

    for entry in genera:
        genus = entry["genus"]
        claim(genus, f"genus {genus}")
        for synonym in entry.get("synonyms", []):
            claim(synonym, f"synonym of {genus}")
        for key in [entry["archetype"]] + [
            s["archetype"] for s in entry.get("species", []) if "archetype" in s
        ]:
            if key not in archetypes:
                problems.append(f"{genus}: unknown care profile {key!r}")
        problems += _check_crop(genus, entry.get("crop"))
        for species in entry.get("species", []):
            name = species["name"]
            claim(name, f"species of {genus}")
            problems += _check_crop(name, species.get("crop"))
            if name.split(" ")[0] != genus:
                problems.append(f"{name} doesn't belong to the genus {genus}")
            for synonym in species.get("synonyms", []):
                claim(synonym, f"synonym of {name}")
    return problems


def _check_crop(name: str, crop: dict[str, Any] | None) -> list[str]:
    """Each step's weeks in order, and the harvest's and germination's days too. Seedling light
    and sowing outdoors as well only for crops sown indoors."""
    if not crop:
        return []
    problems = []
    for step in crop["steps"]:
        first, last = step["weeks"]
        if first > last:
            problems.append(f"{name}: crop step {step['action']}: weeks must be in order")
    harvest = crop.get("harvest_days")
    if harvest and harvest[0] > harvest[1]:
        problems.append(f"{name}: crop harvest_days must be in order")
    germination = crop.get("germination_days")
    if germination and germination[0] > germination[1]:
        problems.append(f"{name}: crop germination_days must be in order")
    indoors = any(step["action"] == "sow_indoors" for step in crop["steps"])
    if "seedling_dli" in crop and not indoors:
        problems.append(f"{name}: crop seedling_dli is only for crops sown indoors")
    if crop.get("also_sow_outdoors") and not indoors:
        problems.append(f"{name}: crop also_sow_outdoors is only for crops sown indoors")
    return problems


def _check_seedlings(seedlings: dict[str, Any]) -> list[str]:
    """Each range in order, and the hours outside growing."""
    ranges = [
        ("light", "grow_light_hours"),
        ("light", "grow_light_distance_cm"),
        ("hardening_off", "first_hours_outside"),
        ("hardening_off", "last_hours_outside"),
        ("germination", "days"),
    ]
    problems = [
        f"{section}: {field} must be in order"
        for section, field in ranges
        if seedlings[section][field][0] > seedlings[section][field][1]
    ]
    hardening = seedlings["hardening_off"]
    if hardening["first_hours_outside"][1] > hardening["last_hours_outside"][0]:
        problems.append("hardening_off: first_hours_outside must be fewer than last_hours_outside")
    return problems


def _check_symptoms(symptoms: dict[str, Any]) -> list[str]:
    problems = []
    seen: set[str] = set()
    for symptom in symptoms["symptoms"]:
        key = symptom["key"]
        if key in seen:
            problems.append(f"symptom {key} appears twice")
        seen.add(key)
        causes = [cause["key"] for cause in symptom["causes"]]
        for cause in sorted({cause for cause in causes if causes.count(cause) > 1}):
            problems.append(f"{key}: cause {cause} appears twice")
    return problems


def _check_examples(
    archetypes: dict[str, dict[str, Any]], genera: list[dict[str, Any]]
) -> list[str]:
    """Each profile's examples must be genera or species that use that profile.

    A species can be an example when it has a profile of its own that no genus has, such as
    rosemary, a species of Salvia.
    """
    profile_of = {}
    for entry in genera:
        profile_of[entry["genus"]] = entry["archetype"]
        for species in entry.get("species", []):
            profile_of[species["name"]] = species.get("archetype", entry["archetype"])
    problems = []
    for key, data in archetypes.items():
        for example in data["examples"]:
            if profile_of.get(example) != key:
                problems.append(
                    f"archetypes/{key}.yaml: example {example} isn't a genus or species with "
                    "this profile"
                )
    return problems
