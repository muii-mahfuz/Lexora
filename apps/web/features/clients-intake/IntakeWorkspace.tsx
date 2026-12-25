'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import {
  ApiClientError,
  type ClientSummary,
  createClientsIntakeApi,
  type IntakeListItem,
} from './api/clients-intake-api';
import {
  type BadgeTone,
  getConflictResultBadge,
  getIntakeStateBadge,
  type IntakeFormValues,
  type IntakeState,
  type PartyKind,
  validateIntakeForm,
} from './clients-intake-helpers';
import styles from './clients-intake.module.css';

interface IntakeWorkspaceProps {
  orgId: string;
}

function toneClass(tone: BadgeTone): string {
  switch (tone) {
    case 'success':
      return styles.badgeSuccess;
    case 'info':
      return styles.badgeInfo;
    case 'warning':
      return styles.badgeWarning;
    case 'danger':
      return styles.badgeDanger;
    case 'neutral':
      return styles.badgeNeutral;
  }
}

export function IntakeWorkspace({ orgId }: IntakeWorkspaceProps) {
  const api = useMemo(() => createClientsIntakeApi(orgId), [orgId]);

  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [requests, setRequests] = useState<IntakeListItem[]>([]);
  const [stateFilter, setStateFilter] = useState<IntakeState | ''>('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiClientError | null>(null);

  const [form, setForm] = useState<IntakeFormValues>({
    clientId: '',
    applicantName: '',
    applicantEmail: '',
    applicantPhone: '',
    summary: '',
    parties: [{ name: '', kind: 'client' }],
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<ApiClientError | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [clientList, intakeList] = await Promise.all([
        api.listClients(),
        api.listIntakeRequests(stateFilter || undefined),
      ]);
      setClients(clientList);
      setRequests(intakeList);
    } catch (error) {
      setLoadError(
        error instanceof ApiClientError
          ? error
          : new ApiClientError({
              status: 0,
              code: 'NETWORK_ERROR',
              message: 'Could not load intake requests. Please try again.',
            }),
      );
    } finally {
      setIsLoading(false);
    }
  }, [api, stateFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function addParty() {
    setForm((prev) => ({
      ...prev,
      parties: [...prev.parties, { name: '', kind: 'opposing' }],
    }));
  }

  function removeParty(index: number) {
    setForm((prev) => ({
      ...prev,
      parties: prev.parties.filter((_, i) => i !== index),
    }));
  }

  function updateParty(
    index: number,
    patch: { name?: string; kind?: PartyKind },
  ) {
    setForm((prev) => ({
      ...prev,
      parties: prev.parties.map((party, i) =>
        i === index ? { ...party, ...patch } : party,
      ),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessMessage(null);
    setSubmitError(null);

    const errors = validateIntakeForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const parties = form.parties
        .map((p) => ({ name: p.name.trim(), kind: p.kind }))
        .filter((p) => p.name.length >= 2);

      const created = await api.createIntakeRequest({
        clientId: form.clientId,
        applicantName: form.applicantName.trim(),
        applicantEmail: form.applicantEmail.trim(),
        ...(form.applicantPhone.trim()
          ? { applicantPhone: form.applicantPhone.trim() }
          : {}),
        summary: form.summary.trim(),
        parties,
      });

      setRequests((prev) => [created, ...prev]);
      setForm({
        clientId: '',
        applicantName: '',
        applicantEmail: '',
        applicantPhone: '',
        summary: '',
        parties: [{ name: '', kind: 'client' }],
      });
      setSuccessMessage(
        `Intake request for "${created.applicantName}" created. Open it to run the conflict check.`,
      );
    } catch (error) {
      if (error instanceof ApiClientError) {
        setSubmitError(error);
        if (error.fields) {
          setFieldErrors(error.fields);
        }
      } else {
        setSubmitError(
          new ApiClientError({
            status: 0,
            code: 'NETWORK_ERROR',
            message: 'Could not create intake request. Please try again.',
          }),
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Intake requests</h1>
            <p className={styles.subtitle}>
              Create staff-entered requests with parties and run same-firm conflict checks.
            </p>
          </div>
          <nav className={styles.navLinks} aria-label="Clients and intake navigation">
            <Link
              className={styles.navLink}
              href={`/orgs/${encodeURIComponent(orgId)}/clients`}
            >
              Clients
            </Link>
          </nav>
        </header>

        <section className={styles.card} aria-labelledby="new-intake-heading">
          <h2 id="new-intake-heading" className={styles.cardTitle}>
            New intake request
          </h2>

          {successMessage ? (
            <div className={`${styles.alert} ${styles.alertSuccess}`} role="status" aria-live="polite">
              {successMessage}
            </div>
          ) : null}

          {submitError ? (
            <div className={`${styles.alert} ${styles.alertError}`} role="alert">
              {submitError.message}
              {submitError.requestId ? (
                <span className={styles.helperText}>
                  {' '}
                  (Ref: <span className={styles.tabular}>{submitError.requestId}</span>)
                </span>
              ) : null}
            </div>
          ) : null}

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="intake-client">
                Linked client
              </label>
              <select
                id="intake-client"
                className={styles.select}
                value={form.clientId}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  const match = clients.find((c) => c.id === selectedId);
                  setForm((prev) => ({
                    ...prev,
                    clientId: selectedId,
                    applicantName: prev.applicantName || match?.name || '',
                    applicantEmail: prev.applicantEmail || match?.email || '',
                  }));
                }}
                aria-invalid={Boolean(fieldErrors.clientId)}
              >
                <option value="">Select a client…</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
              {fieldErrors.clientId ? (
                <p className={styles.fieldError}>{fieldErrors.clientId}</p>
              ) : null}
            </div>

            <div className={styles.fieldGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="applicant-name">
                  Applicant name
                </label>
                <input
                  id="applicant-name"
                  className={styles.input}
                  type="text"
                  value={form.applicantName}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      applicantName: e.target.value,
                    }))
                  }
                  aria-invalid={Boolean(fieldErrors.applicantName)}
                />
                {fieldErrors.applicantName ? (
                  <p className={styles.fieldError}>{fieldErrors.applicantName}</p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="applicant-email">
                  Applicant email
                </label>
                <input
                  id="applicant-email"
                  className={styles.input}
                  type="email"
                  value={form.applicantEmail}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      applicantEmail: e.target.value,
                    }))
                  }
                  aria-invalid={Boolean(fieldErrors.applicantEmail)}
                />
                {fieldErrors.applicantEmail ? (
                  <p className={styles.fieldError}>{fieldErrors.applicantEmail}</p>
                ) : null}
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="intake-summary">
                Summary
              </label>
              <textarea
                id="intake-summary"
                className={styles.textarea}
                value={form.summary}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, summary: e.target.value }))
                }
                aria-invalid={Boolean(fieldErrors.summary)}
              />
              {fieldErrors.summary ? (
                <p className={styles.fieldError}>{fieldErrors.summary}</p>
              ) : null}
            </div>

            <div className={styles.field}>
              <h3 className={styles.sectionTitle}>Parties</h3>
              <p className={styles.helperText}>
                Add client, opposing, and related party names for conflict checking.
              </p>
              {form.parties.map((party, index) => (
                <div key={index} className={styles.partyRow}>
                  <div className={styles.field}>
                    <label
                      className={styles.label}
                      htmlFor={`party-name-${index}`}
                    >
                      Party name
                    </label>
                    <input
                      id={`party-name-${index}`}
                      className={styles.input}
                      type="text"
                      value={party.name}
                      onChange={(e) =>
                        updateParty(index, { name: e.target.value })
                      }
                    />
                  </div>
                  <div className={styles.field}>
                    <label
                      className={styles.label}
                      htmlFor={`party-kind-${index}`}
                    >
                      Role
                    </label>
                    <select
                      id={`party-kind-${index}`}
                      className={styles.select}
                      value={party.kind}
                      onChange={(e) =>
                        updateParty(index, {
                          kind: e.target.value as PartyKind,
                        })
                      }
                    >
                      <option value="client">Client</option>
                      <option value="opposing">Opposing</option>
                      <option value="related">Related</option>
                    </select>
                  </div>
                  {form.parties.length > 1 ? (
                    <button
                      type="button"
                      className={styles.buttonSecondary}
                      onClick={() => removeParty(index)}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              ))}
              {fieldErrors.parties ? (
                <p className={styles.fieldError}>{fieldErrors.parties}</p>
              ) : null}
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.buttonSecondary}
                  onClick={addParty}
                >
                  Add party
                </button>
              </div>
            </div>

            <div className={styles.actions}>
              <button
                type="submit"
                className={styles.buttonPrimary}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Creating…' : 'Create intake request'}
              </button>
            </div>
          </form>
        </section>

        <section className={styles.card} aria-labelledby="intake-list-heading">
          <div className={styles.header}>
            <h2 id="intake-list-heading" className={styles.cardTitle}>
              Request queue
            </h2>
            <div className={styles.actions}>
              <label className={styles.label} htmlFor="intake-state-filter">
                Status
              </label>
              <select
                id="intake-state-filter"
                className={styles.select}
                value={stateFilter}
                onChange={(e) =>
                  setStateFilter(e.target.value as IntakeState | '')
                }
              >
                <option value="">All</option>
                <option value="submitted">Submitted</option>
                <option value="conflict_check">Conflict check</option>
                <option value="awaiting_approval">Awaiting approval</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
                <option value="withdrawn">Withdrawn</option>
              </select>
              <button
                type="button"
                className={styles.buttonSecondary}
                onClick={() => void loadData()}
                disabled={isLoading}
              >
                Refresh
              </button>
            </div>
          </div>

          {isLoading ? (
            <p className={styles.empty} role="status" aria-live="polite">
              Loading intake requests…
            </p>
          ) : loadError ? (
            <div className={`${styles.alert} ${styles.alertError}`} role="alert">
              {loadError.message}
            </div>
          ) : requests.length === 0 ? (
            <p className={styles.empty}>No intake requests match this filter.</p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Applicant</th>
                    <th scope="col">Status</th>
                    <th scope="col">Conflict result</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((item) => {
                    const stateBadge = getIntakeStateBadge(item.state);
                    const conflictBadge = item.conflictResult
                      ? getConflictResultBadge(item.conflictResult)
                      : null;
                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.applicantName}</strong>
                        </td>
                        <td>
                          <span
                            className={`${styles.badge} ${toneClass(stateBadge.tone)}`}
                          >
                            {stateBadge.label}
                          </span>
                        </td>
                        <td>
                          {conflictBadge ? (
                            <span
                              className={`${styles.badge} ${toneClass(conflictBadge.tone)}`}
                            >
                              {conflictBadge.label}
                            </span>
                          ) : (
                            'Not recorded'
                          )}
                        </td>
                        <td>
                          <Link
                            className={styles.navLink}
                            href={`/orgs/${encodeURIComponent(orgId)}/intake/${encodeURIComponent(item.id)}`}
                          >
                            Open conflict review
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
