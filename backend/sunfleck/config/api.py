"""The root of the JSON API, served under /api/v1/."""

from ninja import NinjaAPI, Router
from ninja.security import django_auth

from sunfleck import __version__
from sunfleck.accounts.api import router as accounts_router
from sunfleck.ai.api import router as ai_router
from sunfleck.care.api import router as care_router
from sunfleck.core.api import router as core_router
from sunfleck.core.errors import register_error_handlers
from sunfleck.dataio.api import router as dataio_router
from sunfleck.garden.api import router as garden_router
from sunfleck.notifications.api import router as notifications_router
from sunfleck.places.api import router as places_router
from sunfleck.plants.api import router as plants_router
from sunfleck.plugins.api import router as plugins_router
from sunfleck.plugins.registry import registry
from sunfleck.sensors.api import router as sensors_router
from sunfleck.sitters.api import router as sitters_router
from sunfleck.sitters.sit_api import router as sit_router
from sunfleck.taxonomy.api import router as taxonomy_router

api = NinjaAPI(title="Sunfleck API", version=__version__, urls_namespace="api-v1")
register_error_handlers(api)
api.add_router("/", core_router)
api.add_router("/", accounts_router)
api.add_router("/", places_router)
api.add_router("/", plants_router)
api.add_router("/", care_router)
api.add_router("/", taxonomy_router)
api.add_router("/", plugins_router)
api.add_router("/", notifications_router)
api.add_router("/", dataio_router)
api.add_router("/", garden_router)
api.add_router("/", ai_router)
api.add_router("/", sensors_router)
api.add_router("/", sitters_router)
api.add_router("/", sit_router)


def plugin_router(plugin_id: str) -> Router:
    """The router a plugin adds its endpoints to. Like Sunfleck's own, its endpoints need a
    signed-in person, and a CSRF token for changes; an endpoint that must be public says so
    with `auth=None`. Whether the plugin is on for the household is `require_enabled`'s check.
    """
    return Router(auth=django_auth, tags=[f"plugin: {plugin_id}"])


# Each plugin's own endpoints, under /api/v1/plugins/<plugin id>/.
for plugin_id in registry.implementers("register_api"):
    router = plugin_router(plugin_id)
    registry.call_at_startup("register_api", plugin_id, router=router)
    api.add_router(f"/plugins/{plugin_id}/", router)
