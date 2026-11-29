"""The plugin's hooks: listing and reading Home Assistant's sensors, and sharing whether each
plant needs water, if the Admin turned that on.

`sensor_choices` and `read_sensors` raise `HomeAssistantError` when Home Assistant can't be
reached or refuses the token: Sunfleck then shows the error to Admins on the Plugins page.
"""

from sunfleck.plugins import CareStatus, SensorChoice, SensorReading, SettingsCheck, hookimpl

from sunfleck_homeassistant import Settings, client, sharing


@hookimpl
def check_settings(settings: Settings) -> SettingsCheck:
    return client.check(settings.base_url, _token(settings))


@hookimpl
def sensor_choices(settings: Settings) -> list[SensorChoice]:
    return client.choices(settings.base_url, _token(settings))


@hookimpl
def read_sensors(sensor_ids: list[str], settings: Settings) -> list[SensorReading]:
    return client.read(settings.base_url, _token(settings), sensor_ids)


@hookimpl
def care_status(household_id: int, statuses: list[CareStatus], settings: Settings) -> None:
    if settings.share_watering:
        sharing.share(settings.base_url, _token(settings), household_id, statuses)


def _token(settings: Settings) -> str:
    return settings.token.get_secret_value().strip()
