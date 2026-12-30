import { toast } from 'sonner';

/** Success notes leave by themselves. Errors stay until the reader closes them. */
export const notify = {
  done: (message: string, description?: string) => toast.success(message, { description }),
  failed: (error: unknown, fallback: string) =>
    toast.error(fallback, { description: error instanceof Error ? error.message : undefined, duration: Infinity }),
};
