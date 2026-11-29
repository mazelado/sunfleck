"""Sensors from Home Assistant, a built-in plugin.

Plants' soil moisture, and the light, temperature and humidity around them, from the sensors a
household already has in Home Assistant (e.g. a Mi Flora or a Zigbee soil sensor), read
through Home Assistant's REST API. If the Admin turns it on, it also shares whether each plant
needs water, as a binary sensor in Home Assistant.
"""

from urllib.parse import urlsplit

from pydantic import BaseModel, Field, SecretStr, field_validator
from sunfleck.plugins import PluginInfo


class Settings(BaseModel):
    base_url: str = Field(
        default="",
        title="Server address",
        description=(
            "The address you open Home Assistant at, e.g. http://homeassistant.local:8123. "
            "With Docker, not localhost: that's Sunfleck's own container."
        ),
    )
    token: SecretStr = Field(
        default=SecretStr(""),
        title="Access token",
        description=(
            "A long-lived access token. In Home Assistant: your profile (bottom left) → "
            "Security → Long-lived access tokens → Create token. "
            "After changing the server address, enter it again."
        ),
        # Only ever sent to the server it was saved with.
        json_schema_extra={"bound_to": ["base_url"]},
    )
    share_watering: bool = Field(
        default=False,
        title="Share plants' watering with Home Assistant",
        description=(
            "Adds a binary sensor for each plant with a watering schedule, such as "
            "binary_sensor.sunfleck_plant_7_needs_water: on when it needs water today, with "
            "the plant's name and when it's next due. For dashboards and automations."
        ),
    )

    @field_validator("base_url")
    @classmethod
    def _http(cls, value: str) -> str:
        value = value.strip().rstrip("/")
        if not value:
            return value
        url = urlsplit(value)
        if url.scheme not in ("http", "https") or not url.hostname:
            raise ValueError(
                "Enter an http:// or https:// address, such as http://homeassistant.local:8123."
            )
        return value


plugin = PluginInfo(
    id="homeassistant",
    name="Home Assistant",
    version="0.1.0",
    api_version="1",
    description=(
        "Soil moisture, light, temperature and humidity for your plants, from the sensors "
        "you have in Home Assistant; and, if you turn it on, whether each plant needs water, "
        "for dashboards and automations there."
    ),
    hooks="sunfleck_homeassistant.hooks",
    settings_schema=Settings,
    sends_data_to=(
        "The Home Assistant server you set: the access token, and the ids of the sensors "
        "being read (e.g. sensor.monstera_soil_moisture), every 15 minutes while a plant "
        "uses one of its sensors, and when someone chooses a sensor or tests the plugin. "
        "Only if you turn on sharing plants' watering: each plant with a watering schedule, "
        "with its name, whether it needs water today, when it's next due and the address of "
        "its page, when that changes and every hour",
    ),
)
