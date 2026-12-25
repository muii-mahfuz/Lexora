'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import {
  ApiClientError,
  type ConflictMatch,
  createClientsIntakeApi,
  type IntakeDetail,
} from './api/clients-intake-api';
import { listMembers, type FirmMember } from '../invitations/invitations-api';
import { acceptIntake, rejectIntake, type BillingModel } from '../matters/matters-api';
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
  const [lawyers, setLawyers] = useState<FirmMember[]>([]);
  const [matterTitle, setMatterTitle] = useState('');
  const [responsibleLawyerId, setResponsibleLawyerId] = useState('');
  const [billingModel, setBillingModel] = useState<BillingModel>('hourly');
  const [decisionReason, setDecisionReason] = useState('');
  const [isDeciding, setIsDeciding] = useState(false);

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

  useEffect(() => {
    if (detail?.state !== 'awaiting_approval') return;
    void listMembers(orgId, 'active', 'lawyer').then(setLawyers).catch(() => setLawyers([]));
  }, [detail?.state, orgId]);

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

  async function handleAcceptIntake() {
    setActionError(null);
    if (matterTitle.trim().length < 3 || !responsibleLawyerId ||
        (detail?.conflictResult === 'potential_conflict' && decisionReason.trim().length < 3)) {
      setActionError(new ApiClientError({ status: 400, code: 'VALIDATION_ERROR', message: 'Enter a matter title, choose a responsible lawyer, and add a reason when accepting a potential conflict.' }));
      return;
    }
    setIsDeciding(true);
    try {
      const matter = await acceptIntake(orgId, intakeId, {
        title: matterTitle.trim(), responsibleLawyerId, billingModel,
        ...(decisionReason.trim() ? { reason: decisionReason.trim() } : {}),
      });
      setDetail((prev) => prev ? { ...prev, state: 'accepted' } : prev);
      setSuccessMessage(`Intake accepted. Matter ${matter.number} was created and assigned.`);
    } catch (error) {
      setActionError(error instanceof ApiClientError ? error : new ApiClientError({ status: 0, code: 'NETWORK_ERROR', message: 'Could not accept this intake.' }));
    } finally { setIsDeciding(false); }
  }

  async function handleRejectIntake() {
    setActionError(null);
    if (decisionReason.trim().length < 3) {
      setActionError(new ApiClientError({ status: 400, code: 'VALIDATION_ERROR', message: 'Enter a rejection reason with at least three characters.' }));
      return;
    }
    setIsDeciding(true);
    try {
      await rejectIntake(orgId, intakeId, decisionReason.trim());
      setDetail((prev) => prev ? { ...prev, state: 'rejected' } : prev);
      setSuccessMessage('Intake rejected. The decision was recorded.');
    } catch (error) {
      setActionError(error instanceof ApiClientError ? error : new ApiClientError({ status: 0, code: 'NETWORK_ERROR', message: 'Could not reject this intake.' }));
    } finally { setIsDeciding(false); }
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

            {detail.state === 'awaiting_approval' && (
              <section className={styles.card} aria-labelledby="intake-decision-heading">
                <h2 id="intake-decision-heading" className={styles.cardTitle}>Managing Partner decision</h2>
                <p>Accepting creates a numbered Matter and assigns its responsible lawyer in one transaction.</p>
                <div className={styles.fieldGrid}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="matter-title">Matter title</label>
                    <input id="matter-title" className={styles.input} value={matterTitle} onChange={(event) => setMatterTitle(event.target.value)} />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="responsible-lawyer">Responsible lawyer</label>
                    <select id="responsible-lawyer" className={styles.select} value={responsibleLawyerId} onChange={(event) => setResponsibleLawyerId(event.target.value)}>
                      <option value="">Choose an active lawyer</option>
                      {lawyers.map((lawyer) => <option key={lawyer.id} value={lawyer.id}>{lawyer.identity?.fullName ?? lawyer.email}</option>)}
                    </select>
                    {lawyers.length === 0 && <p className={styles.helperText}>Active lawyers load for Managing Partners who can decide this request.</p>}
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="billing-model">Billing model</label>
                    <select id="billing-model" className={styles.select} value={billingModel} onChange={(event) => setBillingModel(event.target.value as BillingModel)}>
                      <option value="hourly">Hourly</option><option value="fixed_fee">Fixed fee</option><option value="retainer_based">Retainer based</option><option value="expense_based">Expense based</option>
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="decision-reason">Decision reason</label>
                    <textarea id="decision-reason" className={styles.textarea} value={decisionReason} onChange={(event) => setDecisionReason(event.target.value)} placeholder={detail.conflictResult === 'potential_conflict' ? 'Required to accept a potential conflict.' : 'Required when rejecting the intake.'} />
                  </div>
                </div>
                <div className={styles.actions}>
                  <button type="button" className={styles.buttonPrimary} disabled={isDeciding || !responsibleLawyerId || lawyers.length === 0} onClick={() => void handleAcceptIntake()}>{isDeciding ? 'Saving…' : 'Accept and create Matter'}</button>
                  <button type="button" className={styles.buttonSecondary} disabled={isDeciding || decisionReason.trim().length < 3} onClick={() => void handleRejectIntake()}>Reject intake</button>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

