"""The example settings (docker/env.example), the install guide's "All settings" and the
settings Sunfleck and its Compose files read stay in step, so every setting can be found."""

import re

from django.conf import settings

REPO = settings.BASE_DIR.parent
EXAMPLE = REPO / "docker" / "env.example"

# Set by the image for itself, not by people: changing them breaks the container.
THE_IMAGES_OWN = {
    "DEBUG",
    "SUNFLECK_DATA_DIR",
    "SUNFLECK_STATIC_ROOT",
    "SUNFLECK_CARE_DATA_DIR",
    "SUNFLECK_FRONTEND_DIR",
}


def in_example() -> dict[str, bool]:
    """Each setting in the example, and whether it's in use (not commented out)."""
    found: dict[str, bool] = {}
    for line in EXAMPLE.read_text().splitlines():
        match = re.fullmatch(r"(# )?([A-Z][A-Z0-9_]+)=.*", line)
        if match:
            found[match[2]] = found.get(match[2], False) or not match[1]
    return found


def in_the_guide() -> set[str]:
    guide = (REPO / "docs" / "install.md").read_text()
    table = guide.split("## All settings", 1)[1].split("\n## ", 1)[0]
    rows = [line.split("|")[1] for line in table.splitlines() if line.startswith("| `")]
    return {name for row in rows for name in re.findall(r"`([A-Z][A-Z0-9_]+)`", row)}


def read_by_sunfleck() -> set[str]:
    code = (REPO / "backend" / "sunfleck" / "config" / "settings.py").read_text()
    names = set(re.findall(r"env_(?:str|bool|list)\(\s*\"([A-Z][A-Z0-9_]+)\"", code))
    docker = REPO / "docker"
    for path in [*docker.glob("compose*.yaml"), docker / "entrypoint.sh"]:
        names |= set(re.findall(r"\$\{([A-Z][A-Z0-9_]+)", path.read_text()))
    return names - THE_IMAGES_OWN


def test_the_example_and_the_guide_list_the_same_settings() -> None:
    assert set(in_example()) == in_the_guide()


def test_every_setting_sunfleck_reads_is_in_the_example() -> None:
    assert read_by_sunfleck() <= set(in_example())


def test_only_the_address_is_set_in_the_example() -> None:
    in_use = {name for name, used in in_example().items() if used}

    assert in_use == {"SUNFLECK_PUBLIC_URL"}
