import Link from 'next/link';

import { AppShell, Card, Page } from '../components/shared';
import styles from '../components/shared.module.css';

export default function Home() {
  return (
    <AppShell>
      <Page title="Lexora" description="The Intelligence Behind Legal Operations">
        <Card title="Open your firm workspace" description="Sign in with the account your firm invited.">
          <Link className={`${styles.button} ${styles.button_medium} ${styles.button_primary}`} href="/login">Sign in</Link>
        </Card>
      </Page>
    </AppShell>
  );
}
