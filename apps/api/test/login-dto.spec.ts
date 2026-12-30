import { validateLoginDto } from '../src/auth/login.dto';

describe('Login DTO validation', () => {
  it('preserves valid supplementary characters and rejects malformed UTF-16', () => {
    const email = 'user@example.org';
    expect(validateLoginDto({ email, password: '🔐'.repeat(12) })).toBe(true);
    expect(validateLoginDto({ email, password: 'x'.repeat(12) + '\ud800' })).toBe(false);
  });

  it.each(['other', 'a@@b', 'a b@c', '@missing'])('rejects malformed email %s', (email) => {
    expect(validateLoginDto({ email, password: 'input' })).toBe(false);
  });

  it.each(['actorId', 'organizationId', 'role'])('rejects extra %s', (field) => {
    expect(validateLoginDto({
      email: 'a@example.com', password: 'input', [field]: 'spoofed',
    })).toBe(false);
  });

  it('rejects inherited credentials', () => {
    const body = Object.create({ email: 'a@example.com', password: 'input' });
    expect(validateLoginDto(body)).toBe(false);
  });

  it('should accept valid login credentials', () => {
    expect(
      validateLoginDto({
        email: 'user@example.com',
        password: 'SecurePassword123',
      }),
    ).toBe(true);
  });

  it('should reject an empty email', () => {
    expect(
      validateLoginDto({
        email: ' ',
        password: 'SecurePassword123',
      }),
    ).toBe(false);
  });

  it('should reject an empty password', () => {
    expect(
      validateLoginDto({
        email: 'user@example.com',
        password: '',
      }),
    ).toBe(false);
  });

  it('should reject missing credentials', () => {
    expect(validateLoginDto({})).toBe(false);
  });

  it('should reject non-object input', () => {
    expect(validateLoginDto(null)).toBe(false);
    expect(validateLoginDto('invalid')).toBe(false);
  });
});
