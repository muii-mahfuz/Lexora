import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import styles from './shared.module.css';

export function AppShell({ navigation, children }: { navigation: ReactNode; children: ReactNode }) {
  return <div className={styles.shell}><header className={styles.header}>Lexora</header><div className={styles.shellBody}><nav className={styles.navigation} aria-label="Main navigation">{navigation}</nav><div className={styles.content}>{children}</div></div></div>;
}

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return <main className={styles.page}><h1>{title}</h1>{children}</main>;
}

export function Card({ children }: { children: ReactNode }) {
  return <section className={styles.card}>{children}</section>;
}

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={styles.button} type={props.type ?? 'button'} />;
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={styles.control} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={styles.control} />;
}

export function Field({ label, id, error, children }: { label: string; id: string; error?: string; children: ReactNode }) {
  return <div className={styles.field}><label htmlFor={id}>{label}</label>{children}{error && <p id={`${id}-error`} role="alert" className={styles.error}>{error}</p>}</div>;
}

export function Notice({ kind, children }: { kind: 'loading' | 'empty' | 'error' | 'unauthorized' | 'success'; children: ReactNode }) {
  return <div className={styles.notice} role={kind === 'error' || kind === 'unauthorized' ? 'alert' : 'status'}>{children}</div>;
}
