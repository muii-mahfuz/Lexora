'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import {
  ApiClientError,
  type ConflictMatch,
  createClientsIntakeApi,
  type IntakeDetail,
} from './api/clients-intake-api';
import {
  type BadgeTone,
  type ConflictResult,
  getConflictResultBadge,
  getIntakeStateBadge,
  validateConflictResultForm,
} from './clients-intake-helpers';
import styles from './clients-intake.module.css';

interface IntakeConflictReviewProps {
  orgId: string;
  intakeId: string;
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

export function IntakeConflictReview({
  orgId,
  intakeId,
}: IntakeConflictReviewProps) {
  const api = useMemo(() => createClientsIntakeApi(orgId), [orgId]);

  const [detail, setDetail] = useState<IntakeDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiClientError | null>(null);

  const [matches, setMatches] = useState<ConflictMatch[] | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const [result, setResult] = useState<ConflictResult>('clear');
  const [notes, setNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<ApiClientError | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const loadDetail = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getIntakeRequest(intakeId);
      setDetail(data);
    } catch (error) {
      setLoadError(
        error instanceof ApiClientError
          ? error
          : new ApiClientError({
              status: 0,
              code: 'NETWORK_ERROR',
              message: 'Could not load intake request.',
            }),
      );
    } finally {
      setIsLoading(false);
    }
  }, [api, intakeId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  async function handleRunConflictCheck() {
    setActionError(null);
    setSuccessMessage(null);
    setIsChecking(true);
    try {
      const response = await api.runConflictCheck(intakeId);
      setMatches(response.matches);
      setDetail((prev) => (prev ? { ...prev, state: response.state } : prev));
      if (response.matches.length > 0) {
        setResult('potential_conflict');
      }
    } catch (error) {
      setActionError(
        error instanceof ApiClientError
          ? error
          : new ApiClientError({
              status: 0,
              code: 'NETWORK_ERROR',
              message: 'Could not run conflict check.',
            }),
      );
    } finally {
      setIsChecking(false);
    }
  }

  async function handleRecordResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError(null);
    setSuccessMessage(null);

    const errors = validateConflictResultForm({ result, notes });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsRecording(true);
    try {
      const saved = await api.recordConflictResult(intakeId, {
        result,
        notes: notes.trim(),
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              state: saved.state,
              conflictResult: saved.conflictResult,
              conflictNotes: saved.conflictNotes,
              checkedById: saved.checkedById,
              checkedAt: saved.checkedAt,
            }
          : prev,
      );
      setSuccessMessage(
        'Conflict result recorded. This request is now awaiting Managing Partner approval.',
      );
    } catch (error) {
      if (error instanceof ApiClientError) {
        setActionError(error);
        if (error.fields) {
          setFieldErrors(error.fields);
        }
      } else {
        setActionError(
          new ApiClientError({
            status: 0,
            code: 'NETWORK_ERROR',
            message: 'Could not record conflict result.',
          }),
        );
      }
    } finally {
      setIsRecording(false);
    }
  }

  const canRunCheck =
    detail?.state === 'submitted' || detail?.state === 'conflict_check';
  const canRecordResult = detail?.state === 'conflict_check';

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.title}>Conflict check review</h1>
            <p className={styles.subtitle}>
              Same-firm matches show names and references only. Human review decides the outcome.
            </p>
          </div>
          <nav className={styles.navLinks} aria-label="Conflict review navigation">
            <Link
              className={styles.navLink}
              href={`/orgs/${encodeURIComponent(orgId)}/intake`}
            >
              Back to intake queue
            </Link>
          </nav>
        </header>

        {isLoading ? (
          <section className={styles.card}>
            <p className={styles.empty} role="status" aria-live="polite">
              Loading intake request…
            </p>
          </section>
        ) : loadError || !detail ? (
          <section className={styles.card}>
            <div className={`${styles.alert} ${styles.alertError}`} role="alert">
              {loadError?.message ?? 'Intake request not found.'}
            </div>
          </section>
        ) : (
          <>
            <section className={styles.card} aria-labelledby="request-summary-heading">
              <div className={styles.header}>
                <h2 id="request-summary-heading" className={styles.cardTitle}>
                  {detail.applicantName}
                </h2>
                <span
                  className={`${styles.badge} ${toneClass(getIntakeStateBadge(detail.state).tone)}`}
                >
                  {getIntakeStateBadge(detail.state).label}
                </span>
              </div>

              <dl className={styles.detailMeta}>
                <div>
                  <dt>Applicant email</dt>
                  <dd>{detail.applicantEmail}</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>{detail.source}</dd>
                </div>
                <div>
                  <dt>Conflict result</dt>
                  <dd>
                    {detail.conflictResult ? (
                      <span
                        className={`${styles.badge} ${toneClass(getConflictResultBadge(detail.conflictResult).tone)}`}
                      >
                        {getConflictResultBadge(detail.conflictResult).label}
                      </span>
                    ) : (
                      'Not recorded yet'
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Checked at (UTC)</dt>
                  <dd className={styles.tabular}>
                    {detail.checkedAt ? detail.checkedAt : '—'}
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className={styles.sectionTitle}>Summary</h3>
                <p>{detail.summary}</p>
              </div>

              <div>
                <h3 className={styles.sectionTitle}>Parties</h3>
                {detail.parties.length === 0 ? (
                  <p className={styles.empty}>No parties listed.</p>
                ) : (
                  <div className={styles.tableWrap}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th scope="col">Party name</th>
                          <th scope="col">Role</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.parties.map((party) => (
                          <tr key={party.id}>
                            <td>{party.name}</td>
                            <td>{party.kind}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>

            <section className={styles.card} aria-labelledby="conflict-matches-heading">
              <div className={styles.header}>
                <h2 id="conflict-matches-heading" className={styles.cardTitle}>
                  Same-firm conflict check
                </h2>
                <button
                  type="button"
                  className={styles.buttonPrimary}
                  onClick={() => void handleRunConflictCheck()}
                  disabled={!canRunCheck || isChecking}
                >
                  {isChecking ? 'Checking…' : 'Run conflict check'}
                </button>
              </div>

              {actionError ? (
                <div className={`${styles.alert} ${styles.alertError}`} role="alert">
                  {actionError.message}
                  {actionError.requestId ? (
                    <span className={styles.helperText}>
                      {' '}
                      (Ref: <span className={styles.tabular}>{actionError.requestId}</span>)
                    </span>
                  ) : null}
                </div>
              ) : null}

              {successMessage ? (
                <div className={`${styles.alert} ${styles.alertSuccess}`} role="status" aria-live="polite">
                  {successMessage}
                </div>
              ) : null}

              {matches === null ? (
                <p className={styles.empty}>
                  Run the conflict check to search same-firm clients and parties by normalized English name.
                </p>
              ) : matches.length === 0 ? (
                <div className={`${styles.alert} ${styles.alertSuccess}`} role="status">
                  No matching names found within this firm.
                </div>
              ) : (
                <div className={styles.tableWrap}>
                  <div className={`${styles.alert} ${styles.alertWarning}`}>
                    {matches.length} potential match{matches.length === 1 ? '' : 'es'} found in this firm. Review names and references below before recording your decision.
                  </div>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">Matched name</th>
                        <th scope="col">Source</th>
                        <th scope="col">Party role</th>
                        <th scope="col">Reference</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matches.map((match) => (
                        <tr key={`${match.source}-${match.id}`}>
                          <td>
                            <strong>{match.name}</strong>
                          </td>
                          <td>{match.source}</td>
                          <td>{match.kind ?? '—'}</td>
                          <td className={styles.tabular}>
                            {match.referenceType}: {match.referenceId}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className={styles.card} aria-labelledby="record-result-heading">
              <h2 id="record-result-heading" className={styles.cardTitle}>
                Record conflict result
              </h2>

              {detail.conflictNotes ? (
                <div className={`${styles.alert} ${styles.alertInfo}`}>
                  <strong>Recorded notes:</strong> {detail.conflictNotes}
                </div>
              ) : null}

              {canRecordResult ? (
                <form className={styles.form} onSubmit={handleRecordResult} noValidate>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="conflict-result">
                      Outcome
                    </label>
                    <select
                      id="conflict-result"
                      className={styles.select}
                      value={result}
                      onChange={(e) =>
                        setResult(e.target.value as ConflictResult)
                      }
                      aria-invalid={Boolean(fieldErrors.result)}
                    >
                      <option value="clear">Clear</option>
                      <option value="potential_conflict">
                        Potential conflict
                      </option>
                    </select>
                    {fieldErrors.result ? (
                      <p className={styles.fieldError}>{fieldErrors.result}</p>
                    ) : null}
                  </div>

                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="conflict-notes">
                      Review notes
                    </label>
                    <textarea
                      id="conflict-notes"
                      className={styles.textarea}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Summarize what you checked and why this request is Clear or a Potential conflict."
                      aria-invalid={Boolean(fieldErrors.notes)}
                    />
                    {fieldErrors.notes ? (
                      <p className={styles.fieldError}>{fieldErrors.notes}</p>
                    ) : null}
                  </div>

                  <div className={styles.actions}>
                    <button
                      type="submit"
                      className={styles.buttonPrimary}
                      disabled={isRecording}
                    >
                      {isRecording ? 'Recording…' : 'Record conflict result'}
                    </button>
                  </div>
                </form>
              ) : (
                <p className={styles.empty}>
                  {detail.state === 'submitted'
                    ? 'Run the conflict check above before recording an outcome.'
                    : 'Conflict result has already been finalized for this request.'}
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
