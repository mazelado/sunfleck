"""Django's SECRET_KEY: from the environment, or made once and kept in the data folder.

Setting SECRET_KEY keeps it out of the data folder, and so out of a backup of it. Without it,
Sunfleck makes one on its first start, so installing needs no key to make by hand. Stored
secrets are encrypted with a key derived from it (see sunfleck/core/crypto.py) unless
SUNFLECK_ENCRYPTION_KEY is set, so a backup of the data folder can then decrypt them.
"""

import logging
import os
import secrets
import time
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
    got there first: so a key is never replaced, and nobody reads one half written. On a drive
    without links (exFAT or FAT32, as on many USB drives, and some network shares), the file is
    created only if it doesn't exist yet, then written; another process that finds it empty
    meanwhile waits for it.

    Raises:
        ImproperlyConfigured: If the key file is empty.
    """
    path = data_dir / FILE_NAME
    wait = False
    if not path.exists():
        data_dir.mkdir(parents=True, exist_ok=True)
        key = secrets.token_urlsafe(48) + "\n"
        draft = data_dir / f".{FILE_NAME}.{os.getpid()}"
        _write(draft, key, os.O_TRUNC)
        try:
            os.link(draft, path)
            _made(path)
        except FileExistsError:
            pass  # another process made it first: use theirs
        except OSError:
            wait = not _create(path, key)
        finally:
            draft.unlink()
    return _read(path, wait=wait)


# Waiting for another process to write the key it just created, on a drive without links.
READ_TRIES = 20
READ_PAUSE_SECONDS = 0.05
_pause = time.sleep  # replaced in tests


def _write(path: Path, text: str, flags: int) -> None:
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | flags, 0o600)
    with os.fdopen(descriptor, "w") as file:
        file.write(text)


def _create(path: Path, key: str) -> bool:
    """Create the key file without links; False if another process created it first."""
    try:
        _write(path, key, os.O_EXCL)
    except FileExistsError:
        return False
    _made(path)
    return True


def _made(path: Path) -> None:
    logger.warning(
        "SECRET_KEY isn't set, so Sunfleck made one and keeps it in %s. A backup of "
        "the data folder holds it; see the install guide to keep it apart.",
        path,
    )


def _read(path: Path, *, wait: bool) -> str:
    """The key in the file. With `wait`, an empty file is read again for a moment first: it
    was just created by another process that's writing it."""
    for _ in range(READ_TRIES if wait else 1):
        key = path.read_text().strip()
        if key:
            return key
        _pause(READ_PAUSE_SECONDS)
    raise ImproperlyConfigured(
        f"{path} is empty. Delete it to have a new key made, or set SECRET_KEY."
    )
