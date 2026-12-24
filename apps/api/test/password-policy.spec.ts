import {
  isPasswordValid,
  MIN_PASSWORD_LENGTH,
} from '../src/auth/password-policy';

describe('Password Policy', () => {
  it('should require at least 12 characters', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(12);
  });

  it('should accept a password with 12 characters', () => {
    expect(isPasswordValid('SecurePass12')).toBe(true);
  });

  it('should accept a password longer than 12 characters', () => {
    expect(isPasswordValid('MyVerySecurePassword123')).toBe(true);
  });

  it('should reject a password shorter than 12 characters', () => {
    expect(isPasswordValid('short123')).toBe(false);
  });

  it('should reject an empty password', () => {
    expect(isPasswordValid('')).toBe(false);
  });
});
