# Security maintenance — 2027-01-02

## Changes under validation

- Compatible npm dependency updates, including ws 8.23.4.
- Sanitized application and router logging; access logs omit request paths and queries.
- Bounded media image downloads and rejected outbound HTTP redirects.
- Runtime enforcement of declared Discord slash command permissions.
- Default denial of unsolicited Discord mentions. Scheduled announcements retain explicitly intended mentions.
- Router webhook authentication rejects invalid modes and missing secrets when authentication is enabled.
- Isolated router functional tests and command authorization regression tests.

- Provider boundary regression tests ensure special characters remain literal search values, API keys stay in request headers and redirects are rejected. Ombi additionally refuses path traversal and ambiguous media IDs before network access.

## Compatibility

Router authentication remains off by default for existing installations. Configure the provider to send the matching header before enabling required authentication. Optional mode accepts an absent header and is not equivalent to required mode. Never place secrets in webhook URLs. Keep the router private when authentication is off or optional.

Discord command permission overrides cannot bypass the application's declared runtime permission requirements. Public Watch Party actions remain public.

Pre-token `/request` buttons now expire rather than allowing a submission without requester-bound context. Users with old open request controls must run `/request` again. Current token-based controls retain their existing workflow; confirmation and cancellation require the owning Discord user, and a selection is single-use.

Ombi now bounds search titles to 100 characters, consistent with Emby, Jellyfin and Seerr. Bare dot-segment titles and malformed numeric media IDs are invalid; reverse-proxy base paths continue to be supported. The tests inspect outbound URLs with mocked fetch; they do not attempt SQL queries or certify upstream database security.

## Release gate

Before merging or publishing, review all CI results for the final commit, dependency and image audits, and the PR diff. Verify intended Watch Party notifications, public and restricted commands, provider requests, and router authentication on a non-production deployment. Preserve existing data and configuration. No release or deployment is implied by this document.

Automated tests and scanners reduce risk but do not establish the absence of all vulnerabilities or regressions. Injection checks in this repository do not certify upstream provider databases.

## Required platform compatibility

Unraid and ASUSTOR ADM (including AS5404T) are both release targets. Do not introduce host-specific dependencies into the portable Docker images. Before stable publication, validate on both platforms: container startup and restart, persistent volume ownership and existing data, Discord commands and intended mentions, provider connectivity (Emby/Ombi and Jellyfin/Seerr), router authentication, and rollback to the previous image. GitHub-hosted Linux CI is necessary but does not replace these host checks. A regression on either platform blocks stable publication.
