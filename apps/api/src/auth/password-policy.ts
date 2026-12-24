export const MIN_PASSWORD_LENGTH = 12;

export function isPasswordValid(password: string): boolean {
  // Count Unicode code points without changing the password being hashed.
  let length = 0;
  for (const character of password) {
    const point = character.codePointAt(0);
    if (point === undefined || (point >= 0xd800 && point <= 0xdfff)) {
      return false;
    }
    length += 1;
  }
  return length >= MIN_PASSWORD_LENGTH;
}
