import { describe, expect, it } from 'vitest';
import { BcryptPasswordHasher } from './bcrypt-password-hasher.js';
import { verifyPassword } from './password.js';

describe('BcryptPasswordHasher', () => {
  it('produces a hash that the login accepts for that password and for no other', async () => {
    const hash = await new BcryptPasswordHasher().hash('correct horse battery staple');

    expect(hash).not.toContain('correct horse battery staple');
    expect(await verifyPassword('correct horse battery staple', hash)).toBe(true);
    expect(await verifyPassword('another password', hash)).toBe(false);
  });

  it('verifies the password a hash was made from, and no other', async () => {
    const hasher = new BcryptPasswordHasher();
    const hash = await hasher.hash('correct horse battery staple');

    expect(await hasher.verify('correct horse battery staple', hash)).toBe(true);
    expect(await hasher.verify('another password', hash)).toBe(false);
  });
});
