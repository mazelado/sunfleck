# Common development commands. Run `make help` to list them.

BACKEND := cd backend &&
FRONTEND := cd frontend &&
DEV_ENV := DEBUG=true
# npm writes this when it installs. If package-lock.json is newer (after a `git pull` that
# changed the frontend's dependencies), `make dev` reinstalls them first. The backend's
# dependencies need nothing similar: `uv run` installs what's missing itself.
FRONTEND_DEPS := frontend/node_modules/.package-lock.json

.DEFAULT_GOAL := help
.PHONY: help setup dev dev-backend dev-frontend dev-worker migrate migrations superuser test test-backend \
	test-frontend e2e screenshots lint lint-backend lint-frontend format api-types stability-baseline \
	messages compile-messages docker

help: ## Show this help
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  make %-14s %s\n", $$1, $$2}'

setup: ## Install dependencies and the pre-commit hooks
	$(BACKEND) uv sync
	$(FRONTEND) npm ci
	uv run --project backend pre-commit install

dev: migrate $(FRONTEND_DEPS) ## Run the app at http://localhost:5173 (Ctrl+C stops it)
	@echo "Starting... open http://localhost:5173 once Vite reports it's ready."
	@$(MAKE) --no-print-directory -j3 dev-backend dev-frontend dev-worker

dev-backend: ## Run only the Django server (port 8000)
	$(BACKEND) $(DEV_ENV) uv run python manage.py runserver

dev-frontend: $(FRONTEND_DEPS) ## Run only the Vite dev server (port 5173)
	$(FRONTEND) npm run dev

dev-worker: ## Run only the background worker (reminders, weather, nightly jobs)
	$(BACKEND) $(DEV_ENV) uv run python manage.py run_huey

migrate: ## Apply database migrations
	$(BACKEND) $(DEV_ENV) uv run python manage.py migrate

migrations: ## Create migrations after changing models
	$(BACKEND) $(DEV_ENV) uv run python manage.py makemigrations

superuser: ## Create an admin account for the Django admin (/admin)
	$(BACKEND) $(DEV_ENV) uv run python manage.py createsuperuser

test: test-backend test-frontend ## Run all tests

test-backend: ## Run the backend tests
	$(BACKEND) uv run pytest

test-frontend: ## Run the frontend tests
	$(FRONTEND) npm test

e2e: ## Run the browser tests against a production build (starts its own server)
	$(FRONTEND) npm run build
	$(FRONTEND) npm run e2e

screenshots: ## Make the README's screenshots again, of a demo household (docs/images)
	$(FRONTEND) npm run build
	$(FRONTEND) npm run screenshots

lint: lint-backend lint-frontend ## Run every check that CI runs (except tests)

lint-backend: ## Check backend formatting, lint rules, types, migrations and translations
	$(BACKEND) uv run ruff format --check . ../plugins
	$(BACKEND) uv run ruff check . ../plugins
	$(BACKEND) uv run mypy . ../plugins
	$(BACKEND) $(DEV_ENV) uv run python manage.py makemigrations --check --dry-run
	@# The server's translations: each must keep the English text's placeholders. Needs gettext.
	@if command -v msgfmt >/dev/null; then \
		for po in backend/sunfleck/locale/*/LC_MESSAGES/django.po; do \
			[ ! -e "$$po" ] || msgfmt --check -o /dev/null "$$po" || exit 1; done; \
	else echo "Skipped checking the server's translations: install gettext (msgfmt)."; fi

lint-frontend: ## Check frontend formatting, lint rules, and types
	$(FRONTEND) npm run format:check
	$(FRONTEND) npm run lint
	$(FRONTEND) npm run typecheck
	$(FRONTEND) npm run check:unused

format: ## Fix formatting and auto-fixable lint problems
	$(BACKEND) uv run ruff format . ../plugins
	$(BACKEND) uv run ruff check --fix . ../plugins
	$(FRONTEND) npm run format
	$(FRONTEND) npx eslint --fix .

$(FRONTEND_DEPS): frontend/package-lock.json
	@echo "The frontend's dependencies have changed: installing them..."
	$(FRONTEND) npm ci
	@touch $@

api-types: ## Regenerate frontend API types after changing the backend API
	$(BACKEND) $(DEV_ENV) uv run python manage.py export_openapi_schema \
		--api sunfleck.config.api.api --indent 2 --sorted --output ../frontend/src/api/openapi.json
	$(FRONTEND) npm run api-types

stability-baseline: ## Record the API and plugin interface after adding to them; see docs/stability.md
	$(BACKEND) $(DEV_ENV) uv run python manage.py stability_baseline

compile-messages: ## Compile the server's translations, to see them when running locally (needs gettext)
	$(BACKEND) $(DEV_ENV) uv run python manage.py compilemessages --ignore=.venv

messages: ## Update the server's translation files (add a language with LOCALE=de); see docs/translating.md
	$(BACKEND) $(DEV_ENV) uv run python manage.py makemessages $(if $(LOCALE),--locale $(LOCALE),--all) \
		--ignore=.venv --ignore="*/tests/*" --no-obsolete

docker: ## Build the production Docker image as sunfleck:dev
	docker build --file docker/Dockerfile --tag sunfleck:dev .
