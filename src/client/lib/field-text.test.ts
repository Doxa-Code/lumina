import { describe, expect, it } from 'vitest';
import { fieldTextOf } from './field-text';

describe('fieldTextOf', () => {
  it('shows text as it is and other values as text', () => {
    expect(fieldTextOf('#alerts')).toBe('#alerts');
    expect(fieldTextOf(3)).toBe('3');
    expect(fieldTextOf(true)).toBe('true');
  });

  it('shows nothing for a value the config does not have', () => {
    expect(fieldTextOf(undefined)).toBe('');
    expect(fieldTextOf(null)).toBe('');
  });
});
