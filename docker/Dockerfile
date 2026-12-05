# syntax=docker/dockerfile:1

# Base images are pinned by digest, so a release can be rebuilt exactly and doesn't trust
# whatever a tag points at that day. Dependabot opens pull requests to update them.

# --- Stage 1: build the React frontend ---------------------------------------------------------
FROM node:26-alpine@sha256:6bd9ab43c0ec0190ca7b2d193906cb8b7edf6e7f4afa43ddeccd6452710bffb5 AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Stage 2: install Python dependencies (uv isn't needed in the final image) -----------------
FROM python:3.15-slim@sha256:08a4c22c92b79ec821a7ad49768480039ee5b7accac3955228e75366e30abc8e AS python-deps
COPY --from=ghcr.io/astral-sh/uv:0.11.32@sha256:df4cae8f3a96d175e2e5f992e597550000edbe78fdc2594d5cd8de1a217f504c /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/app/.venv
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
# Built-in plugins are packages of their own; installed as regular packages, not links.
COPY plugins/ /app/plugins/
RUN uv sync --locked --no-dev --extra postgres --extra redis --no-editable

# --- Stage 3: compile the server's translations (gettext isn't needed in the final image) -------
FROM python-deps AS translations
RUN apt-get update && apt-get install --yes --no-install-recommends gettext \
    && rm -rf /var/lib/apt/lists/*
COPY backend/ ./
RUN SECRET_KEY=build-only /app/.venv/bin/python manage.py compilemessages --ignore=.venv

# --- Stage 4: the application image ------------------------------------------------------------
FROM python:3.15-slim@sha256:08a4c22c92b79ec821a7ad49768480039ee5b7accac3955228e75366e30abc8e AS app
WORKDIR /app/backend
COPY --from=python-deps /app/.venv /app/.venv
COPY backend/ ./
COPY --from=translations /app/backend/sunfleck/locale ./sunfleck/locale
COPY --from=frontend /src/frontend/dist /app/frontend
# The care dataset (CC BY-SA 4.0): care profiles, genera and species.
COPY data/care/ /app/data/care/
COPY --chmod=755 docker/entrypoint.sh /app/entrypoint.sh

ENV PATH=/app/.venv/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    SUNFLECK_DATA_DIR=/data \
    SUNFLECK_STATIC_ROOT=/app/static \
    SUNFLECK_FRONTEND_DIR=/app/frontend \
    SUNFLECK_CARE_DATA_DIR=/app/data/care

# Static files are collected at build time; the placeholder key is used only for this step.
# Its data folder is thrown away: anything left in /data is copied into every new volume, owned
# by root. The job queue was, which stopped the worker.
RUN SECRET_KEY=build-only SUNFLECK_DATA_DIR=/tmp/build-data python manage.py collectstatic --noinput \
    && rm -rf /tmp/build-data

# A gzipped copy of each of the app's files (its code is ~2 MB, ~0.8 MB gzipped), which
# WhiteNoise sends to browsers that accept it. (collectstatic above does this for Django's own
# files, but the app's files are served from where they are.) No Brotli: it needs another package.
RUN python -m whitenoise.compress --quiet --no-brotli /app/frontend

RUN useradd --system --uid 1000 --home-dir /data sunfleck \
    && mkdir -p /data \
    && chown sunfleck /data
USER sunfleck
VOLUME /data
EXPOSE 8000

# The web server answers its health endpoint; the worker shows it has finished a job recently.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD ["python", "-m", "sunfleck.core.healthcheck"]

ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["web"]
