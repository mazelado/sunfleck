# Writing a Sunfleck plugin

A plugin is a normal Python package that adds a feature to Sunfleck, such as weather. Plugins
use the **plugin API, version 1**, which is everything in the `sunfleck.plugins` package.
Sunfleck's built-in plugins are packaged and installed exactly the same way as yours.

> The built-in weather plugin, [`plugins/weather-openmeteo`](../plugins/weather-openmeteo), is a
> complete example: settings, its own table, `site_conditions`, `care_factors`, and tests.

> Status: the plugin API is stable from 1.0 (see [stability.md](stability.md)). Changes that
> break plugins raise its version (see [Versions](#versions)).

## 1. The package

```
sunfleck-plugin-example/
├── pyproject.toml
└── sunfleck_plugin_example/
    ├── __init__.py      # the PluginInfo (no Django imports here)
    ├── hooks.py         # the hook implementations
    ├── apps.py          # only if the plugin has its own models
    ├── models.py
    ├── migrations/
    └── tests/
```

Declare the plugin in `pyproject.toml` with an entry point in the `sunfleck.plugins` group:

```toml
[project]
name = "sunfleck-plugin-example"
version = "0.1.0"
dependencies = []  # Sunfleck itself isn't a dependency: the plugin runs inside it

[project.entry-points."sunfleck.plugins"]
example = "sunfleck_plugin_example:plugin"
```

## 2. Describing the plugin

`__init__.py` describes the plugin. Sunfleck reads it while Django is still starting up, so it
must not import Django models (importing `sunfleck.plugins` is fine).

```python
from pydantic import BaseModel, Field

from sunfleck.plugins import PluginInfo


class Settings(BaseModel):
    threshold_mm: int = Field(
        default=5, ge=1, le=50, title="Rain threshold", json_schema_extra={"unit": "mm"}
    )


plugin = PluginInfo(
    id="example",                      # lowercase letters, digits and underscores
    name="Example",
    version="0.1.0",
    api_version="1",                   # the plugin API version it was built for
    description="Puts watering off after rain.",
    django_app="sunfleck_plugin_example",  # only if it has models
    hooks="sunfleck_plugin_example.hooks",
    settings_schema=Settings,
    sends_data_to=("rain.example.com: each site's latitude and longitude",),
)
```

- **`settings_schema`** is a Pydantic model. Admins change the settings on the **Plugins** page,
  in a form made from the model: numbers (with `ge`/`le` limits), yes/no, choices (an `Enum`),
  and text. Give each field a `title`, and a `description` if it needs explaining.
- **Measurements** are stored in metric. Mark a number setting with
  `json_schema_extra={"unit": ...}` (`celsius` for a temperature, `mm` for rain, `cm` for a
  length) and leave the unit out of its title: the form shows it in each person's units (°F
  and inches for people who chose imperial units) and saves it in metric.
- **Secrets** such as API keys are typed `SecretStr` (from Pydantic). They're stored encrypted,
  shown as a password field, and never sent back to the browser: the field stays empty, and
  saving it empty keeps the stored key. Read one with `settings.api_key.get_secret_value()`.
  If the secret is sent to an address the Admin sets, bind it to that setting, so that
  changing the address asks for the secret again rather than sending the stored one there:
  `Field(..., json_schema_extra={"bound_to": ["base_url"]})`. Check that addresses are
  `http://` or `https://`, since Python's `urlopen` also opens `file:` addresses.
- **`sends_data_to`** must list every outside service the plugin contacts, and exactly what
  it sends. Admins see this before turning the plugin on.
- **Plugins are off until an Admin turns them on**, for each household. Only set
  `enabled_by_default=True` for plugins that don't send data anywhere.

## 3. Hooks

Hooks are functions Sunfleck calls; implement the ones you need in the `hooks` module, marked
with `@hookimpl`. A hook may leave out arguments it doesn't use.

```python
from datetime import timedelta

from sunfleck.plugins import Adjustment, CareContext, Factor, hookimpl


@hookimpl
def care_factors(context: CareContext, settings: Settings) -> list[Adjustment]:
    if context.site is None or context.conditions.indoor:
        return []
    rain_mm = ...  # e.g. from the plugin's own table
    if rain_mm < settings.threshold_mm:
        return []
    return [
        Adjustment(
            Factor("example_rain", details={"mm": rain_mm}),
            not_before=context.today + timedelta(days=2),
        )
    ]
```

| Hook | Called | Returns |
|---|---|---|
| `care_factors(context, settings)` | When a plant's predicted watering is calculated. The `CareContext` has the plant, its site, its care profile and conditions, and when it was last watered (`last_done`, or `started_on` if never) | `Adjustment`s: a `Factor` (its `multiplier` changes the interval, its `details` explain it, and must be JSON) and, optionally, a day before which watering isn't due (`not_before`), or a due date of the plugin's own (`due_on`, kept within half and double the interval), and how much water to give in the ground, in mm (`amount_mm`, kept within 10 and 40 mm). `soil_water_mm()` and `water_use()` give the water the soil holds and the plant's use, as Sunfleck counts them |
| `frost_dates(site, settings)` | Once for each site without frost dates (and again when it moves), in the worker | `FrostDates` (the typical `last_frost` and `first_frost`, only their day and month counting, None for "usually none", and the `years` they're from), or None to be asked again later |
| `site_conditions(site, settings)` | For the Today page, to estimate indoor humidity, and (from 2.1) to check the days ahead before seedlings are planted out | `SiteConditions` (temperatures, precipitation, a WMO weather code, today's average dew point, alerts such as frost (its `on` is the date of the low, which Sunfleck calls the night before), and optionally `days`: a `DayForecast` for each day ahead from today, in order, with its lowest and highest temperature), or None. Without `days`, planting-out dates are shown as typical, not forecast |
| `on_care_event_logged(event, settings)` | After care is logged | Nothing |
| `on_plant_created(plant, settings)` | After a plant is added | Nothing |
| `register_api(router)` | Once, at startup | Nothing: add endpoints to the Django Ninja `router`, served under `/api/v1/plugins/<id>/` |
| `register_periodic_jobs()` | Once, at startup | `PeriodicJob`s to run in the background |
| `identify_plant(photos, language, settings)` | When someone identifies a plant from photos (1 to 5, of the same plant) | An `Identification`: `Candidate`s by scientific name with a score from 0 to 1, or a `problem` (`missing_api_key`, `invalid_api_key`, `quota_exceeded`, `unavailable`) to tell the person about |
| `check_settings(settings)` | When an Admin clicks **Test** on the Plugins page, with the settings in the form (maybe not saved yet), whether or not the plugin is on. Without this hook, the plugin has no Test button | A `SettingsCheck`: no `problem` if it works, or a `problem` (`missing_settings`, `invalid_api_key`, `quota_exceeded`, `unavailable`, `invalid_answer`), and `details` shown as they are (e.g. which model answered). If it raises, the Admin sees `failed` with the error. Keep it quick and cheap |
| `complete_json(task, settings)` | When Sunfleck needs an AI answer, only when someone asks for one (e.g. a care profile suggestion, a diagnosis from a photo, or a question about a plant, with the conversation so far in the task's `prompt`); the first enabled plugin answers | An `AiAnswer`: `data` (a JSON object matching the `AiTask`'s `schema`, which Sunfleck checks again) and an `attribution`, or a `problem` (`missing_settings`, `invalid_api_key`, `quota_exceeded`, `unavailable`, `invalid_answer`, or `unsupported` for a task with `images` the model can't look at). A task's `images` are `AiImage`s: JPEGs at most 1568 px on their long edge, without metadata |
| `sensor_choices(settings)` | When an Editor chooses a sensor for a plant or a room, so keep it quick | `SensorChoice`s: the plugin's own `id` for each sensor (e.g. a Home Assistant entity id), a `name` to show, and its `kind` (`soil_moisture`, `illuminance`, `temperature` or `humidity`) |
| `care_status(household_id, statuses, settings)` | Every 5 minutes, in the worker, with a `CareStatus` for each of the household's cared-for plants with a watering schedule: `plant_id`, `plant_name`, `care` (`"water"`), `needs_it` (due today or overdue, in the plant's time zone), `due_on` (None while it isn't needed, e.g. resting for the season) and `url` (the plant's page; a path unless `SUNFLECK_PUBLIC_URL` is set). A plant missing from the list was removed or has no watering schedule any more. `household_id` tells households apart, e.g. two using one server | Nothing. Send on only what changed if the service is slow |
| `read_sensors(sensor_ids, settings)` | Every 15 minutes, in the worker, with the ids (from `sensor_choices`) of the sensors the household chose from this plugin, each once | `SensorReading`s: the `id`, the `value` in Sunfleck's unit for the kind (None while the sensor is unavailable), and when the sensor reported it (`measured_at`, timezone-aware). Leave out ids it doesn't know or can't read |

- Hooks are only called for households that turned the plugin on, with that household's
  `settings` (None if the plugin has no settings). For `complete_json`, `identify_plant` and
  `frost_dates`, where one answer is used, the plugins are asked in turn and the others aren't
  called once one answers: a question or photo goes to one outside service. A plugin that
  raises, or answers nothing, passes the question on to the next. `register_api` and `register_periodic_jobs`
  run once for everyone.
- **Endpoints need a signed-in member** by default, like Sunfleck's own: anyone else gets 401,
  and changes (`POST`, `PUT`, `PATCH`, `DELETE`) also need the CSRF token, which the app
  sends. An endpoint that must be public says so with `auth=None`
  (`@router.get("/feed", auth=None)`) and then checks access itself.
- **Endpoints must check access**: start each one with `require_enabled(request, "example")`,
  which returns the signed-in member and refuses households that haven't turned the plugin on.
- **Fail gracefully.** If a hook raises an exception, Sunfleck logs it, shows it to Admins on
  the Plugins page, and carries on without that plugin's answer. Still, prefer catching
  expected failures (a service being down) yourself and returning nothing.
- **Sensors** are read in Sunfleck's units: soil moisture in % (0 to 100), illuminance in lx,
  temperature in °C and humidity in % relative humidity (0 to 100). Convert others (e.g. °F)
  in the plugin. A sensor's `kind` is a plain string, so more kinds may be added later; list
  only sensors of the kinds above. Sunfleck keeps which sensor a plant or room uses, the latest
  reading and a daily summary itself: the plugin only answers what it's asked. A reading
  whose `measured_at` is more than 3 hours old is kept as the latest one, but left out of the
  daily summary, so report when the sensor last reported, not when you asked it. A reading
  that isn't newer than the last one kept is counted once, however often it's read.
- After your data changes what a prediction would say (e.g. new weather), call
  `mark_site_out_of_date(site)` so the site's plants are recalculated.
- **What plants share, read once.** Sunfleck asks `care_factors` about one plant at a time, but
  often about many in a row. For what they share, such as their site's weather, use
  `remembered((plugin.id, site.pk), lambda: read_weather(site))`: it's read once while Sunfleck
  goes through the plants, and each time otherwise. Start the key with your plugin's id. Errors
  aren't remembered, so catch the expected ones inside. (After Sunfleck 2.9.)
- The app explains a factor by its `code`; codes it doesn't know are shown as they are, until
  the app learns to explain them (plugins can't add translations yet).

## 4. Models and settings storage

A plugin with `django_app` has its own Django app: its models get their own tables and
migrations, which `migrate` applies like Sunfleck's own. Name tables after the plugin (Django
does this by default).

Plugins may use Sunfleck's models (such as `sunfleck.places.models.Site` and
`sunfleck.plants.models.Plant`) for foreign keys and to read them, but must not change
Sunfleck's data directly: use the hooks, and `mark_site_out_of_date`. Anything else in
Sunfleck's code isn't part of the plugin API and may change without notice.

## 5. Installing

Install the package into Sunfleck's Python environment and restart:

```bash
uv pip install sunfleck-plugin-example   # or pip install
python manage.py migrate                 # if it has models
```

With Docker, build an image of your own on top of Sunfleck's, with the plugin in it. Next to
`compose.yaml`, a `Dockerfile`:

```dockerfile
FROM ghcr.io/mazelado/sunfleck:1
# :1 is every 1.x release; the plugin API keeps working within it (stability.md).
# The image's Python environment was made with uv, which isn't in the image: borrow it.
COPY --from=ghcr.io/astral-sh/uv:0.11.32 /uv /usr/local/bin/uv
USER root
RUN uv pip install --python /app/.venv/bin/python --no-cache sunfleck-plugin-example
USER sunfleck
```

Then use it for both services in `compose.yaml`: replace each
`image: ghcr.io/mazelado/sunfleck:...` line with `build: .` and `image: sunfleck-with-plugins`,
and run `docker compose up -d --build`. Rebuild after each Sunfleck upgrade
(`docker compose build --pull`). The app's start runs `migrate`, which also sets up the
plugin's tables.

If a plugin can't be loaded (it fails to import, or was built for another plugin API version),
Sunfleck starts without it and shows the reason on the Plugins page.

## 6. Testing

Test hooks like any Django code. Sunfleck's shared test fixtures (`household`, `member_of`,
`client_as`) are in `sunfleck.testing`; import them in your tests' `conftest.py`. In Sunfleck's
own test suite, a plugin can also be added and removed around a test:

```python
from sunfleck.plugins.registry import registry

registry.add(plugin, hooks_module)
...
registry.remove(plugin.id)
```

## Versions

`api_version` is the plugin API version a plugin was built for. Sunfleck only loads plugins
built for its current major version (`1`). New hooks and new optional fields don't change the
major version; removing or changing anything does, after at least one minor release in which
the old way still works and is deprecated. What exactly is stable is in
[stability.md](stability.md#the-plugin-interface-plugin-api-version-1).
