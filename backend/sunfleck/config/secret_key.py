"""Django's SECRET_KEY: from the environment, or made once and kept in the data folder.

Setting SECRET_KEY keeps it out of the data folder, and so out of a backup of it. Without it,
Sunfleck makes one on its first start, so installing needs no key to make by hand. Stored
secrets are encrypted with a key derived from it (see sunfleck/core/crypto.py) unless
SUNFLECK_ENCRYPTION_KEY is set, so a backup of the data folder can then decrypt them.
"""

import logging
import os
import secrets
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

logger = logging.getLogger(__name__)

FILE_NAME = "secret_key"
DEVELOPMENT_KEY = "django-insecure-development-only"  # only used with DEBUG on


def secret_key(from_env: str, *, debug: bool, data_dir: Path) -> str:
    """The key to use: the environment's, a fixed one for development, or the data folder's.

    Raises:
        ImproperlyConfigured: If the key file in the data folder is empty.
    """
    if from_env:
        return from_env
    if debug:
        return DEVELOPMENT_KEY
    return stored_key(data_dir)


def stored_key(data_dir: Path) -> str:
    """The key kept in `data_dir`, made there first if there isn't one.

    It's written to a file of its own, then linked into place, which fails if another process
    got there first: so a key is never replaced, and nobody reads one half written.

    Raises:
        ImproperlyConfigured: If the key file is empty.
    """
    path = data_dir / FILE_NAME
    if not path.exists():
        data_dir.mkdir(parents=True, exist_ok=True)
        draft = data_dir / f".{FILE_NAME}.{os.getpid()}"
        descriptor = os.open(draft, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(descriptor, "w") as file:
            file.write(secrets.token_urlsafe(48) + "\n")
        try:
            os.link(draft, path)
            logger.warning(
                "SECRET_KEY isn't set, so Sunfleck made one and keeps it in %s. A backup of "
                "the data folder holds it; see the install guide to keep it apart.",
                path,
            )
        except FileExistsError:
            pass  # another process made it first: use theirs
        finally:
            draft.unlink()
    key = path.read_text().strip()
    if not key:
        raise ImproperlyConfigured(
            f"{path} is empty. Delete it to have a new key made, or set SECRET_KEY."
        )
    return key
