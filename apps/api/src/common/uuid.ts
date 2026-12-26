const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/** PostgreSQL rejects a malformed uuid with an error, so check IDs from a request first. */
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}
