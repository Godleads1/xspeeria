#!/usr/bin/env python3
"""Check the approved list of known secret-scan findings and write it out for Gitleaks (ADR-114).

The secret scan walks the whole history, so a false positive in an old commit (a test
value that merely looks like a key) fails every pull request forever: no change to the
current files can remove it. ADR-114 lets the owner accept such findings one by one, in
`.github/gitleaks-known-findings.json`, and nowhere else.

This script is the only route from that list to the scanner. It refuses anything that
would accept more than one exact finding:

  * every fingerprint must be the full four-part form ``<40-hex commit>:<file>:<rule>:<line>``.
    Gitleaks also accepts ``<file>:<rule>:<line>`` with no commit, which would accept the
    same spot in EVERY commit, past and future; that form is refused;
  * no wildcards, comments, blank or duplicate entries;
  * each entry has a reason, ``approved_by`` and an ISO ``approved_on`` date;
  * no unknown keys, so a new kind of exception has to be added here deliberately.

Usage:
    python3 scripts/gitleaks_known_findings.py                # check only
    python3 scripts/gitleaks_known_findings.py --write DIR    # also write DIR/.gitleaksignore

CI passes DIR to ``gitleaks git --gitleaks-ignore-path``. A `.gitleaksignore` committed to the
repository is still rejected by `check_sensitive_files.py`.
"""

from __future__ import annotations

import datetime as dt
import json
import re
import sys
from pathlib import Path

LIST = Path(__file__).resolve().parents[1] / ".github" / "gitleaks-known-findings.json"

FINGERPRINT = re.compile(r"^[0-9a-f]{40}:[A-Za-z0-9_./-]+:[a-z0-9-]+:[1-9][0-9]*$")
TOP_KEYS = {"_comment", "findings"}
ENTRY_KEYS = {"fingerprint", "reason", "approved_by", "approved_on"}


def problems(data: object) -> list[str]:
    """Every reason the list is unacceptable; empty when it is fine."""
    if not isinstance(data, dict):
        return ["the file must be a JSON object"]
    out: list[str] = []
    extra = set(data) - TOP_KEYS
    if extra:
        out.append(f"unknown top-level keys: {sorted(extra)}")
    findings = data.get("findings")
    if not isinstance(findings, list):
        return [*out, '"findings" must be a list']
    seen: set[str] = set()
    for i, entry in enumerate(findings):
        where = f"findings[{i}]"
        if not isinstance(entry, dict):
            out.append(f"{where} must be an object")
            continue
        if set(entry) != ENTRY_KEYS:
            out.append(f"{where} must have exactly the keys {sorted(ENTRY_KEYS)}")
            continue
        fp = entry["fingerprint"]
        if not isinstance(fp, str) or not FINGERPRINT.fullmatch(fp):
            out.append(f"{where}: fingerprint must be <40-hex commit>:<file>:<rule>:<line>")
        elif fp in seen:
            out.append(f"{where}: duplicate fingerprint")
        else:
            seen.add(fp)
        for key in ("reason", "approved_by"):
            if not isinstance(entry[key], str) or not entry[key].strip():
                out.append(f"{where}: {key} must not be empty")
        try:
            dt.date.fromisoformat(str(entry["approved_on"]))
        except ValueError:
            out.append(f"{where}: approved_on must be a YYYY-MM-DD date")
    return out


def main(argv: list[str]) -> int:
    path = LIST
    write_dir: Path | None = None
    args = list(argv)
    if args[:1] == ["--list"] and len(args) >= 2:
        path, args = Path(args[1]), args[2:]
    if args[:1] == ["--write"] and len(args) == 2:
        write_dir = Path(args[1])
    elif args:
        print(__doc__, file=sys.stderr)
        return 2
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"gitleaks known findings: cannot read {path.name}: {exc}", file=sys.stderr)
        return 1
    found = problems(data)
    if found:
        for problem in found:
            print(f"gitleaks known findings: {problem}", file=sys.stderr)
        return 1
    fingerprints = [entry["fingerprint"] for entry in data["findings"]]
    if write_dir is not None:
        write_dir.mkdir(parents=True, exist_ok=True)
        (write_dir / ".gitleaksignore").write_text(
            "".join(f"{fp}\n" for fp in fingerprints), encoding="utf-8"
        )
    print(f"gitleaks known findings: {len(fingerprints)} approved, each one exact finding")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
