import os
import stat
import subprocess
import sys
from pathlib import Path

import pytest
from django.core.exceptions import ImproperlyConfigured

from sunfleck.config import secret_key as secret_key_module
from sunfleck.config.secret_key import DEVELOPMENT_KEY, FILE_NAME, secret_key


def test_a_key_in_the_environment_always_wins(tmp_path: Path) -> None:
    (tmp_path / FILE_NAME).write_text("from-the-file\n")

    assert secret_key("from-the-environment", debug=False, data_dir=tmp_path) == (
        "from-the-environment"
    )


def test_development_uses_a_fixed_key_and_makes_no_file(tmp_path: Path) -> None:
    assert secret_key("", debug=True, data_dir=tmp_path) == DEVELOPMENT_KEY
    assert not (tmp_path / FILE_NAME).exists()


def test_without_one_a_key_is_made_once_and_kept(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    data_dir = tmp_path / "data"

    first = secret_key("", debug=False, data_dir=data_dir)
    again = secret_key("", debug=False, data_dir=data_dir)

    assert len(first) >= 50
    assert again == first
    path = data_dir / FILE_NAME
    assert stat.S_IMODE(path.stat().st_mode) == 0o600  # only Sunfleck can read it
    assert os.listdir(data_dir) == [FILE_NAME]  # no draft left behind
    # Said once, when it's made.
    assert [record.levelname for record in caplog.records] == ["WARNING"]
    assert str(path) in caplog.text


def test_an_empty_key_file_is_refused_not_replaced(tmp_path: Path) -> None:
    (tmp_path / FILE_NAME).write_text("\n")

    with pytest.raises(ImproperlyConfigured, match="Delete it"):
        secret_key("", debug=False, data_dir=tmp_path)
    assert (tmp_path / FILE_NAME).read_text() == "\n"


def test_processes_starting_together_agree_on_one_key(tmp_path: Path) -> None:
    script = (
        "import sys; from pathlib import Path;"
        "from sunfleck.config.secret_key import stored_key;"
        "print(stored_key(Path(sys.argv[1])))"
    )
    processes = [
        subprocess.Popen(  # noqa: S603 - this test's own script and folder
            [sys.executable, "-c", script, str(tmp_path)], stdout=subprocess.PIPE, text=True
        )
        for _ in range(4)
    ]
    keys = {process.communicate()[0].strip() for process in processes}

    assert keys == {(tmp_path / FILE_NAME).read_text().strip()}


def no_links(source: object, target: object) -> None:
    raise PermissionError(1, "Operation not permitted")  # what exFAT and FAT32 answer


def test_a_drive_without_links_still_gets_a_key(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    monkeypatch.setattr(os, "link", no_links)

    first = secret_key("", debug=False, data_dir=tmp_path)
    again = secret_key("", debug=False, data_dir=tmp_path)

    assert len(first) >= 50
    assert again == first
    assert stat.S_IMODE((tmp_path / FILE_NAME).stat().st_mode) == 0o600
    assert os.listdir(tmp_path) == [FILE_NAME]
    assert [record.levelname for record in caplog.records] == ["WARNING"]


def test_without_links_a_key_being_written_is_waited_for(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(os, "link", no_links)
    path = tmp_path / FILE_NAME
    real_open = os.open

    def another_process_first(file: str | os.PathLike[str], flags: int, mode: int = 0o777) -> int:
        # Another process creates the file just before this one, and writes it a moment later.
        if Path(file) == path and flags & os.O_EXCL and not path.exists():
            path.write_text("")
            monkeypatch.setattr(secret_key_module, "_pause", lambda _: path.write_text("theirs\n"))
        return real_open(file, flags, mode)

    monkeypatch.setattr(os, "open", another_process_first)

    assert secret_key("", debug=False, data_dir=tmp_path) == "theirs"
