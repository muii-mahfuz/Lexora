import { toast } from 'sonner';

/** Success notes leave by themselves. Errors stay until the reader closes them. */
export const notify = {
  done: (message: string, description?: string) => toast.success(message, { description }),
  /** For a routine change that is easy to take back. Stays a little longer than a plain note. */
  undoable: (message: string, description: string, undo: () => void) =>
    toast.success(message, { description, duration: 8000, action: { label: 'Undo', onClick: undo } }),
  failed: (error: unknown, fallback: string) =>
    toast.error(fallback, { description: error instanceof Error ? error.message : undefined, duration: Infinity }),
};
