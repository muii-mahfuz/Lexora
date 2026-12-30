export const SESSION_COOKIE_NAME = '__Host-lexora_session';

/** Sent with a refresh that no person asked for, such as looking for new notifications. */
export const BACKGROUND_HEADER = 'x-lexora-background';

export interface HeaderRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  params?: Record<string, string | undefined>;
}

export function trustedBrowserOrigins(): string[] {
  const configured = process.env.LEXORA_TRUSTED_BROWSER_ORIGINS;
  if (!configured) return [];
  const entries = configured.split(',').map((value) => value.trim());
  if (entries.length === 0 || entries.some((value) => !isCanonicalHttpsOrigin(value))) return [];
  return [...new Set(entries)];
}

function isCanonicalHttpsOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value &&
      url.username === '' && url.password === '' && url.pathname === '/' &&
      url.search === '' && url.hash === '';
  } catch {
    return false;
  }
}

export function hasTrustedOrigin(request: HeaderRequest): boolean {
  const origin = request.headers?.origin;
  if (typeof origin !== 'string' || origin.includes(',') || !isCanonicalHttpsOrigin(origin)) {
    return false;
  }
  return trustedBrowserOrigins().includes(origin);
}

/** Duplicate or malformed cookie entries return no credential. */
export function readSessionCookie(request: HeaderRequest): string | undefined {
  const raw = request.headers?.cookie;
  if (typeof raw !== 'string') return undefined;
  const matches = raw.split(';').map((part) => part.trim())
    .filter((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (matches.length !== 1) return undefined;
  const value = matches[0]!.slice(SESSION_COOKIE_NAME.length + 1);
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(value)
    ? value
    : undefined;
}

export function sessionCookieValue(sessionId: string): string {
  return `${SESSION_COOKIE_NAME}=${sessionId}; Path=/; Secure; HttpOnly; SameSite=Lax`;
}

export function clearedSessionCookieValue(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}
