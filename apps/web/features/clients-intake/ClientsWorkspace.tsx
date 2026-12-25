'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

import {
  ApiClientError,
  type ClientSummary,
  createClientsIntakeApi,
} from './api/clients-intake-api';
import {
  type ClientFormValues,
  type ClientType,
  validateClientForm,
} from './clients-intake-helpers';
import styles from './clients-intake.module.css';

interface ClientsWorkspaceProps {
  orgId: string;
}

const INITIAL_FORM: ClientFormValues = {
  type: 'company',
  name: '',
  email: '',
  phone: '',
  address: '',
};

export function ClientsWorkspace({ orgId }: ClientsWorkspaceProps) {
  const api = useMemo(() => createClientsIntakeApi(orgId), [orgId]);

  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<ApiClientError | null>(null);

  const [form, setForm] = useState<ClientFormValues>(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<ApiClientError | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadClients = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.listClients();
      setClients(data);
    } catch (error) {
      setLoadError(
        error instanceof ApiClientError
          ? error
          : new ApiClientError({
              status: 0,
              code: 'NETWORK_ERROR',
              message: 'Could not load clients. Check your connection and retry.',
            }),
      );
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessMessage(null);
    setSubmitError(null);

    const errors = validateClientForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const created = await api.createClient({
        type: form.type,
        name: form.name.trim(),
        ...(form.email.trim() ? { email: form.email.trim() } : {}),
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
        ...(form.address.trim() ? { address: form.address.trim() } : {}),
      });
      setClients((prev) => [created, ...prev]);
      setForm(INITIAL_FORM);
      setSuccessMessage(`Client "${created.name}" registered.`);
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
            message: 'Could not register client. Please try again.',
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
            <h1 className={styles.title}>Clients</h1>
            <p className={styles.subtitle}>
              Register and review client records for this firm.
            </p>
          </div>
          <nav className={styles.navLinks} aria-label="Clients and intake navigation">
            <Link
              className={styles.navLink}
              href={`/orgs/${encodeURIComponent(orgId)}/intake`}
            >
              Intake requests
            </Link>
          </nav>
        </header>

        <section className={styles.card} aria-labelledby="register-client-heading">
          <h2 id="register-client-heading" className={styles.cardTitle}>
            Register client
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
            <div className={styles.fieldGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="client-type">
                  Client type
                </label>
                <select
                  id="client-type"
                  className={styles.select}
                  value={form.type}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      type: e.target.value as ClientType,
                    }))
                  }
                >
                  <option value="company">Company</option>
                  <option value="person">Person</option>
                </select>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="client-name">
                  Name
                </label>
                <input
                  id="client-name"
                  className={styles.input}
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name ? (
                  <p className={styles.fieldError}>{fieldErrors.name}</p>
                ) : null}
              </div>
            </div>

            <div className={styles.fieldGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="client-email">
                  Email (optional)
                </label>
                <input
                  id="client-email"
                  className={styles.input}
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  aria-invalid={Boolean(fieldErrors.email)}
                />
                {fieldErrors.email ? (
                  <p className={styles.fieldError}>{fieldErrors.email}</p>
                ) : null}
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="client-phone">
                  Phone (optional)
                </label>
                <input
                  id="client-phone"
                  className={styles.input}
                  type="tel"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="client-address">
                Address (optional)
              </label>
              <input
                id="client-address"
                className={styles.input}
                type="text"
                value={form.address}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, address: e.target.value }))
                }
              />
            </div>

            <div className={styles.actions}>
              <button
                type="submit"
                className={styles.buttonPrimary}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Registering…' : 'Register client'}
              </button>
            </div>
          </form>
        </section>

        <section className={styles.card} aria-labelledby="client-list-heading">
          <div className={styles.header}>
            <h2 id="client-list-heading" className={styles.cardTitle}>
              Firm clients
            </h2>
            <button
              type="button"
              className={styles.buttonSecondary}
              onClick={() => void loadClients()}
              disabled={isLoading}
            >
              Refresh
            </button>
          </div>

          {isLoading ? (
            <p className={styles.empty} role="status" aria-live="polite">
              Loading clients…
            </p>
          ) : loadError ? (
            <div className={`${styles.alert} ${styles.alertError}`} role="alert">
              {loadError.message}
              {loadError.status === 401 || loadError.status === 403 ? (
                <p className={styles.helperText}>
                  Access is checked on every request for your active firm membership.
                </p>
              ) : null}
            </div>
          ) : clients.length === 0 ? (
            <p className={styles.empty}>
              No clients registered yet. Use the form above to add the first client.
            </p>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Type</th>
                    <th scope="col">Status</th>
                    <th scope="col">Contact</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((client) => (
                    <tr key={client.id}>
                      <td>
                        <strong>{client.name}</strong>
                      </td>
                      <td>{client.type === 'company' ? 'Company' : 'Person'}</td>
                      <td>
                        <span
                          className={`${styles.badge} ${
                            client.status === 'active'
                              ? styles.badgeSuccess
                              : styles.badgeInfo
                          }`}
                        >
                          {client.status === 'active' ? 'Active' : 'Prospective'}
                        </span>
                      </td>
                      <td>
                        {client.email ?? '—'}
                        {client.phone ? <div className={styles.helperText}>{client.phone}</div> : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
