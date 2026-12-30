import { invalid } from './problem';
import { isUuid } from './uuid';

/** Reads a request body field by field and collects what is wrong, so a form can show every error at once. */
export class Input {
  private readonly body: Record<string, unknown>;
  private readonly errors: Record<string, string> = {};

  constructor(body: unknown) {
    this.body = typeof body === 'object' && body !== null && !Array.isArray(body) ? body as Record<string, unknown> : {};
  }

  /** The value as it was sent, for a field with rules of its own. */
  raw(field: string): unknown {
    return this.body[field];
  }

  text(field: string, min: number, max: number, message: string): string {
    const value = this.body[field];
    const text = typeof value === 'string' ? value.trim() : '';
    // PostgreSQL text cannot hold a zero character.
    return text.length >= min && text.length <= max && !text.includes('\0') ? text : this.fail(field, message, '');
  }

  id(field: string, message: string): string {
    const value = this.body[field];
    return isUuid(value) ? value : this.fail(field, message, '');
  }

  ids(field: string, max: number, message: string): string[] {
    const value = this.body[field];
    return Array.isArray(value) && value.length > 0 && value.length <= max && value.every(isUuid) ? [...new Set(value)] : this.fail(field, message, []);
  }

  texts(field: string, maxItems: number, maxLength: number, message: string): string[] {
    const value = this.body[field];
    if (value === undefined) return [];
    const texts = Array.isArray(value) ? value.map((item) => typeof item === 'string' ? item.trim() : '') : [''];
    return texts.length <= maxItems && texts.every((text) => text.length > 0 && text.length <= maxLength && !text.includes('\0')) ? texts : this.fail(field, message, []);
  }

  choice<T extends string>(field: string, options: readonly T[], message: string): T {
    const value = this.body[field];
    return options.includes(value as T) ? value as T : this.fail(field, message, options[0]!);
  }

  flag(field: string, message: string): boolean {
    const value = this.body[field];
    return typeof value === 'boolean' ? value : this.fail(field, message, false);
  }

  fail<T>(field: string, message: string, fallback: T): T {
    this.errors[field] ??= message;
    return fallback;
  }

  /** Call once every field is read. */
  check(requestId: string): void {
    if (Object.keys(this.errors).length > 0) invalid(this.errors, requestId);
  }
}
