# The test server (fake data only)

ADR-113. One machine runs everything: the database, the API, the staff console and the web
version of the app, behind Caddy (automatic HTTPS).

| Address | What |
|---|---|
| `https://test-app.<domain>` | The app in a browser, with a yellow TEST strip on every screen |
| `https://test-admin.<domain>` | The staff console, with the same strip |
| `https://test-api.<domain>` | The API (`/health` answers `{"status":"ok"}`) |

**Fake people and the pretend bank only.** Never put a real customer, real money, a real ID
document or a live provider key on this server. `APP_ENV=staging` is what allows the pretend
bank, printed sign-in codes, the camera-free face check and the demo people; production and
development refuse to start with any of them on.

## Before the first start

1. A server running Ubuntu 24.04, with only ports 80 and 443 open to the internet (and SSH from
   your own address).
2. Three DNS A records pointing at the server's fixed (Elastic) IP: `test-app`, `test-admin`,
   `test-api`. Caddy cannot get certificates until they resolve.
3. A copy of this repository on the server (`git clone`).

## Commands (run in this folder)

```bash
sudo ./setup.sh install                        # once: installs Docker; log out and in again
./setup.sh start xspeeria.com you@example.com  # builds, makes keys, sets up the database, starts
./setup.sh codes                               # sign-in codes from the last 30 minutes
./setup.sh logs                                # everything the server prints
git pull && ./setup.sh update                  # a new version: rebuild, update tables, restart
./setup.sh stop
./setup.sh wipe                                # deletes every test person and record (asks first)
```

`start` prints the demo customers, their PIN, and the demo staff with one-time passwords. Keep
that output to yourself; it is only for the test server.

## Where the secrets are

`setup.sh` makes them on the server, in `staging.env` and `db.env` (readable only by you). They
are never printed, never committed (`.gitignore`), and should never be copied anywhere else.
Nothing here is needed on the live service, which gets its own keys from the secrets manager.

## How the database is set up

Tables are created and updated as the database owner. The API then signs in as `xspeeria_api`,
which only has the rights of `xspeeria_app` (ADR-094). The pretend banks are added by the owner,
because the app's own login may not add partners.

## Known limits

- The pretend bank lives in memory, so the API runs as one process, and a restart forgets
  transfers in progress.
- Sign-in codes go to the server log, not to phones or inboxes. Use the demo people, or
  `./setup.sh codes`.
- The `postgres` and `caddy` images are pulled by tag, not pinned by digest.
- No backups: a wipe or a lost disk loses the test data, which is fine for fake data.
