"""ADR-113 (owner 2026-11-30: "a"): the online test server may use the test helpers.

``APP_ENV=staging`` is the fake-data test server. It may use the same helpers as a developer's
computer (pretend bank, codes printed instead of sent, camera-free face check, identity and
bank-name bypasses, raised limits, robot customers, demo data). ``development`` and
``production`` still refuse every one of them, so the live app can never switch them on.
"""

from __future__ import annotations

import asyncio
from typing import Any

import pytest

from app.cli import pretend_bank as pretend_bank_cli
from app.cli import reset_local_data, seed_demo
from app.core.config import Settings
from app.main import build_auth_runtime, create_app
from tests.production_settings import PRODUCTION_KEYS

#: Every helper switched on through ``build_auth_runtime``, with the word its refusal names.
HELPERS: dict[str, str] = {
    "pretend_bank": "PRETEND_BANK",
    "dev_sms": "DEV_SMS",
    "dev_email": "DEV_EMAIL",
    "face_check_dev": "FACE_CHECK_DEV",
    "kyc_dev_bypass": "KYC_DEV_BYPASS",
    "bank_check_dev": "BANK_CHECK_DEV",
    "test_limits_dev": "TEST_LIMITS_DEV",
    "demo_autopilot": "DEMO_AUTOPILOT",
}


def _settings(env: str, **flags: Any) -> Settings:
    extra: dict[str, Any] = dict(PRODUCTION_KEYS) if env == "production" else {}
    return Settings.model_validate({"app_env": env, **extra, **flags})


def test_only_local_and_staging_allow_the_helpers() -> None:
    assert _settings("local").test_helpers_allowed
    assert _settings("staging").test_helpers_allowed
    assert not _settings("development").test_helpers_allowed
    assert not _settings("production").test_helpers_allowed


@pytest.mark.parametrize("flag", sorted(HELPERS))
def test_the_test_server_may_switch_each_helper_on(flag: str) -> None:
    build_auth_runtime(_settings("staging", **{flag: True}))


@pytest.mark.parametrize("env", ["development", "production"])
@pytest.mark.parametrize("flag", sorted(HELPERS))
def test_everywhere_else_refuses_each_helper(flag: str, env: str) -> None:
    with pytest.raises(ValueError, match=rf"{HELPERS[flag]} is allowed only with APP_ENV=local"):
        build_auth_runtime(_settings(env, **{flag: True}))


def test_the_whole_test_server_starts_with_every_helper_on() -> None:
    every = {flag: True for flag in HELPERS}
    rt = build_auth_runtime(_settings("staging", **every))
    assert rt.pretend_bank is not None and rt.sms is not None and rt.email is not None


def _paths(settings: Settings) -> set[str]:
    found: set[str] = set()
    for r in create_app(settings).routes:
        found.add(getattr(r, "path", ""))
        if hasattr(r, "effective_candidates"):  # routers FastAPI includes lazily
            found.update(getattr(c, "path", "") for c in r.effective_candidates())
    return found


def test_the_pretend_transfer_button_exists_only_on_the_test_server_and_locally() -> None:
    def dev(paths: set[str]) -> set[str]:
        return {p for p in paths if p.startswith("/api/v1/dev/")}

    assert dev(_paths(_settings("staging", pretend_bank=True)))
    assert dev(_paths(_settings("local", pretend_bank=True)))
    assert not dev(_paths(_settings("staging")))  # the pretend bank must be on as well
    assert not dev(_paths(_settings("production")))


@pytest.mark.parametrize(
    ("module", "call"),
    [
        (seed_demo, lambda: seed_demo.seed()),
        (pretend_bank_cli, lambda: pretend_bank_cli._main()),  # noqa: SLF001
        (reset_local_data, lambda: reset_local_data._main(True)),  # noqa: SLF001
    ],
)
@pytest.mark.parametrize("env", ["development", "production"])
def test_demo_data_tools_refuse_outside_local_and_staging(
    monkeypatch: pytest.MonkeyPatch, module: Any, call: Any, env: str
) -> None:
    monkeypatch.setattr(module, "get_settings", lambda: _settings(env))
    with pytest.raises(SystemExit, match="local or staging only"):
        asyncio.run(call())
