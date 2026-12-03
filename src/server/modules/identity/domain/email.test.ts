import { describe, expect, it } from 'vitest';
import { isRight } from '../../../../shared/either.js';
import { Email } from './email.js';

describe('Email', () => {
  it('normalizes the address to lowercase without surrounding spaces', () => {
    const email = Email.create('  Ada@Example.COM ');

    expect(isRight(email) && email.value.value).toBe('ada@example.com');
  });

  it.each(['', 'ada', 'ada@', '@example.com', 'ada@example', 'ada lovelace@example.com'])(
    'rejects "%s" as an address',
    (address) => {
      expect(Email.create(address)).toMatchObject({ ok: false, error: { kind: 'VALIDATION', code: 'EMAIL_INVALID' } });
    },
  );

  it('restores a stored address without validating it again', () => {
    expect(Email.restore('ada@example.com').value).toBe('ada@example.com');
  });

  it('is equal to another email with the same address', () => {
    expect(Email.restore('ada@example.com').equals(Email.restore('ada@example.com'))).toBe(true);
    expect(Email.restore('ada@example.com').equals(Email.restore('grace@example.com'))).toBe(false);
  });
});
