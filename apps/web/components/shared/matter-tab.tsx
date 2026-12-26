import { cn } from '../../lib/cn';

/** The Matter number, drawn as the tab on a case file. Used wherever a Matter is named. */
export function MatterTab({ number, size = 'sm', className }: { number: string; size?: 'sm' | 'lg'; className?: string }) {
  return (
    <span className={cn(
      'type-ref inline-block rounded-t-md border-b-2 border-primary bg-tint whitespace-nowrap text-primary',
      size === 'sm' ? 'px-2 text-sm leading-6' : 'px-4 text-lg leading-10',
      className,
    )}>
      {number}
    </span>
  );
}
