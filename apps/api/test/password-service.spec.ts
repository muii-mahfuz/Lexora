import { PasswordService } from '../src/auth/password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(() => {
    service = new PasswordService();
  });

  it('should hash passwords using Argon2id', async () => {
    const hash = await service.hashPassword('SecurePassword123');

    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toBe('SecurePassword123');
  });

  it('should verify the correct password', async () => {
    const hash = await service.hashPassword('SecurePassword123');

    await expect(
      service.verifyPassword(hash, 'SecurePassword123'),
    ).resolves.toBe(true);
  });

  it('should reject an incorrect password', async () => {
    const hash = await service.hashPassword('SecurePassword123');

    await expect(
      service.verifyPassword(hash, 'WrongPassword123'),
    ).resolves.toBe(false);
  });

  it('should reject passwords shorter than 12 characters', async () => {
    await expect(service.hashPassword('short123')).rejects.toThrow(
      'Password must be at least 12 characters long.',
    );
  });

  it('should return false for an invalid password hash', async () => {
    await expect(
      service.verifyPassword('invalid-hash', 'SecurePassword123'),
    ).resolves.toBe(false);
  });
});
