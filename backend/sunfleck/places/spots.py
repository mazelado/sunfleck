"""Finding the best spot: the household's spots that suit a care profile, by estimated light
through the year (the Rose plan, decision 1).

Each window and grow light in use is a spot, with the plant as far from a window as it is from
its own now (or the usual metre), and as far below a grow light as its brightness was measured.
Outdoors, each location with its sun exposure is a spot. Estimates only, as on the light card.
"""

import math
from dataclasses import dataclass

from sunfleck.accounts.models import Household
from sunfleck.places.light_report import SourceLight, source_light
from sunfleck.places.models import LightSource, LightSourceKind, Location, LocationKind
from sunfleck.plants.models import Plant, PlantLight
from sunfleck.prediction.engine import Profile
from sunfleck.prediction.light import MAX_INDOOR_DLI, light_verdict, outdoor_dli, seasonal_sun
from sunfleck.prediction.seasons import Season
from sunfleck.taxonomy.models import CareArchetype


@dataclass(frozen=True)
class SeasonFit:
    season: Season
    dli: float
    ideal: float
    verdict: str


@dataclass(frozen=True)
class Spot:
    location: Location
    # A window or grow light; None for a spot outdoors.
    light: LightSource | None
    seasons: list[SeasonFit]

    @property
    def good_seasons(self) -> int:
        return sum(fit.verdict == "good" for fit in self.seasons)

    @property
    def mean_dli(self) -> float:
        return sum(fit.dli for fit in self.seasons) / len(self.seasons)

    def darkest_gap(self) -> float:
        """How far the spot is from the ideal, in the season with least light (0 is ideal)."""
        darkest = min(self.seasons, key=lambda fit: fit.dli)
        if darkest.dli <= 0 or darkest.ideal <= 0:
            return math.inf
        return abs(math.log(darkest.dli / darkest.ideal))


def _fits(dli: dict[Season, float], profile: Profile, latitude: float | None) -> list[SeasonFit]:
    fits = []
    for season in Season:
        ideal = profile.dli_ideal * seasonal_sun(season, latitude)
        value = min(dli[season], MAX_INDOOR_DLI)
        fits.append(
            SeasonFit(season, round(value, 1), round(ideal, 1), light_verdict(value, ideal))
        )
    return fits


def _indoor_spot(light: LightSource, profile: Profile, window_cm: int | None) -> Spot | None:
    latitude = light.location.site.latitude
    distance = window_cm if light.kind == LightSourceKind.WINDOW else None
    found: SourceLight | None = source_light(light, latitude, distance)
    if found is None:
        return None
    return Spot(light.location, light, _fits(found.dli, profile, latitude))


def _outdoor_spot(location: Location, profile: Profile) -> Spot | None:
    if not location.exposure:
        return None
    latitude = location.site.latitude
    dli = {season: outdoor_dli(location.exposure, season, latitude) or 0.0 for season in Season}
    return Spot(location, None, _fits(dli, profile, latitude))


@dataclass(frozen=True)
class Finding:
    """The spots that suit the profile, best first; how many rooms (or spots outdoors) could be
    compared; and, for a plant, its own spot now."""

    spots: list[Spot]
    rooms: int
    current: Spot | None = None


def _kinds(archetype: CareArchetype, plant: Plant | None) -> set[str]:
    if plant is not None and plant.location is not None:
        return {plant.location.kind}
    setting = archetype.profile.get("setting", "either")
    return {LocationKind.INDOOR, LocationKind.OUTDOOR} if setting == "either" else {setting}


def find(household: Household, archetype: CareArchetype, plant: Plant | None = None) -> Finding:
    """The household's spots that suit the care profile, best first: those good in the most
    seasons, then those closest to the ideal in the darkest season. Spots where the light is
    low all year are left out. For a plant, spots of the same kind as its location (indoor or
    outdoor), at its distance from its own window, and the spot it's in now apart."""
    profile = Profile.from_dataset(archetype.profile)
    kinds = _kinds(archetype, plant)
    links = list(plant.light_links.select_related("light_source")) if plant else []
    window_cm = next(
        (
            link.distance_cm
            for link in links
            if link.light_source.kind == LightSourceKind.WINDOW and link.light_source.enabled
        ),
        None,
    )
    mine = {link.light_source_id for link in links}
    spots: list[Spot] = []
    rooms: set[int] = set()
    if LocationKind.INDOOR in kinds:
        lights = LightSource.objects.filter(
            location__site__household=household, enabled=True
        ).select_related("location__site")
        for light in lights.order_by("location__name", "pk"):
            spot = _indoor_spot(light, profile, window_cm)
            if spot is None:
                continue
            rooms.add(light.location_id)
            if light.pk not in mine:
                spots.append(spot)
    if LocationKind.OUTDOOR in kinds:
        outdoors = Location.objects.filter(
            site__household=household, kind=LocationKind.OUTDOOR
        ).select_related("site")
        for location in outdoors.order_by("name", "pk"):
            spot = _outdoor_spot(location, profile)
            if spot is None:
                continue
            rooms.add(location.pk)
            if plant is None or plant.location_id != location.pk:
                spots.append(spot)
    current = _current(plant, profile, links) if plant else None
    suitable = [spot for spot in spots if any(fit.verdict != "low" for fit in spot.seasons)]
    suitable.sort(key=lambda spot: (-spot.good_seasons, spot.darkest_gap()))
    return Finding(suitable, len(rooms), current)


def _current(plant: Plant, profile: Profile, links: list[PlantLight]) -> Spot | None:
    """The plant's own spot now: all the light that reaches it, at its distances."""
    location = plant.location
    if location is None:
        return None
    if location.kind == LocationKind.OUTDOOR:
        return _outdoor_spot(location, profile)
    latitude = location.site.latitude
    sources = [
        found
        for link in links
        if link.light_source.enabled
        and (found := source_light(link.light_source, latitude, link.distance_cm))
    ]
    if not sources:
        return None
    total = {season: sum(source.dli[season] for source in sources) for season in Season}
    return Spot(location, None, _fits(total, profile, latitude))
