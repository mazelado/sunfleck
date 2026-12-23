"""Asking the household's AI plugin, and checking its answer.

The first enabled plugin that implements `complete_json` answers. Its answer is checked against
the task's JSON Schema here, whatever the plugin did, so a model that answers something else
can't put it into the household's data.
"""

from collections.abc import Mapping
from typing import Any, ClassVar

from jsonschema import Draft202012Validator

from sunfleck.accounts.models import Household
from sunfleck.core.errors import ServiceError
from sunfleck.plugins import services as plugin_services
from sunfleck.plugins.registry import registry
from sunfleck.plugins.types import AiAnswer, AiTask

HOOK = "complete_json"


class AiError(ServiceError):
    """The AI couldn't be asked, or didn't answer. A problem the plugin reported has the code
    `ai_` and the plugin's own (e.g. `ai_invalid_api_key`), as the app explains each in words."""

    statuses: ClassVar[dict[str, int]] = {
        "chat_unavailable": 404,
        "diagnosis_unavailable": 404,
        "suggestion_unavailable": 404,
        "ai_quota_exceeded": 429,
    }

    @property
    def status(self) -> int:
        # Any other problem is with the AI service, not with what the person sent.
        return self.statuses.get(self.code, 502 if self.code.startswith("ai_") else 422)


def available(household: Household) -> bool:
    """Whether an AI plugin is on for the household."""
    implementers = registry.implementers(HOOK)
    if not implementers:
        return False
    return any(state.enabled for state in plugin_services.states(household, implementers).values())


def ask(household: Household, task: AiTask) -> AiAnswer | None:
    """The household's AI plugin's answer to `task`, or None if no AI plugin is on.

    When every AI plugin that's on failed (the error is recorded for the Admin, as for any
    plugin), the answer has the problem `failed`."""
    # Only the first plugin that answers is asked: the question (with the plant's history and
    # photos) goes to one outside service, not to every AI plugin that's on.
    answer = registry.call_first(HOOK, household, AiAnswer, task=task)
    if answer is None:
        # None only when no AI plugin is on. One that's on but failed (its error is shown to
        # Admins on the Plugins page) is a problem of its own, not "turned off".
        return AiAnswer("", problem="failed") if available(household) else None
    result: AiAnswer = answer.result
    if result.data is not None and not _matches(task, result):
        return AiAnswer(result.attribution, problem="invalid_answer")
    return result


def answer_to(
    household: Household, task: AiTask, *, unavailable: str, failed: str
) -> tuple[Mapping[str, Any], str]:
    """The answer to `task` (it matches the task's schema), and which AI to credit for it.

    Raises:
        AiError: `unavailable` if no AI plugin is on, or `ai_` and the problem's code, with
            the message `failed`.
    """
    answer = ask(household, task)
    if answer is None:
        raise AiError(unavailable, "No AI plugin is turned on.")
    if answer.problem or answer.data is None:
        code = f"ai_{answer.problem or 'invalid_answer'}"
        raise AiError(code, f"{failed} ({code}).")
    return answer.data, answer.attribution


def _matches(task: AiTask, answer: AiAnswer) -> bool:
    return Draft202012Validator(task.schema).is_valid(answer.data)
