/** Where to go after sign-in. Only paths inside this app are allowed. */
export function safeNext(value: string | null | undefined): string | null {
  if (!value || !/^\/(orgs|invitations)\//u.test(value) || value.includes('\\')) return null;
  return value;
}
