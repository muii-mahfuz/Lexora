import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactElement,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cloneElement, isValidElement } from 'react';
import styles from './shared.module.css';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
type ButtonSize = 'small' | 'medium' | 'large';

export function AppShell({
  navigation,
  navigationOpen = false,
  onNavigationClose,
  menuButton,
  topbarActions,
  children,
}: {
  navigation?: ReactNode;
  /** Below 1024 px the navigation is a drawer. */
  navigationOpen?: boolean;
  onNavigationClose?: () => void;
  menuButton?: ReactNode;
  topbarActions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <header className={styles.topbar}>
        {menuButton}
        <a className={styles.brand} href="/" aria-label="Lexora home">Lexora</a>
        {topbarActions && <div className={styles.topbarActions}>{topbarActions}</div>}
      </header>
      <div className={styles.shellBody}>
        {navigation && <nav id="firm-navigation" className={styles.navigation} data-open={navigationOpen} aria-label="Main navigation">{navigation}</nav>}
        {navigation && navigationOpen && <div className={styles.navigationBackdrop} aria-hidden="true" onClick={onNavigationClose} />}
        <div className={styles.content}>{children}</div>
      </div>
    </div>
  );
}

export function Page({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main id="main-content" className={styles.page}>
      <div className={styles.pageHeading}>
        <div><h1>{title}</h1>{description && <p className={styles.pageDescription}>{description}</p>}</div>
        {actions && <div className={styles.pageActions}>{actions}</div>}
      </div>
      {children}
    </main>
  );
}

export function Card({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={[styles.card, className].filter(Boolean).join(' ')}>
      {(title || description) && <header className={styles.cardHeader}>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</header>}
      {children}
    </section>
  );
}

export function Button({
  variant = 'primary',
  size = 'medium',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      {...props}
      className={[styles.button, styles[`button_${variant}`], styles[`button_${size}`], className].filter(Boolean).join(' ')}
      type={props.type ?? 'button'}
    />
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={[styles.control, className].filter(Boolean).join(' ')} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={[styles.control, className].filter(Boolean).join(' ')} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={[styles.control, styles.textarea, className].filter(Boolean).join(' ')} />;
}

export function Field({
  label,
  id,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined;
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
        required,
      })
    : children;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}{required ? <span className={styles.required}> *</span> : <span className={styles.optional}> (optional)</span>}</label>
      {control}
      {hint && <p id={`${id}-hint`} className={styles.hint}>{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className={styles.error}>{error}</p>}
    </div>
  );
}

export function Notice({
  kind,
  title,
  children,
}: {
  kind: 'loading' | 'empty' | 'error' | 'unauthorized' | 'success' | 'info';
  title?: string;
  children: ReactNode;
}) {
  const urgent = kind === 'error' || kind === 'unauthorized';
  return <div className={`${styles.notice} ${styles[`notice_${kind}`]}`} role={urgent ? 'alert' : 'status'} aria-live={urgent ? 'assertive' : 'polite'}>{title && <strong>{title}</strong>}{children}</div>;
}

export function StatusBadge({ tone, children }: { tone: 'success' | 'info' | 'warning' | 'danger' | 'neutral'; children: ReactNode }) {
  return <span className={`${styles.badge} ${styles[`badge_${tone}`]}`}>{children}</span>;
}

export function DataTable({
  caption,
  children,
}: {
  caption: string;
  children: ReactNode;
}) {
  return <div className={styles.tableScroll}><table className={styles.table}><caption className={styles.srOnly}>{caption}</caption>{children}</table></div>;
}

export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <div className={styles.emptyState}><h2>{title}</h2><p>{children}</p>{action}</div>;
}

export function Skeleton({ label = 'Loading', lines = 3 }: { label?: string; lines?: number }) {
  return <div className={styles.skeletonGroup} role="status" aria-label={label}>{Array.from({ length: lines }, (_, index) => <span key={index} className={styles.skeletonLine} />)}<span className={styles.srOnly}>{label}</span></div>;
}

export function Dialog({
  title,
  onClose,
  children,
  actions,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className={styles.dialogBackdrop}>
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="shared-dialog-title">
        <header className={styles.dialogHeader}><h2 id="shared-dialog-title">{title}</h2><Button variant="ghost" size="small" aria-label="Close dialog" onClick={onClose}>Close</Button></header>
        <div className={styles.dialogBody}>{children}</div>
        {actions && <footer className={styles.dialogActions}>{actions}</footer>}
      </section>
    </div>
  );
}
