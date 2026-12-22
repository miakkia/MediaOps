# Changelog

All notable changes to MediaOps are documented here.

## [Unreleased]

Future changes will be documented here before the next release.

## [1.2.3] - 2026-12-21

### Security maintenance

- Update both Node.js image stages to 26.15.1 LTS on Alpine 3.24 (critical CVE-2026-143945 and December 9 security fixes).
- Resolve the Discord.js transitive HTTP dependency Undici to 6.29.2 (four December security fixes).
- Update the companion Router to Python 3.13.18 on Alpine 3.24, refresh Alpine security packages, and retain patched urllib3/certifi minimums.
- Remove pip/ensurepip and their bundled vulnerable libraries from the production Router; audit installed packages in a separate tooling container.
- Require explicit runtime security checks and image scans before publishing; weekly scans cover both published stable images.
- Make automated test discovery explicit so root-level and nested tests are executed.
- Preserve existing provider configuration, persistent data and non-root identities. No feature or provider migration is intended.

See [the v1.2.3 release notes](docs/releases/v1.2.3.md) for the advisory details and upgrade steps.

## [1.2.2] - 2026-09-23

### Corrective maintenance release

MediaOps 1.2.2 fixes two runtime compatibility issues discovered after the 1.2.1 security maintenance release.

### Fixed

- **Ombi missed-webhook recovery:** the companion Router can optionally reconcile recent Ombi movie/TV requests so Admin-origin requests or other missed webhook events can still appear in the Discord request Forum.
- **Reconciliation duplicate protection:** webhook delivery and reconciliation share the same serialized lifecycle/index checks, preventing the normal single-worker Router from creating duplicate Forum threads for the same tracked request.
- **Deleted Discord thread recovery:** reconciliation verifies a tracked Discord thread with the bot API before recreating it. Recreation occurs only after Discord definitively reports the channel missing; unavailable/ambiguous checks fail closed.
- **Ombi lifecycle parsing:** reconciliation parses Ombi boolean-like fields strictly, preventing string values such as `"false"` from being interpreted as denied. Availability is authoritative when Ombi reports media as available.
- **Reconciled metadata:** when request-list data lacks artwork, the Router queries Ombi's media-info endpoint and can refresh the existing Forum starter message in place with poster and overview metadata.
- **Reconciliation diagnostics:** reconciliation summaries include ignored-reason categories without intentionally logging credentials.
- **Jellyfin 12 authentication:** MediaOps now uses the supported `Authorization: MediaBrowser ... Token=...` request format instead of the deprecated `X-Emby-Token` header. Jellyfin 12 disables deprecated authorization mechanisms by default, which caused valid API keys to return HTTP 401 in MediaOps health checks, library searches, and tracked-request refreshes.
- **Router read-only startup:** the MediaOps Discord Router disables Gunicorn's unused control socket. Gunicorn 26 attempted to create `/.gunicorn` when the hardened container used a read-only root filesystem, producing `Control server error: [Errno 30] Read-only file system: '/.gunicorn'` on both Unraid and ADM.

### Security / hardening

- The Router remains non-root with a read-only root filesystem; the fix does **not** weaken the v1.2.1 container hardening.
- Jellyfin API keys remain runtime-only and are not logged.
- CI now smoke-tests the Router with a read-only root filesystem and fails if the Gunicorn control-server error reappears.

### Upgrade notes

- Jellyfin users do not need to regenerate API keys solely for this issue; update MediaOps to 1.2.2 and retain the existing valid key.
- Router users should update the Router image to 1.2.2/latest after release. Existing webhook/provider configuration remains unchanged.
- No configuration migration is required for Emby, Ombi, or Seerr users.

## [1.2.1] - 2026-09-15

### Security maintenance release

MediaOps 1.2.1 packages the September 2026 security maintenance work into a visible patch release so users can understand what changed without reading implementation pull requests.

### Added

- **Jellyfin media provider** selectable with `MEDIA_PROVIDER=jellyfin`.
- **Seerr request provider** selectable with `REQUEST_PROVIDER=seerr`.
- Provider-aware `/health` diagnostics and MediaOps Discord Router `/seerr` webhook adapter.
- Staged provider webhook authentication using a configurable `X-MediaOps-Webhook-Token` header, with independent `off`, `optional`, and `required` policies for Ombi and Seerr.
- 256 KiB default provider webhook body limit to reduce oversized-request abuse.
- Python dependency vulnerability auditing (`pip-audit`) in CI alongside the existing production `npm audit` gate.

### Changed

- MediaOps Docker build/runtime moves from Node 22 to **Node 24 LTS**.
- Router base is pinned to **Python 3.13.15** rather than a floating Python 3.13 tag.
- Router runtime dependencies are refreshed to Flask 3.1.3, Requests 2.34.2, urllib3 2.7+ and Gunicorn 26.2.0.
- Router Docker runtime explicitly uses unprivileged UID/GID `1000:1000`.
- Provider configuration remains lazy/provider-specific; unselected providers do not require credentials.
- Ombi and Seerr approval behavior remains owned by each provider's configured user/role policy.
- The historical Ombi Discord Router is generalized as **MediaOps Discord Router** while retaining the existing GHCR image/path for upgrade compatibility.
- Router state handling continues to use one Gunicorn process with threaded concurrency to protect its small file-backed thread index.

### Security

- Node production dependency audit reported zero known vulnerabilities at the September 2026 maintenance check.
- Provider webhook authentication uses constant-time secret comparison and does not require secrets in URL query strings.
- Seerr deployments can migrate to `SEERR_WEBHOOK_AUTH=required` when the configured webhook path can supply the matching custom authentication header.
- Ombi does not natively provide the custom header required by this router authentication mechanism, so Ombi remains **private-network-first** and should normally keep `OMBI_WEBHOOK_AUTH=off`.
- `/ombi` and `/seerr` remain backward-compatible by default (`off`) so an image update cannot silently break existing provider notifications.
- Router remains non-root/read-only except for explicit persistent `/data`, with dropped capabilities and `no-new-privileges` in hardened examples.
- Discord bot token and webhook/provider secrets are runtime-only and must not be committed or logged.

### Tested

- CI typecheck, build and the existing 100-test application suite passed during the security refresh.
- Production Node dependencies and Router Python dependencies passed their vulnerability audit gates during release preparation.
- The audit gate correctly rejected an invalid Gunicorn version pin; it was corrected to the published 26.2.0 release before release preparation.
- Real Jellyfin + Seerr integration and Seerr webhook → Router → Discord Forum flow were previously exercised on a private Docker/Portainer lab.

### Upgrade notes

- Existing Ombi/Seerr webhooks continue working immediately after the image update because provider authentication defaults to `off`.
- Keep router port 8080 private; authentication is defense-in-depth, not a reason to expose it publicly.
- For Seerr, use a long random token and the configured custom webhook header where supported, test with `SEERR_WEBHOOK_AUTH=optional`, then switch to `required`.
- For Ombi, keep Ombi and the Router on the private Docker network and leave `OMBI_WEBHOOK_AUTH=off` unless a trusted internal ingress deliberately adds the authentication header.
- Existing Emby + Ombi deployments do not need to migrate providers.

### Known scope

- Jellyfin SyncPlay orchestration is not included yet.
- Plex is not included yet.
- The Emby Watch Party integration remains the current Watch Party implementation.
- Existing Emby + Ombi deployments remain supported; migration to Jellyfin/Seerr is optional.

## [1.0.0] - 2026-08-30

First stable public self-hosted MediaOps baseline.

### Highlights

- Discord Rich Media Cards for `/movie`, `/tv`, `/latest`, and `/request`.
- Emby media provider and Ombi request provider.
- Persistent request tracking and Discord availability notifications.
- Optional Discord Forum request history through the companion router.
- Watch Party scheduling, RSVP, reminders, automatic room creation, random movie selection, lifecycle cleanup, and organizer controls.
- EN/FR foundation, Docker/GHCR distribution, Unraid templates, and security-first non-root runtime.

## Development history

Git history and pull requests remain the source of truth for individual implementation commits and reviews.
