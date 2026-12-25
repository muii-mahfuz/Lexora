'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { Card, Notice, Page } from '../../components/shared';
import { ApiClientError } from '../../lib/api-client';
import { getDashboard, type DashboardOverview } from './dashboard-api';
import styles from './dashboard.module.css';

export function DashboardWorkspace({ orgId }: { orgId: string }) {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    getDashboard(orgId).then((result) => {
      if (current) setData(result);
    }).catch((failure) => {
      if (current) setError(failure instanceof ApiClientError ? failure.message : 'Could not load dashboard.');
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [orgId]);

  return (
    <Page title="Firm dashboard" description="Live intake and Matter counts from your active firm access.">
      {loading && <Notice kind="loading">Loading dashboard…</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      {data && <>
        {data.intakes && <Card title="Intake queue" description="Firm requests currently in the registration and decision flow.">
          <div className={styles.metrics}>
            <div><strong>{data.intakes.submitted}</strong><span>Submitted</span></div>
            <div><strong>{data.intakes.conflictCheck}</strong><span>Conflict check</span></div>
            <div><strong>{data.intakes.awaitingApproval}</strong><span>Awaiting decision</span></div>
          </div>
          <Link className={styles.link} href={`/orgs/${encodeURIComponent(orgId)}/intake`}>Open intake queue</Link>
        </Card>}
        <Card title="Matters" description="Counts reflect your current Matter visibility in this firm.">
          <div className={styles.metrics}>
            <div><strong>{data.matters.open}</strong><span>Open</span></div>
            <div><strong>{data.matters.onHold}</strong><span>On hold</span></div>
            <div><strong>{data.matters.closed}</strong><span>Closed</span></div>
            <div><strong>{data.matters.total}</strong><span>Total</span></div>
          </div>
          <Link className={styles.link} href={`/orgs/${encodeURIComponent(orgId)}/matters`}>Open Matters</Link>
        </Card>
      </>}
    </Page>
  );
}
