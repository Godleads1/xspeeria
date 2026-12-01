# ADR-114 — Known Secret-Scan Findings, Accepted One by One

| Attribute | Value |
|---|---|
| **Status** | **IMPLEMENTED** — 2026-12-01 |
| **Decision ID** | DEC-127 |
| **Authority** | Owner, 2026-12-01: "Allow these 4 only" (asked how to clear the full-history secret scan failing on four test values). |
| **Changes** | The CI rule "no allowlist, no baseline, no ignore file" (secret scan, `check_sensitive_files.py`). The scanner configuration `.github/gitleaks.toml` is unchanged and still suppresses nothing. |

## Context

GitHub Actions ran again on 1 Dec 2026 after a billing pause. The secret scan walks every commit
and found four `generic-api-key` matches, all test values in old commits:

- a well-known leaked password the staff-password check must refuse (`test_security_checklist.py`);
- a fixed `Idempotency-Key` UUID in a test request (`test_new_corridors.py`).

Neither is a credential. Because they are in history, no change to the current files clears the
scan, and every suppression channel was deliberately closed. The choices were to accept these
exact findings, scan only new commits, or rewrite history (force-push `main`).

## Decision

1. **One exception channel:** `.github/gitleaks-known-findings.json`. Each entry is one exact
   Gitleaks fingerprint, `<40-hex commit>:<file>:<rule>:<line>`, with a reason, who approved it and
   when. Today it holds the four findings above.
2. **`scripts/gitleaks_known_findings.py`** refuses the fingerprint form without a commit (it would
   accept the same spot in every commit, including future ones), wildcards, comments, blank or
   duplicate entries, missing reasons or approvals, and unknown keys.
3. **At scan time** the script writes the fingerprints to a `.gitleaksignore` in the runner's temp
   folder, outside the checkout, passed explicitly with `--gitleaks-ignore-path`. A committed
   `.gitleaksignore` is still rejected; inline `gitleaks:allow` is still ignored; the config
   still has no allowlist.
4. **Adding an entry needs the owner's approval** in the pull request, and only for a value shown
   not to be a credential. A real secret is rotated, never listed.

## Consequences

- The same value in any other commit, file or line still fails the scan.
- The canary (a planted private key) still runs without the list and must still be detected.
- Checked on 2026-12-01 with the pinned Gitleaks 8.30.1: full history, 4 findings without the
  list, none with it; a new planted private key is still found with the list applied.

## Evidence

- `backend/tests/unit/test_gitleaks_known_findings.py`: the committed list passes and writes exactly
  its fingerprints; a missing commit, a short commit, a wildcard, an embedded newline, empty reason
  or approval, a bad date, an extra key, duplicates and unknown top-level keys are each refused, and
  nothing is written when refused.
