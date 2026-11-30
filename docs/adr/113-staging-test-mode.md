# ADR-113 — A Test Mode for the Online Test Server (`APP_ENV=staging`)

| Attribute | Value |
|---|---|
| **Status** | **IMPLEMENTED** — 2026-11-30. The server kit has not been run on a real server yet; CI does not run (GitHub billing). |
| **Decision ID** | DEC-125 |
| **Authority** | Owner, 2026-11-30: "a" (Option A, "a proper staging test mode", in the Claude Doc "Xspeeria test server on AWS (Stockholm)"). |
| **Changes** | Every rule that allowed a test helper only with `APP_ENV=local` (ADR-027, ADR-037, ADR-054, and the bank-name, identity, limits and robot-customer helpers) now allows it with `local` **or** `staging`. `development` and `production` still refuse. |

## Context

The test helpers (pretend bank, codes printed instead of sent, the camera-free face check, the
identity and bank-name bypasses, raised test limits, robot customers, demo data) were allowed only
on a developer's own computer. Testers outside that computer need the same helpers on a server
reachable over the internet, still with fake data only.

## Decision

1. **`Settings.test_helpers_allowed`** is true for `APP_ENV=local` and `APP_ENV=staging` only.
   Every helper check (start-up refusals, the `/api/v1/dev/...` routes, the identity bypass in
   limits, offers and tier checks, and the `pretend_bank`, `seed_demo` and `reset_local_data`
   commands) uses it. Start-up messages read "… is allowed only with APP_ENV=local or staging".
2. **`production` and `development` refuse every helper**, exactly as before. The live service
   never sets `staging`.
3. **Still strict in staging:** the staff-console cookie is `Secure`, request logging expects
   HTTPS, CORS is a fixed list, docs are off, the database login is the limited app role.
4. **A visible TEST strip.** The web app (`EXPO_PUBLIC_TEST_BANNER=1`) and the staff console
   (`NEXT_PUBLIC_TEST_BANNER=1`) show "Test version / Test console: fake people and fake money
   only" on every screen. Both flags are build-time; live builds never set them.
5. **The server kit** in `deploy/staging/` (Docker Compose: PostgreSQL 16, the API, the console,
   Caddy serving the web app with automatic HTTPS on `test-api`, `test-admin`, `test-app`).
   - `setup.sh` makes every secret on the server itself (`staging.env`, `db.env`, mode 600,
     git-ignored), never prints them, and never needs them elsewhere.
   - Migrations and the pretend banks run as the database owner; the API runs as
     `xspeeria_api`, a login role inside `xspeeria_app` (ADR-094).
   - One API process (`WEB_CONCURRENCY=1`): the pretend bank is in memory and background jobs
     must run once.
   - Only ports 80 and 443 are published; the database has no published port.
6. **Fake data only.** No real customer, money, ID document or live provider key on the test
   server. Because nothing real is held, the data-location rule for payment data (DEC-096) does
   not apply to it; it does still apply to the live service.

## Consequences

- A misconfigured live server set to `staging` would accept the helpers. Mitigations: the live
  deployment sets `APP_ENV=production` in the image (ADR-089) and its own settings; the TEST
  strip makes such a mistake visible; the helpers move no real money (the pretend bank has no
  network access).
- Sign-in codes go to the server log; testers use the demo people or `./setup.sh codes`.
- `postgres` and `caddy` images are pulled by tag on the test server (not pinned by digest).

## Evidence

- `backend/tests/unit/test_staging_test_mode.py`: staging allows each helper; development and
  production refuse each; the dev routes exist only with staging or local plus the pretend bank;
  the commands refuse development and production.
- `mobile/__tests__/test-banner.test.tsx`, `admin/__tests__/test-banner.test.tsx`.
- Rehearsed on a local PostgreSQL 16 (2026-11-30): migrations as owner, the `xspeeria_api` role
  SQL from `setup.sh`, currencies and demo data as `xspeeria_api`, pretend banks as owner, the
  API started with `APP_ENV=staging` and every helper on, `/health/ready` 200, a demo customer
  signed in to the face check. The Docker images and Caddy were **not** built here (the image
  registries refused this machine): **UNKNOWN — NOT VERIFIED** until the first server start.
