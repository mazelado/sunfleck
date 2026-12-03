"""Django settings for Sunfleck.

All deployment-specific values come from environment variables, so the same code runs in
development, tests, and production. See docs/technical-plan.md (section 3, Configuration).
"""

import logging
from pathlib import Path
from typing import Any

import dj_database_url
import django_stubs_ext
from django.utils.csp import CSP

from sunfleck.config.env import env_bool, env_list, env_str, parse_email_url, public_address
from sunfleck.config.secret_key import secret_key
from sunfleck.plugins.discovery import plugin_apps

# Lets Django classes take type parameters at runtime (e.g. admin.ModelAdmin[Plant]), which
# the type checker requires.
django_stubs_ext.monkeypatch()

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = Path(env_str("SUNFLECK_DATA_DIR", str(BASE_DIR / "data")))

DEBUG = env_bool("DEBUG", default=False)

# Set in the environment, or made on the first start and kept in the data folder.
SECRET_KEY = secret_key(env_str("SECRET_KEY"), debug=DEBUG, data_dir=DATA_DIR)

# The address people open Sunfleck at (e.g. https://plants.example.com), for links in
# notifications, which the worker sends without a web request to take it from. Optional.
PUBLIC_URL = env_str("SUNFLECK_PUBLIC_URL", "").rstrip("/")

# Keys that encrypt secrets stored in the database (see sunfleck/core/crypto.py): Fernet keys,
# comma-separated, the first one encrypting. Generate one with:  python manage.py encryption_key
ENCRYPTION_KEYS = env_list("SUNFLECK_ENCRYPTION_KEY")

# The public address is allowed, and trusted for signing in, without being written again in
# ALLOWED_HOSTS and CSRF_TRUSTED_ORIGINS, which add more (e.g. an address used only at home).
# localhost is always allowed so that health checks from inside the container keep working.
try:
    _public = public_address(PUBLIC_URL)
except ValueError as error:  # it started before this was checked, so it still starts
    logging.getLogger(__name__).warning("%s. It's ignored for ALLOWED_HOSTS.", error)
    _public = None
ALLOWED_HOSTS = [
    *env_list("ALLOWED_HOSTS"),
    *([_public[0]] if _public else []),
    "localhost",
    "127.0.0.1",
]
CSRF_TRUSTED_ORIGINS = [*env_list("CSRF_TRUSTED_ORIGINS"), *([_public[1]] if _public else [])]

# Behind a reverse proxy (Caddy, Traefik, ...) that terminates HTTPS, trust its headers so that
# links in emails and invitations use the public https:// address.
if env_bool("SUNFLECK_BEHIND_PROXY", default=False):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    USE_X_FORWARDED_HOST = True
    # Cookies only over HTTPS, so a plain http:// address can't give the session away.
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    # Browsers that have been here over HTTPS use only HTTPS for a year, so a first request
    # over http:// can't be intercepted later. (Hard to take back: only with HTTPS for good.)
    SECURE_HSTS_SECONDS = 365 * 24 * 60 * 60
    # The person's own address is the proxy's last entry in X-Forwarded-For: limits on failed
    # sign-ins count each person, not everyone behind the proxy together.
    ALLAUTH_TRUSTED_PROXY_COUNT = 1

# Sign-in pages Django sends people to (the admin site): the app's own.
LOGIN_URL = "/sign-in"

# What pages may load, against injected scripts: only Sunfleck's own files, plus the map tiles
# for choosing a place. Styles may be inline, as Mantine sets them on elements.
SECURE_CSP = {
    "default-src": [CSP.SELF],
    "script-src": [CSP.SELF],
    "style-src": [CSP.SELF, CSP.UNSAFE_INLINE],
    "img-src": [CSP.SELF, "data:", "blob:", "https://tile.openstreetmap.org"],
    "font-src": [CSP.SELF, "data:"],
    "connect-src": [CSP.SELF],
    "worker-src": [CSP.SELF],
    "manifest-src": [CSP.SELF],
    "object-src": [CSP.NONE],
    "base-uri": [CSP.SELF],
    "form-action": [CSP.SELF],
    "frame-ancestors": [CSP.NONE],
}

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "allauth",
    "allauth.account",
    "allauth.headless",
    "ninja",
    "huey.contrib.djhuey",
    "sunfleck.core",
    "sunfleck.accounts",
    "sunfleck.places",
    "sunfleck.plants",
    "sunfleck.care",
    "sunfleck.taxonomy",
    "sunfleck.plugins",
    "sunfleck.notifications",
    "sunfleck.dataio",
    "sunfleck.garden",
    "sunfleck.ai",
    "sunfleck.sensors",
    "sunfleck.sitters",
    # Installed plugins with their own models (see sunfleck/plugins/discovery.py).
    *plugin_apps(),
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # Before anything reads the body (the CSRF check reads forms).
    "sunfleck.core.limits.BodySizeLimitMiddleware",
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.locale.LocaleMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "allauth.account.middleware.AccountMiddleware",
]

ROOT_URLCONF = "sunfleck.config.urls"
WSGI_APPLICATION = "sunfleck.config.wsgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# --- Database ---------------------------------------------------------------------------------
# SQLite by default (a single file in the data directory); set DATABASE_URL for PostgreSQL,
# e.g. postgres://user:password@host:5432/sunfleck

DATABASES: dict[str, Any] = {
    "default": dj_database_url.parse(
        env_str("DATABASE_URL", f"sqlite:///{DATA_DIR / 'db.sqlite3'}"),
        conn_max_age=600,
        conn_health_checks=True,
    )
}
if DATABASES["default"]["ENGINE"] == "django.db.backends.sqlite3":
    # Write-ahead logging and immediate transactions let the web server and the background
    # worker share one SQLite file without "database is locked" errors.
    DATABASES["default"]["OPTIONS"] = {
        "init_command": "PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;",
        "transaction_mode": "IMMEDIATE",
        "timeout": 20,
    }
    if DATABASES["default"]["NAME"] != ":memory:":
        # SQLite creates the database file but not its folder.
        Path(DATABASES["default"]["NAME"]).parent.mkdir(parents=True, exist_ok=True)

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --- Cache ------------------------------------------------------------------------------------
# Holds the counts of failed sign-ins (allauth's limits), which every web worker must share and
# a restart mustn't reset: Redis when it's set up for the job queue, otherwise a table in the
# database (made by the core app's migration).

if env_str("HUEY_REDIS_URL", ""):
    CACHES: dict[str, Any] = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": env_str("HUEY_REDIS_URL", ""),
            "KEY_PREFIX": "sunfleck",
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.db.DatabaseCache",
            "LOCATION": "sunfleck_cache",
        }
    }

# --- Accounts ---------------------------------------------------------------------------------

AUTH_USER_MODEL = "accounts.User"
AUTHENTICATION_BACKENDS = [
    "django.contrib.auth.backends.ModelBackend",  # the Django admin site
    "allauth.account.auth_backends.AuthenticationBackend",  # the app
]

# Signing in is handled by django-allauth's "headless" JSON API, used by the React app.
# People sign in with email and password. Nobody can sign up on their own: the first account
# is created by the setup screen, and everyone else is invited by an Admin.
ACCOUNT_ADAPTER = "sunfleck.accounts.adapters.AccountAdapter"
ACCOUNT_USER_MODEL_USERNAME_FIELD = None
ACCOUNT_LOGIN_METHODS = {"email"}
ACCOUNT_SIGNUP_FIELDS = ["email*", "password1*"]
ACCOUNT_EMAIL_VERIFICATION = "none"
ACCOUNT_LOGIN_ON_PASSWORD_RESET = True
ACCOUNT_LOGIN_BY_CODE_ENABLED = False
HEADLESS_ONLY = True
HEADLESS_CLIENTS = ("browser",)
HEADLESS_FRONTEND_URLS = {
    "account_reset_password": "/forgot-password",
    "account_reset_password_from_key": "/reset-password/{key}",
    "account_signup": "/sign-in",
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# --- Email ------------------------------------------------------------------------------------
# Optional. Without EMAIL_URL, emails (password resets, invitations) aren't sent, and Admins
# share the links in them themselves. They're only noted in the log, without their links, which
# sign people in; in development (DEBUG), they're printed whole.

EMAIL_URL = env_str("EMAIL_URL")
SUNFLECK_EMAIL_CONFIGURED = bool(EMAIL_URL)
MAILERS = {
    "default": (
        parse_email_url(EMAIL_URL)
        if EMAIL_URL
        else {
            "BACKEND": "django.core.mail.backends.console.EmailBackend"
            if DEBUG
            else "sunfleck.core.mail.UnsentEmailBackend"
        }
    )
}
DEFAULT_FROM_EMAIL = env_str("EMAIL_FROM", "Sunfleck <sunfleck@localhost>")

# --- Notifications ----------------------------------------------------------------------------
# Web Push only sends to the push services browsers use (see sunfleck.notifications.push), so
# a member can't point a "device" at another server. More can be added, comma-separated, for
# a browser whose service isn't known yet; a host also allows its subdomains.

PUSH_SERVICE_HOSTS = [
    "fcm.googleapis.com",  # Chrome, Edge, Samsung Internet, Opera and other Chromium browsers
    "updates.push.services.mozilla.com",  # Firefox
    "push.apple.com",  # Safari (web.push.apple.com)
    "notify.windows.com",  # Windows (wns2-….notify.windows.com)
    *(host.lower() for host in env_list("SUNFLECK_PUSH_HOSTS")),
]

# --- Internationalization ---------------------------------------------------------------------

LANGUAGE_CODE = "en"
# The languages Sunfleck is translated into: the same as the app's own translation files
# (frontend/src/i18n/locales), which a test checks. See docs/translating.md.
LANGUAGES = [("en", "English"), ("es", "Español")]
# The server's translations (emails, notifications): sunfleck/locale/<language>/LC_MESSAGES.
LOCALE_PATHS = [BASE_DIR / "sunfleck" / "locale"]
# Where there's no place to take a time zone from (a plant without a location): TIME_ZONE when
# it's set, otherwise the first place's (see sunfleck/places/time.py), and UTC before there's one.
TIME_ZONE = env_str("TIME_ZONE", "UTC")
TIME_ZONE_FROM_PLACES = not env_str("TIME_ZONE")
USE_I18N = True
USE_TZ = True

# --- Static files -----------------------------------------------------------------------------

STATIC_URL = "static/"
STATIC_ROOT: Path | None = Path(env_str("SUNFLECK_STATIC_ROOT", str(DATA_DIR / "static")))
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
MEDIA_ROOT = DATA_DIR / "media"

# --- Care data -------------------------------------------------------------------------------
# The care dataset (data/care in the repository; CC BY-SA 4.0). The Docker image sets this.

CARE_DATA_DIR = Path(env_str("SUNFLECK_CARE_DATA_DIR", str(BASE_DIR.parent / "data" / "care")))

# --- Background jobs --------------------------------------------------------------------------
# Huey runs scheduled jobs (reminders, weather, nightly recalculation) in the worker process
# (`manage.py run_huey`; in Docker, the `worker` command). Its queue is a SQLite file next to
# the database, so no other server is needed; set HUEY_REDIS_URL to use Redis instead.

_huey_redis_url = env_str("HUEY_REDIS_URL", "")
HUEY: dict[str, Any] = {
    "name": "sunfleck",
    "utc": True,  # periodic jobs' times are in UTC
    "immediate": False,
    "consumer": {"workers": 2, "worker_type": "thread"},
}
if _huey_redis_url:
    HUEY.update({"huey_class": "huey.RedisHuey", "url": _huey_redis_url})
else:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    HUEY.update({"huey_class": "huey.SqliteHuey", "filename": str(DATA_DIR / "huey.sqlite3")})

# --- Frontend ---------------------------------------------------------------------------------
# The built React app (frontend/dist). WhiteNoise serves its files from the site root, and
# every other non-API URL returns its index.html (see sunfleck.core.views.frontend_index).

FRONTEND_DIR = Path(env_str("SUNFLECK_FRONTEND_DIR", str(BASE_DIR.parent / "frontend" / "dist")))
if FRONTEND_DIR.is_dir():
    WHITENOISE_ROOT = FRONTEND_DIR
# Files with a content hash in their name can be cached by browsers forever: Vite's assets
# ("/assets/index-Bx3k2_aZ.js") and Django's collected static files ("base.1a2b3c4d5e6f.css").
WHITENOISE_IMMUTABLE_FILE_TEST = r"^/assets/.+-[\w-]{8,}\.\w+$|\.[0-9a-f]{12}\.\w+$"
# The installable app's manifest (see frontend/vite.config.ts).
WHITENOISE_MIMETYPES = {".webmanifest": "application/manifest+json"}

# --- Logging ----------------------------------------------------------------------------------

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"timed": {"format": "[{asctime}] {levelname} {name}: {message}", "style": "{"}},
    "handlers": {
        "console": {"class": "logging.StreamHandler"},
        "timed": {"class": "logging.StreamHandler", "formatter": "timed"},
    },
    "root": {"handlers": ["console"], "level": env_str("LOG_LEVEL", "INFO")},
    # The worker's log, with times. (Configured here, Huey doesn't add a second handler.)
    "loggers": {"huey": {"handlers": ["timed"], "level": "INFO", "propagate": False}},
}
