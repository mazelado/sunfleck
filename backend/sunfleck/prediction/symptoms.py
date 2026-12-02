"""The symptom guide's ranking (the Uvularia plan, decision 1): for something seen on a plant,
its likely causes, the ones with more of their signals true for the plant first.

Plain Python, like the rest of the engine. The symptoms, their causes in order (most common
first, as the sources put them), and each cause's signals are in the care dataset
(data/care/symptoms.yaml); which signals are true is worked out from the plant's data elsewhere
(care/symptoms.py). Nothing is weighed in secret: the order comes from how many signals are true,
and the page shows which.
"""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Cause:
    key: str
    signals: tuple[str, ...]


@dataclass(frozen=True)
class Symptom:
    key: str
    causes: tuple[Cause, ...]


@dataclass(frozen=True)
class RankedCause:
    """A cause, with those of its signals that are true for the plant, in the dataset's order."""

    key: str
    signals: tuple[str, ...]


@dataclass(frozen=True)
class Ranking:
    causes: tuple[RankedCause, ...]
    # The first cause, when its data clearly points to it: at least one signal, and more than
    # the next cause has. Otherwise None: Sunfleck can't tell from the plant's data.
    most_likely: str | None


def symptoms_from(data: Mapping[str, Any]) -> list[Symptom]:
    """The symptoms in the dataset's `symptoms.yaml`, in its order."""
    return [
        Symptom(
            key=symptom["key"],
            causes=tuple(
                Cause(cause["key"], tuple(cause["signals"])) for cause in symptom["causes"]
            ),
        )
        for symptom in data.get("symptoms", [])
    ]


def rank(symptom: Symptom, true_signals: Iterable[str]) -> Ranking:
    """The symptom's causes, the ones with more of their signals true first; causes with as
    many keep the dataset's order (the most common first)."""
    true = set(true_signals)
    found = [
        RankedCause(cause.key, tuple(code for code in cause.signals if code in true))
        for cause in symptom.causes
    ]
    # sorted() is stable, so ties keep the dataset's order.
    ranked = tuple(sorted(found, key=lambda cause: -len(cause.signals)))
    if not ranked:
        return Ranking((), None)
    runner_up = len(ranked[1].signals) if len(ranked) > 1 else 0
    clear = len(ranked[0].signals) > runner_up
    return Ranking(ranked, ranked[0].key if clear else None)


def signals_of(symptom: Symptom) -> list[str]:
    """Every signal that could point to one of the symptom's causes, once each, in order."""
    return list(dict.fromkeys(code for cause in symptom.causes for code in cause.signals))
