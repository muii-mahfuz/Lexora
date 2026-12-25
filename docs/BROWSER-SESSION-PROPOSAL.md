# Browser session transport

Resolved for the 30% demo by ADR 0014 and repository-owner authorization on 25 December 2026. Wrong, unknown and locked credentials return the same status and message.

## Implemented decisions

- Issue a server-side session in the host-only `__Host-lexora_session` cookie with Secure, HttpOnly, SameSite=Lax and Path=/, without Domain. Clear it at logout with matching scope. Keep credentials out of JSON, logs, URLs and browser storage. Reject duplicate cookie entries. Enforce revocation, idle timeout and the maximum lifetime on the server.
- Protect browser writes with an exact configured Origin check. Reject missing, unexpected, duplicate, malformed and `null` origins. There is no Referer or CSRF-token fallback in this demo.
- Configure trusted browser origins explicitly in `LEXORA_TRUSTED_BROWSER_ORIGINS`. Missing or malformed configuration fails closed. The application does not trust forwarded headers.
- Local web runs over HTTPS at `https://localhost:3000`; Next proxies same-origin `/api/*` requests to `LEXORA_API_PROXY_TARGET`. The cookie has no `Max-Age`, so the browser drops it when its session ends. The server enforces the eight-hour idle and seven-day absolute limits.
- Use server-generated request IDs and safe `ApiError` responses. Never return a session credential in JSON or audit metadata.

## Environment values

```env
LEXORA_TRUSTED_BROWSER_ORIGINS=https://localhost:3000
LEXORA_API_PROXY_TARGET=http://localhost:4000
```

Production sets both values for its own deployment. The web origin must be HTTPS. The API proxy target may be internal to the deployment.

## Verification still required

Check cookie issuance and deletion over HTTPS, credential redaction, missing and duplicate cookies, origin rejection, logout replay, two-firm access isolation and local HTTPS behavior. CI and production browser checks remain pending.
