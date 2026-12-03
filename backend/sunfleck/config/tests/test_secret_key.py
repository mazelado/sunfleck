import os
import stat
import subprocess
import sys
from pathlib import Path

import pytest
from django.core.exceptions import ImproperlyConfigured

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
