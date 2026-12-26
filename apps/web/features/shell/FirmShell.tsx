'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { AppShell, Button, Notice, Page } from '../../components/shared';
import { ApiClientError } from '../../lib/api-client';
import { getCurrentUser, logout, type SafeAuthContext } from '../../lib/auth-api';
import { firmNavigation, isCurrentItem } from './firm-navigation';
import styles from './FirmShell.module.css';

export function FirmShell({ orgId, children }: { orgId: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const menuButton = useRef<HTMLButtonElement>(null);
  const [context, setContext] = useState<SafeAuthContext | null>(null);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrentUser().then((result) => {
      if (!active) return;
      if (!result.memberships.some((firm) => firm.organizationId === orgId)) {
        router.replace('/firms');
        return;
      }
      setContext(result);
    }).catch((reason: unknown) => {
      if (!active) return;
      if (reason instanceof ApiClientError && reason.status === 401) {
        router.replace('/session-ended');
        return;
      }
      setError(reason instanceof ApiClientError ? reason.message : 'Could not load this firm. Try again.');
    });
    return () => { active = false; };
  }, [orgId, router]);

  useEffect(() => {
    if (!menuOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuButton.current?.focus();
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  async function signOut() {
    setError('');
    setSigningOut(true);
    try {
      await logout();
      router.replace('/login');
    } catch (reason) {
      setError(reason instanceof ApiClientError ? reason.message : 'Could not sign out. Try again.');
      setSigningOut(false);
    }
  }

  const firm = context?.memberships.find((item) => item.organizationId === orgId);
  if (!context || !firm) {
    return (
      <AppShell>
        <Page title="Firm workspace">
          {error ? <Notice kind="error" title="Could not open the firm">{error}</Notice> : <Notice kind="loading">Checking your firm access…</Notice>}
        </Page>
      </AppShell>
    );
  }

  return (
    <AppShell
      navigationOpen={menuOpen}
      onNavigationClose={() => setMenuOpen(false)}
      menuButton={(
        <button
          ref={menuButton}
          type="button"
          className={styles.menuButton}
          aria-expanded={menuOpen}
          aria-controls="firm-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          Menu
        </button>
      )}
      topbarActions={(
        <>
          <span className={styles.userName}>{context.identity.fullName}</span>
          <Button size="small" variant="secondary" disabled={signingOut} onClick={() => void signOut()}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </Button>
        </>
      )}
      navigation={(
        <>
          <div className={styles.firm}>
            <strong>{firm.organizationName}</strong>
            <span>{firm.role.replaceAll('_', ' ')}</span>
            {context.memberships.length > 1 && <Link className={styles.switchFirm} href="/firms">Switch firm</Link>}
          </div>
          <ul className={styles.items}>
            {firmNavigation(orgId, firm.permissions).map((item) => (
              <li key={item.href}>
                <Link
                  className={styles.item}
                  href={item.href}
                  aria-current={isCurrentItem(item, pathname, orgId) ? 'page' : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    >
      {error && <div className={styles.error}><Notice kind="error" title="Could not sign out">{error}</Notice></div>}
      {children}
    </AppShell>
  );
}
