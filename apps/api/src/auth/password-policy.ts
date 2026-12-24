export const MIN_PASSWORD_LENGTH = 12;

export function isPasswordValid(password: string): boolean {
  return password.length >= MIN_PASSWORD_LENGTH;
}
