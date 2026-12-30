'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ButtonHTMLAttributes } from 'react';

import { cn } from '../../lib/cn';

export const buttonStyles = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-[540] whitespace-nowrap select-none transition-[background-color,border-color,color,transform] duration-120 ease-out active:scale-[0.975] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-on-primary hover:bg-primary-hover',
        secondary: 'border border-control bg-sheet text-ink hover:border-primary hover:bg-tint',
        ghost: 'text-ink hover:bg-ink/7',
        danger: 'bg-red text-on-red hover:bg-red-hover',
      },
      size: {
        md: 'h-10 px-4 text-sm max-md:h-11',
        sm: 'h-8 px-3 text-sm max-md:h-11',
        icon: 'size-9 max-md:size-11',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

/** Defaults to type="button". A button that submits a form must say type="submit". */
export function Button({
  variant, size, className, loading = false, asChild = false, disabled, children, type, ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonStyles> & { loading?: boolean; asChild?: boolean }) {
  const classes = cn(buttonStyles({ variant, size }), className);
  if (asChild) return <Slot.Root className={classes} {...props}>{children}</Slot.Root>;
  return (
    <button type={type ?? 'button'} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading && <LoaderCircle className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
