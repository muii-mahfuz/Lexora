# Browser session transport proposal

Awaiting explicit team agreement. No browser transport, cookie or CSRF integration is enabled. The owner requested generic failures for wrong passwords, unknown accounts and locked accounts, including the same public status and message. Resolve the lock-specific frontend copy before release.

## Proposed decisions

- Issue a fresh opaque server-side session credential on successful login in a cookie with the __Host- prefix, Secure, HttpOnly, SameSite=Lax and Path=/, without a Domain attribute. Clear it at logout with matching scope. Keep credentials out of JSON, logs, URLs and browser storage. Reject ambiguous duplicate credentials. Server checks for revocation, idle timeout and maximum lifetime still apply.
- Protect every browser write, including login, logout and invitation acceptance. No state-changing GET routes. SameSite is only an additional safeguard. Compare the parsed Origin exactly against configured trusted browser origins including scheme, host and effective port. Reject unexpected origins, multiple values, malformed origins and literal null. Never fall back after an explicit mismatch.
- For missing Origin, deny by default. If the team approves a fallback, require a valid HTTPS Referer with exactly an allowed origin, or a validated CSRF token bound to the session or pre-login context. Deny when evidence is missing or ambiguous. Never log Referer query strings or CSRF tokens.
- Configure public API and browser origins per deployment. Fail closed on missing or invalid configuration. Trust forwarding headers only from explicitly configured reverse proxies that replace incoming forwarded headers. Do not infer the allowlist from Host or X-Forwarded-Host.
- Use local HTTPS and explicitly configured development origins to exercise the same cookie attributes. Do not silently disable Secure, broaden the domain or permit wildcard origins for local HTTP. Agree on the development proxy and certificates before wiring the browser.

## Acceptance before activation

Check cookie issuance and deletion over HTTPS, credential redaction, missing and duplicate cookies, all Origin failure cases, cross-site login, proxy header spoofing, any approved fallback, replay after logout and local development parity. Require team approval of cookie lifetime, browser topology, fallback choice, error mapping and test fixtures.

## Questions awaiting team approval

1. Which exact browser origins and HTTPS API hosts are trusted in each environment? Are they same-site?
2. Which proxies terminate TLS, replace forwarding headers and may be trusted by Nest?
3. Is the proposed host-only cookie acceptable, and should closing the browser discard it or should it persist until the server deadline?
4. Must a missing Origin always fail, or should the server accept a validated Referer or bound CSRF token? If using tokens, how is login protected before a session exists?
5. Which local HTTPS proxy and certificates should the team use?
6. Which shared error codes and request ID source should cover failed authentication and CSRF rejection while keeping unknown, locked and incorrect credentials indistinguishable?
