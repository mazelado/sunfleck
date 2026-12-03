import os
import subprocess
import sys

import pytest

from sunfleck.config.env import env_bool, env_list, env_str, parse_email_url, public_address


def test_env_str_returns_value_when_set(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUNFLECK_TEST_VALUE", "hello")

    assert env_str("SUNFLECK_TEST_VALUE", "default") == "hello"


def test_env_str_returns_default_when_unset(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SUNFLECK_TEST_VALUE", raising=False)

    assert env_str("SUNFLECK_TEST_VALUE", "default") == "default"


@pytest.mark.parametrize("raw", ["1", "true", "True", " YES ", "on"])
def test_env_bool_recognizes_true_words(monkeypatch: pytest.MonkeyPatch, raw: str) -> None:
    monkeypatch.setenv("SUNFLECK_TEST_FLAG", raw)

    assert env_bool("SUNFLECK_TEST_FLAG") is True


@pytest.mark.parametrize("raw", ["0", "false", "No", "off", ""])
def test_env_bool_recognizes_false_words(monkeypatch: pytest.MonkeyPatch, raw: str) -> None:
    monkeypatch.setenv("SUNFLECK_TEST_FLAG", raw)

    assert env_bool("SUNFLECK_TEST_FLAG", default=True) is False


def test_env_bool_returns_default_when_unset(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SUNFLECK_TEST_FLAG", raising=False)

    assert env_bool("SUNFLECK_TEST_FLAG", default=True) is True


def test_env_bool_rejects_unknown_words(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUNFLECK_TEST_FLAG", "maybe")

    with pytest.raises(ValueError, match="SUNFLECK_TEST_FLAG must be true or false"):
        env_bool("SUNFLECK_TEST_FLAG")


def test_env_list_splits_and_trims_commas(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUNFLECK_TEST_HOSTS", " example.com, plants.local ,,")

    assert env_list("SUNFLECK_TEST_HOSTS") == ["example.com", "plants.local"]


def test_env_list_returns_copy_of_default_when_unset(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SUNFLECK_TEST_HOSTS", raising=False)
    default = ["localhost"]

    result = env_list("SUNFLECK_TEST_HOSTS", default)

    assert result == ["localhost"]
    assert result is not default


@pytest.mark.parametrize(
    ("url", "port", "use_tls", "use_ssl"),
    [
        ("smtp://mail.example.com", 25, False, False),
        ("smtp+tls://mail.example.com", 587, True, False),
        ("smtps://mail.example.com", 465, False, True),
        ("smtp+tls://mail.example.com:2525", 2525, True, False),
    ],
)
def test_parse_email_url_picks_port_and_encryption(
    url: str, port: int, use_tls: bool, use_ssl: bool
) -> None:
    options = parse_email_url(url)["OPTIONS"]

    assert options["host"] == "mail.example.com"
    assert (options["port"], options["use_tls"], options["use_ssl"]) == (port, use_tls, use_ssl)


def test_parse_email_url_decodes_credentials() -> None:
    options = parse_email_url("smtps://me%40example.com:p%40ss%2Fword@mail.example.com")["OPTIONS"]

    assert options["username"] == "me@example.com"
    assert options["password"] == "p@ss/word"


@pytest.mark.parametrize("url", ["http://mail.example.com", "smtp://", "mail.example.com"])
def test_parse_email_url_rejects_invalid_urls(url: str) -> None:
    with pytest.raises(ValueError, match="EMAIL_URL"):
        parse_email_url(url)


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        ("https://plants.example.com", ("plants.example.com", "https://plants.example.com")),
        ("https://Plants.Example.com/", ("plants.example.com", "https://plants.example.com")),
        ("http://pi.local:8000", ("pi.local", "http://pi.local:8000")),
        ("https://home.example.com/sunfleck", ("home.example.com", "https://home.example.com")),
        ("http://[fd00::1]:8000", ("[fd00::1]", "http://[fd00::1]:8000")),
        ("", None),
    ],
)
def test_the_public_address_gives_its_host_and_origin(
    url: str, expected: tuple[str, str] | None
) -> None:
    assert public_address(url) == expected


@pytest.mark.parametrize("url", ["plants.example.com", "ftp://plants.example.com", "https://"])
def test_a_public_address_that_isnt_one_is_refused(url: str) -> None:
    with pytest.raises(ValueError, match="SUNFLECK_PUBLIC_URL"):
        public_address(url)


def test_the_public_address_alone_is_allowed_and_trusted_for_signing_in() -> None:
    script = (
        "from sunfleck.config import settings;"
        "print(settings.ALLOWED_HOSTS, settings.CSRF_TRUSTED_ORIGINS)"
    )
    environment = {
        **os.environ,
        "SECRET_KEY": "test-only",
        "SUNFLECK_PUBLIC_URL": "https://plants.example.com",
        "ALLOWED_HOSTS": "pi.local",
        "CSRF_TRUSTED_ORIGINS": "http://pi.local:8000",
    }
    environment.pop("DJANGO_SETTINGS_MODULE", None)

    printed = subprocess.run(  # noqa: S603 - this test's own script
        [sys.executable, "-c", script], env=environment, capture_output=True, text=True, check=True
    ).stdout

    assert printed.strip() == (
        "['pi.local', 'plants.example.com', 'localhost', '127.0.0.1'] "
        "['http://pi.local:8000', 'https://plants.example.com']"
    )


def test_a_public_address_that_isnt_one_still_starts_with_a_warning() -> None:
    script = "from sunfleck.config import settings; print(settings.ALLOWED_HOSTS)"
    environment = {**os.environ, "SECRET_KEY": "test-only", "SUNFLECK_PUBLIC_URL": "example.com"}
    environment.pop("DJANGO_SETTINGS_MODULE", None)
    environment.pop("ALLOWED_HOSTS", None)

    done = subprocess.run(  # noqa: S603 - this test's own script
        [sys.executable, "-c", script], env=environment, capture_output=True, text=True, check=True
    )

    assert done.stdout.strip() == "['localhost', '127.0.0.1']"
    assert "SUNFLECK_PUBLIC_URL must be an address" in done.stderr
