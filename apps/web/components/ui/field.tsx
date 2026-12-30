'use client';

import { ChevronDown } from 'lucide-react';
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

import { cn } from '../../lib/cn';

const control = 'w-full rounded-md border border-control bg-sheet px-3 text-base text-ink transition-[border-color,box-shadow] duration-120 hover:border-primary focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/20 aria-invalid:border-red aria-invalid:focus:ring-red/20 disabled:opacity-50';

interface ControlProps { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true; required?: boolean }

export function Field({ label, hint, error, optional, className, children }: {
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  className?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-[540]">
        {label}{optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children({ id, 'aria-describedby': note ? `${id}-note` : undefined, 'aria-invalid': error ? true : undefined })}
      {note && <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cn('text-xs', error ? 'animate-fade-in text-red' : 'text-muted')}>{note}</p>}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, 'h-10 max-md:h-11 max-md:text-[16px]', className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, 'min-h-24 py-2 max-md:text-[16px]', className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="relative block">
      <select className={cn(control, 'h-10 appearance-none pr-9 max-md:h-11 max-md:text-[16px]', className)} {...props}>{children}</select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
    </span>
  );
}

/** Large, readable options for a choice that matters. Nothing is chosen in advance. */
export function ChoiceGroup<T extends string>({ label, name, value, onChange, options, error }: {
  label: string;
  name: string;
  value: T | null;
  onChange: (value: T) => void;
  options: Array<{ value: T; title: string; detail: string }>;
  error?: string;
}) {
  const id = useId();
  return (
    <fieldset className="@container" data-invalid={error ? '' : undefined} aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1.5 text-sm font-[540]">{label}</legend>
      <div className="grid gap-2 @md:grid-cols-2">
        {options.map((option) => (
          <label key={option.value} className={cn(
            'flex cursor-pointer gap-3 rounded-md border px-3.5 py-3 transition-[border-color,background-color] duration-120 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
            value === option.value ? 'border-primary bg-tint' : error ? 'border-red' : 'border-control hover:border-primary',
          )}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="mt-1 size-4 shrink-0 accent-primary outline-none" />
            <span><span className="block font-[560]">{option.title}</span><span className="block text-sm text-muted">{option.detail}</span></span>
          </label>
        ))}
      </div>
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-red">{error}</p>}
    </fieldset>
  );
}

/** Picks one or more people or things from a short list. */
export function CheckGroup({ label, hint, value, onChange, options, error }: {
  label: string;
  hint?: string;
  value: string[];
  onChange: (value: string[]) => void;
  options: Array<{ value: string; label: string }>;
  error?: string;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <fieldset data-invalid={error ? '' : undefined} aria-describedby={note ? `${id}-note` : undefined}>
      <legend className="mb-1.5 text-sm font-[540]">{label}</legend>
      <div className={cn('divide-y overflow-clip rounded-md border', error ? 'border-red' : 'border-control')}>
        {options.map((option) => (
          <label key={option.value} className="flex min-h-10 cursor-pointer items-center gap-3 px-3.5 transition-colors duration-120 hover:bg-sunken has-focus-visible:bg-sunken max-md:min-h-11">
            <input type="checkbox" checked={value.includes(option.value)} className="size-[18px] shrink-0 accent-primary"
              onChange={(event) => onChange(event.target.checked ? [...value, option.value] : value.filter((item) => item !== option.value))} />
            <span className="min-w-0 py-2 break-words">{option.label}</span>
          </label>
        ))}
      </div>
      {note && <p id={`${id}-note`} role={error ? 'alert' : undefined} className={cn('mt-1.5 text-xs', error ? 'text-red' : 'text-muted')}>{note}</p>}
    </fieldset>
  );
}
