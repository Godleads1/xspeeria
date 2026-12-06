"""ADR-114: the approved list of known secret-scan findings accepts only exact findings.

Run as a subprocess, because CI acts on the exit code.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

REPO_ROOT = Path(__file__).resolve().parents[3]
SCRIPT = REPO_ROOT / "scripts" / "gitleaks_known_findings.py"
LIST = REPO_ROOT / ".github" / "gitleaks-known-findings.json"

GOOD = {
    "fingerprint": "a" * 40 + ":backend/tests/x.py:generic-api-key:12",
    "reason": "test value",
    "approved_by": "owner",
    "approved_on": "2026-12-01",
}


def _run(tmp_path: Path, data: Any, *extra: str) -> subprocess.CompletedProcess[str]:
    path = tmp_path / "list.json"
    path.write_text(json.dumps(data), encoding="utf-8")
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--list", str(path), *extra],
        capture_output=True,
        text=True,
        check=False,
    )


def test_the_committed_list_passes_and_writes_only_its_fingerprints(tmp_path: Path) -> None:
    out = tmp_path / "ignore"
    result = subprocess.run(
        [sys.executable, str(SCRIPT), "--write", str(out)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    expected = [e["fingerprint"] for e in json.loads(LIST.read_text())["findings"]]
    assert (out / ".gitleaksignore").read_text().splitlines() == expected


@pytest.mark.parametrize(
    ("change", "message"),
    [
        # No commit: would accept the same spot in every commit, past and future.
        ({"fingerprint": "backend/tests/x.py:generic-api-key:12"}, "fingerprint must be"),
        ({"fingerprint": "a" * 40 + ":backend/*:generic-api-key:12"}, "fingerprint must be"),
        ({"fingerprint": "abc123:backend/tests/x.py:generic-api-key:12"}, "fingerprint must be"),
        ({"fingerprint": "a" * 40 + ":backend/tests/x.py:generic-api-key:12\n#"}, "fingerprint"),
        ({"reason": " "}, "reason must not be empty"),
        ({"approved_by": ""}, "approved_by must not be empty"),
        ({"approved_on": "1 Dec"}, "approved_on must be"),
        ({"expires": "never"}, "must have exactly the keys"),
    ],
)
def test_anything_but_an_exact_approved_finding_is_refused(
    tmp_path: Path, change: dict[str, str], message: str
) -> None:
    result = _run(tmp_path, {"findings": [GOOD | change]})
    assert result.returncode == 1
    assert message in result.stderr


def test_duplicates_and_unknown_top_level_keys_are_refused(tmp_path: Path) -> None:
    assert "duplicate" in _run(tmp_path, {"findings": [GOOD, GOOD]}).stderr
    result = _run(tmp_path, {"findings": [GOOD], "allow_all": True})
    assert result.returncode == 1 and "unknown top-level keys" in result.stderr


def test_nothing_is_written_when_the_list_is_refused(tmp_path: Path) -> None:
    out = tmp_path / "ignore"
    bad = GOOD | {"fingerprint": "backend/tests/x.py:generic-api-key:12"}
    assert _run(tmp_path, {"findings": [bad]}, "--write", str(out)).returncode == 1
    assert not (out / ".gitleaksignore").exists()
